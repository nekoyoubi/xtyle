"use strict";
(() => {
  // packages/xtyle/src/elements/fragments/escape.ts
  var AMP = /&/g;
  var LT = /</g;
  var GT = />/g;
  var DQUOTE = /"/g;
  var SQUOTE = /'/g;
  function escapeHtml(value) {
    return value.replace(AMP, "&amp;").replace(LT, "&lt;").replace(GT, "&gt;");
  }
  function escapeAttr(value) {
    return escapeHtml(value).replace(DQUOTE, "&quot;").replace(SQUOTE, "&#39;");
  }

  // packages/xtyle/src/elements/fragments/selector-escape.ts
  var BACKSLASH = /\\/g;
  var DQUOTE2 = /"/g;
  var NEWLINE = /\n/g;
  var CR = /\r/g;
  function escapeSelectorValue(value) {
    return value.replace(BACKSLASH, "\\\\").replace(DQUOTE2, '\\"').replace(NEWLINE, "\\A ").replace(CR, "\\D ");
  }

  // packages/xtyle/src/elements/collection/roving.ts
  function focusableAt(items2, index) {
    const item = items2[index];
    return item && !item.skip ? item.key : null;
  }
  function firstKey(items2) {
    for (let i = 0; i < items2.length; i++) {
      const key = focusableAt(items2, i);
      if (key !== null) return key;
    }
    return null;
  }
  function lastKey(items2) {
    for (let i = items2.length - 1; i >= 0; i--) {
      const key = focusableAt(items2, i);
      if (key !== null) return key;
    }
    return null;
  }
  function stepKey(items2, fromKey, dir, wrap = false) {
    const n = items2.length;
    if (n === 0) return null;
    const found = fromKey === null ? -1 : items2.findIndex((it) => it.key === fromKey);
    const here = found === -1 ? dir > 0 ? -1 : n : found;
    for (let s = 1; s <= n; s++) {
      let idx = here + dir * s;
      if (wrap) idx = (idx % n + n) % n;
      else if (idx < 0 || idx >= n) return null;
      const key = focusableAt(items2, idx);
      if (key !== null) return key;
      if (wrap && idx === here) break;
    }
    return null;
  }

  // packages/xtyle/src/elements/collection/nav-reducer.ts
  function axisKeys(orientation) {
    switch (orientation) {
      case "horizontal":
        return { next: ["ArrowRight"], prev: ["ArrowLeft"] };
      case "both":
        return { next: ["ArrowDown", "ArrowRight"], prev: ["ArrowUp", "ArrowLeft"] };
      default:
        return { next: ["ArrowDown"], prev: ["ArrowUp"] };
    }
  }
  function linearNav(items2, currentKey, key, opts = {}) {
    const orientation = opts.orientation ?? "vertical";
    const wrap = opts.wrap ?? false;
    const { next, prev } = axisKeys(orientation);
    if (next.includes(key)) {
      const target = stepKey(items2, currentKey, 1, wrap);
      return target !== null ? { focus: target, handled: true } : { handled: true };
    }
    if (prev.includes(key)) {
      const target = stepKey(items2, currentKey, -1, wrap);
      return target !== null ? { focus: target, handled: true } : { handled: true };
    }
    if (opts.homeEnd && key === "Home") {
      const target = firstKey(items2);
      return target !== null ? { focus: target, handled: true } : { handled: true };
    }
    if (opts.homeEnd && key === "End") {
      const target = lastKey(items2);
      return target !== null ? { focus: target, handled: true } : { handled: true };
    }
    if (key === "Enter" || key === " " || key === "Spacebar") {
      return { activate: true, handled: true };
    }
    return {};
  }

  // packages/xtyle/src/elements/fragments/part-states.ts
  function partList(name, states) {
    const held = Object.keys(states).filter((state) => states[state]);
    return [name, ...held].join(" ");
  }

  // packages/xtyle/src/elements/fragments/list/mod.ts
  function isSelectable(bindings) {
    return bindings.interaction === "selectable" && (bindings.selection ?? "none") !== "none";
  }
  function isRoving(bindings) {
    return (bindings.interaction ?? "navigational") !== "static";
  }
  function rootClass(bindings) {
    const size = bindings.size ?? "md";
    const orientation = bindings.orientation ?? "vertical";
    return [
      "xtyle-list",
      `xtyle-list--${orientation}`,
      size !== "md" && `xtyle-list--${size}`,
      `xtyle-list--${bindings.interaction ?? "navigational"}`,
      (bindings.items ?? []).some((item) => typeof item.checked === "boolean" && !item.heading) && "xtyle-list--toggles"
    ].filter(Boolean).join(" ");
  }
  var TRAIL_PARTS = ['part="trail trail-1"', 'part="trail trail-2"', 'part="trail trail-3"'];
  var TRAIL_PARTS_BEYOND = 'part="trail"';
  function checkMark(item) {
    if (typeof item.checked !== "boolean") return "";
    const icon = item.checked ? "--border--check-s60" : "--border";
    return `<span class="xtyle-list__check" part="${partList("check", { checked: item.checked })}" aria-hidden="true"><xtyle-icon name="${icon}"></xtyle-icon></span>`;
  }
  function checkState(item, bindings) {
    if (typeof item.checked !== "boolean" || isSelectable(bindings)) return "";
    return `<span class="xtyle-list__state" part="state">, ${escapeHtml(item.checked ? bindings.checkedLabel ?? "checked" : bindings.uncheckedLabel ?? "not checked")}</span>`;
  }
  function itemBody(item, bindings) {
    const leadName = typeof item.lead === "string" ? item.lead : item.lead?.name;
    const leadColors = typeof item.lead === "object" && item.lead?.colors ? ` colors="${escapeAttr(item.lead.colors)}"` : "";
    const lead = leadName ? `<span class="xtyle-list__lead" part="lead"><xtyle-icon name="${escapeAttr(leadName)}"${leadColors}></xtyle-icon></span>` : "";
    const labelSpan = `<span class="xtyle-list__label" part="label">${acceleratedLabel(item)}</span>`;
    const label = item.description ? `<span class="xtyle-list__content" part="content">${labelSpan}<span class="xtyle-list__description" part="description" id="${escapeAttr(descriptionId(item, bindings))}">${escapeHtml(item.description)}</span></span>` : labelSpan;
    const badges = (item.badge ?? []).map((b) => `<span class="xtyle-list__badge${b.tone ? ` xtyle-list__badge--${escapeAttr(b.tone)}` : ""}" part="badge">${escapeHtml(b.text)}</span>`).join("");
    const trails = typeof item.trail === "string" ? [item.trail] : item.trail ?? [];
    const trail = trails.map((field, i) => {
      const text = typeof field === "string" ? field : field.text;
      const tone = typeof field === "string" ? item.trailTone : field.tone ?? item.trailTone;
      return `<span class="xtyle-list__trail${trailToneClass(tone)}" ${TRAIL_PARTS[i] ?? TRAIL_PARTS_BEYOND}>${escapeHtml(text)}</span>`;
    }).join("");
    const actionable = bindings.interaction === "actionable";
    const actions = actionable && item.actions && item.actions.length ? `<span class="xtyle-list__actions" part="actions">${item.actions.map((a) => {
      const disabled = a.disabled ? ' disabled data-disabled="true"' : "";
      return `<button type="button" class="xtyle-list__action" part="item-action" data-action="${escapeAttr(a.id)}" data-value="${escapeAttr(item.value)}" aria-label="${escapeAttr(a.label)}" title="${escapeAttr(a.label)}" tabindex="-1"${disabled}>${escapeHtml(a.icon ?? a.label)}</button>`;
    }).join("")}</span>` : "";
    return `${checkMark(item)}${lead}${label}${badges}${checkState(item, bindings)}${unavailableState(item, bindings)}${trail}${ratingUnits(item)}${actions}`;
  }
  var RATING_ATTRIBUTES = {
    value: "value",
    max: "max",
    open: "open",
    locked: "locked",
    pending: "pending",
    icon: "icon",
    emptyIcon: "empty-icon",
    openIcon: "open-icon",
    lockedIcon: "locked-icon",
    tone: "tone",
    tones: "tones",
    gap: "gap"
  };
  function ratingUnits(item) {
    const rating = item.rating;
    if (!rating) return "";
    const attrs = Object.keys(RATING_ATTRIBUTES).filter((key) => rating[key] !== void 0 && rating[key] !== null && rating[key] !== "").map((key) => ` ${RATING_ATTRIBUTES[key]}="${escapeAttr(String(rating[key]))}"`).join("");
    const open = Number(rating.open) > 0 ? `, ${Number(rating.open)} available` : "";
    return `<span class="xtyle-list__rating" part="rating"><xtyle-rating readonly size="sm"${attrs} aria-hidden="true"></xtyle-rating></span><span class="xtyle-list__state" part="state">, ${escapeHtml(`${Number(rating.value) || 0} out of ${Number(rating.max) || 0}${open}`)}</span>`;
  }
  function unavailableState(item, bindings) {
    if (!item.unavailable) return "";
    return `<span class="xtyle-list__state" part="state">, ${escapeHtml(bindings.unavailableLabel ?? "unavailable")}</span>`;
  }
  function acceleratedLabel(item) {
    const at = item.accelerator ? item.label.toLowerCase().indexOf(item.accelerator.toLowerCase()) : -1;
    if (at < 0 || !item.accelerator) return escapeHtml(item.label);
    const end = at + item.accelerator.length;
    return `${escapeHtml(item.label.slice(0, at))}<span class="xtyle-list__accelerator" part="accelerator">${escapeHtml(item.label.slice(at, end))}</span>${escapeHtml(item.label.slice(end))}`;
  }
  function descriptionId(item, bindings) {
    return `${bindings.elementId ?? "xtyle-list"}-description-${(bindings.items ?? []).indexOf(item)}`;
  }
  function trailToneClass(tone) {
    return tone ? ` xtyle-list__trail--${escapeAttr(tone)}` : "";
  }
  function itemPart(item, selected) {
    return partList("item", { checked: item.checked === true, selected, disabled: item.disabled || item.unavailable });
  }
  function toneClass(block, item) {
    const tone = item.tone ?? (item.variant && block === "xtyle-list__item" ? "accent" : void 0);
    return tone ? ` ${block}--${escapeAttr(tone)}` : "";
  }
  function itemRow(item, bindings) {
    if (item.separator) return `<li class="xtyle-list__separator" part="separator" role="none" aria-hidden="true"></li>`;
    const selectable = isSelectable(bindings);
    const roving = isRoving(bindings);
    const selected = new Set(bindings.selectedKeys ?? []);
    const rovingValue = bindings.rovingValue ?? null;
    const role = selectable ? "option" : "listitem";
    const disabled = item.disabled ?? false;
    const disabledAttr = disabled ? ' aria-disabled="true" data-disabled="true"' : item.unavailable ? ' aria-disabled="true" data-unavailable="true"' : "";
    const indentAttr = item.indent ? ` style="--xtyle-list-indent:${Math.max(0, Math.floor(Number(item.indent)) || 0)}"` : "";
    const selAttr = selectable ? ` aria-selected="${String(selected.has(item.value))}"` : "";
    const tabindex = roving ? !disabled && item.value === rovingValue ? "0" : "-1" : "";
    const tabAttr = roving ? ` tabindex="${tabindex}"` : "";
    const checkedAttr = typeof item.checked === "boolean" ? ` data-checked="${String(item.checked)}"${selectable ? ` aria-checked="${String(item.checked)}"` : ""}` : "";
    const describedAttr = item.description ? ` aria-describedby="${escapeAttr(descriptionId(item, bindings))}"` : "";
    const shortcutAttr = item.accelerator ? ` aria-keyshortcuts="${escapeAttr(item.accelerator)}"` : "";
    const variantClass = item.variant ? ` xtyle-list__item--${escapeAttr(item.variant)}` : "";
    const unavailableClass = item.unavailable && !disabled ? " xtyle-list__item--unavailable" : "";
    return `<li class="xtyle-list__item${toneClass("xtyle-list__item", item)}${variantClass}${unavailableClass}" part="${itemPart(item, selectable && selected.has(item.value))}" role="${role}" data-value="${escapeAttr(item.value)}"${selAttr}${checkedAttr}${describedAttr}${shortcutAttr}${disabledAttr}${indentAttr}${tabAttr}>${itemBody(item, bindings)}</li>`;
  }
  function group(heading, members, index, bindings) {
    const selectable = isSelectable(bindings);
    const headingId = `${bindings.elementId ?? "xtyle-list"}-heading-${index}`;
    const groupRole = selectable ? "group" : "listitem";
    const membersRole = selectable ? "none" : "list";
    const rows = members.map((item) => itemRow(item, bindings)).join("");
    return `<li class="xtyle-list__group${toneClass("xtyle-list__group", heading)}" part="group" role="${groupRole}" aria-labelledby="${escapeAttr(headingId)}" data-heading="${escapeAttr(heading.value)}"><span class="xtyle-list__heading" part="heading" id="${escapeAttr(headingId)}">${escapeHtml(heading.label)}</span><ul class="xtyle-list__group-items" part="group-items" role="${membersRole}">${rows}</ul></li>`;
  }
  function items(bindings) {
    const list = bindings.items ?? [];
    let html = "";
    let index = 0;
    while (index < list.length && !list[index].heading) html += itemRow(list[index++], bindings);
    while (index < list.length) {
      const heading = list[index];
      const start = ++index;
      while (index < list.length && !list[index].heading) index++;
      html += group(heading, list.slice(start, index), start - 1, bindings);
    }
    return html;
  }
  function listInner(bindings) {
    const selectable = isSelectable(bindings);
    const listRole = selectable ? "listbox" : "list";
    const multi = selectable && (bindings.selection === "multi" || bindings.selection === "range");
    const multiAttr = multi ? ' aria-multiselectable="true"' : "";
    const labelledby = bindings.labelledby ?? null;
    const labelText = bindings.label ?? null;
    const ariaLabel = bindings.ariaLabel ?? null;
    const labelId = `${bindings.elementId ?? "xtyle-list"}-label`;
    const orientation = bindings.orientation === "horizontal" ? ' aria-orientation="horizontal"' : "";
    const name = labelledby ? ` aria-labelledby="${escapeAttr(labelledby)}"` : labelText ? ` aria-labelledby="${escapeAttr(labelId)}"` : ariaLabel ? ` aria-label="${escapeAttr(ariaLabel)}"` : "";
    const heading = labelText ? `<span class="xtyle-list__title" part="title" id="${escapeAttr(labelId)}">${escapeHtml(labelText)}</span>` : "";
    return `${heading}<ul class="${rootClass(bindings)}" part="list" role="${listRole}"${name}${multiAttr}${orientation}>${items(bindings)}</ul>`;
  }
  hooks.fragment.mount("list", (bindings, ops) => {
    ops.replaceChildren("[data-root]", listInner(bindings));
  });
  hooks.fragment.update("list", (bindings, ops) => {
    const selectable = isSelectable(bindings);
    const roving = isRoving(bindings);
    const selected = new Set(bindings.selectedKeys ?? []);
    const rovingValue = bindings.rovingValue ?? null;
    ops.setAttr('[part="list"]', "class", rootClass(bindings));
    for (const item of bindings.items ?? []) {
      if (item.heading || item.separator) continue;
      const sel = `[data-value="${escapeSelectorValue(item.value)}"]`;
      if (selectable) {
        ops.setAttr(sel, "aria-selected", String(selected.has(item.value)));
        ops.setAttr(`.xtyle-list__item${sel}`, "part", itemPart(item, selected.has(item.value)));
      }
      if (roving) ops.setAttr(sel, "tabindex", !item.disabled && item.value === rovingValue ? "0" : "-1");
    }
  });
  function selectMode(e) {
    if (e.shiftKey) return "range";
    if (e.ctrlKey || e.metaKey) return "toggle";
    return "replace";
  }
  xript.exports.register("selectItem", (payload, context) => {
    const e = payload;
    const ctx = context;
    const value = e.dataset?.value;
    if (value && e.dataset?.unavailable === "true") return ctx.interaction === "static" ? {} : { focus: value };
    if (e.disabled || e.ariaDisabled === "true") return {};
    if (!value) return {};
    if (ctx.interaction === "selectable" && ctx.selection !== "none") {
      return { select: value, selectMode: selectMode(e), focus: value };
    }
    if (ctx.interaction === "static") return {};
    return { activate: value, focus: value };
  });
  xript.exports.register("itemAction", (payload) => {
    const e = payload;
    if (e.dataset?.disabled === "true") return { stopPropagation: true, preventDefault: true };
    const action = e.dataset?.action;
    const value = e.dataset?.value;
    if (!action || value === void 0) return { stopPropagation: true };
    return { emit: { type: "list-action", detail: { value, action } }, stopPropagation: true, preventDefault: true };
  });
  xript.exports.register("navKeydown", (payload, context) => {
    const e = payload;
    const ctx = context;
    const unavailable = e.dataset?.unavailable === "true";
    if (e.disabled || e.ariaDisabled === "true" && !unavailable) return {};
    const current = e.dataset?.value ?? "";
    const orientation = ctx.orientation === "horizontal" ? "horizontal" : "vertical";
    const move = linearNav(ctx.navItems, current, e.key ?? "", { orientation, homeEnd: true });
    if (move.focus !== void 0) return { focus: move.focus, preventDefault: true, stopPropagation: true };
    if (move.activate && unavailable) return { preventDefault: true };
    if (move.activate) {
      if (ctx.interaction === "selectable" && ctx.selection !== "none") {
        const mode = ctx.selection === "single" ? "replace" : "toggle";
        return { select: current, selectMode: mode, preventDefault: true };
      }
      if (ctx.interaction === "static") return { preventDefault: true };
      return { activate: current, preventDefault: true };
    }
    if (move.handled) return { preventDefault: true, stopPropagation: true };
    return {};
  });
})();
