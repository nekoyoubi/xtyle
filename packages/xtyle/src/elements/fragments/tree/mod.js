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

  // packages/xtyle/src/elements/fragments/part-states.ts
  function partList(name, states) {
    const held = Object.keys(states).filter((state) => states[state]);
    return [name, ...held].join(" ");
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
  function focusableAt(items, index) {
    const item = items[index];
    return item && !item.skip ? item.key : null;
  }
  function firstKey(items) {
    for (let i = 0; i < items.length; i++) {
      const key = focusableAt(items, i);
      if (key !== null) return key;
    }
    return null;
  }
  function lastKey(items) {
    for (let i = items.length - 1; i >= 0; i--) {
      const key = focusableAt(items, i);
      if (key !== null) return key;
    }
    return null;
  }
  function stepKey(items, fromKey, dir, wrap = false) {
    const n = items.length;
    if (n === 0) return null;
    const found = fromKey === null ? -1 : items.findIndex((it) => it.key === fromKey);
    const here = found === -1 ? dir > 0 ? -1 : n : found;
    for (let s = 1; s <= n; s++) {
      let idx = here + dir * s;
      if (wrap) idx = (idx % n + n) % n;
      else if (idx < 0 || idx >= n) return null;
      const key = focusableAt(items, idx);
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
  function linearNav(items, currentKey, key, opts = {}) {
    const orientation = opts.orientation ?? "vertical";
    const wrap = opts.wrap ?? false;
    const { next, prev } = axisKeys(orientation);
    if (next.includes(key)) {
      const target = stepKey(items, currentKey, 1, wrap);
      return target !== null ? { focus: target, handled: true } : { handled: true };
    }
    if (prev.includes(key)) {
      const target = stepKey(items, currentKey, -1, wrap);
      return target !== null ? { focus: target, handled: true } : { handled: true };
    }
    if (opts.homeEnd && key === "Home") {
      const target = firstKey(items);
      return target !== null ? { focus: target, handled: true } : { handled: true };
    }
    if (opts.homeEnd && key === "End") {
      const target = lastKey(items);
      return target !== null ? { focus: target, handled: true } : { handled: true };
    }
    if (key === "Enter" || key === " " || key === "Spacebar") {
      return { activate: true, handled: true };
    }
    return {};
  }

  // packages/xtyle/src/elements/fragments/tree/mod.ts
  function treeClass(bindings) {
    const size = bindings.size ?? "md";
    return size === "md" ? "xtyle-tree" : `xtyle-tree xtyle-tree--${size}`;
  }
  function nodeKey(node) {
    return node.value ?? node.label;
  }
  function isExpanded(node, hasChildren, expanded) {
    const locked = (node.locked ?? false) && hasChildren;
    if (locked) return true;
    return expanded.has(nodeKey(node));
  }
  function isStaticNode(node) {
    const hasChildren = !!(node.children && node.children.length);
    const locked = (node.locked ?? false) && hasChildren;
    return locked && !node.href;
  }
  function firstFocusableKey(nodes) {
    for (const node of nodes) {
      if (!isStaticNode(node)) return nodeKey(node);
      if (node.children && node.children.length) {
        const child = firstFocusableKey(node.children);
        if (child) return child;
      }
    }
    return null;
  }
  function rovingTarget(bindings) {
    if (bindings.rovingValue) return bindings.rovingValue;
    if (bindings.selectedValue) return bindings.selectedValue;
    return firstFocusableKey(bindings.items ?? []);
  }
  function treeBadges(badge) {
    if (badge == null) return [];
    const list = Array.isArray(badge) ? badge : [badge];
    return list.map((b) => typeof b === "string" ? { text: b } : b);
  }
  function treeTrailing(node, value, isLink) {
    const badges = treeBadges(node.badge).map(
      (b) => `<span class="xtyle-tree__badge${b.tone ? ` xtyle-tree__badge--${b.tone}` : ""}" part="badge" aria-hidden="true">${escapeHtml(b.text)}</span>`
    ).join("");
    const actionItems = !isLink && node.actions ? node.actions : [];
    const actions = actionItems.length ? `<span class="xtyle-tree__actions" part="actions">${actionItems.map((a) => {
      const disabled = a.disabled ? ` disabled data-disabled="true"` : "";
      return `<button type="button" class="xtyle-tree__action" part="row-action" data-action="${escapeAttr(a.id)}" data-value="${escapeAttr(value)}" aria-label="${escapeAttr(a.label)}" title="${escapeAttr(a.label)}" tabindex="-1"${disabled}>${escapeHtml(a.icon ?? a.label)}</button>`;
    }).join("")}</span>` : "";
    return badges || actions ? `<span class="xtyle-tree__trailing">${badges}${actions}</span>` : "";
  }
  function buildNodes(nodes, level, selectedValue, expanded, roving) {
    return nodes.map((node) => {
      const hasChildren = !!(node.children && node.children.length);
      const value = nodeKey(node);
      const locked = (node.locked ?? false) && hasChildren;
      const open = isExpanded(node, hasChildren, expanded);
      const selected = value === selectedValue;
      const disabled = node.disabled ?? false;
      const disabledData = disabled ? ` data-disabled="true"` : "";
      const twisty = hasChildren && !locked ? `<span class="xtyle-tree__twisty" aria-hidden="true" data-value="${escapeAttr(value)}"${disabledData}><svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M9 6l6 6-6 6" /></svg></span>` : `<span class="xtyle-tree__twisty xtyle-tree__twisty--leaf" aria-hidden="true"></span>`;
      const label = `<span class="xtyle-tree__label">${escapeHtml(node.label)}</span>`;
      const isLink = !!node.href;
      const isStatic = locked && !isLink;
      const staticData = isStatic ? ` data-static="true"` : "";
      const rowClass = isStatic ? "xtyle-tree__row xtyle-tree__row--static" : "xtyle-tree__row";
      const titleAttr = node.title ? ` title="${escapeAttr(node.title)}"` : "";
      const rowOpen = isLink ? `<a class="xtyle-tree__row" part="${partList("row", { selected, expanded: hasChildren && open, disabled })}" href="${escapeAttr(node.href)}" tabindex="-1" data-value="${escapeAttr(value)}"${disabledData}${titleAttr} style="--tree-level: ${level}">` : `<div class="${rowClass}" part="${partList("row", { selected, expanded: hasChildren && open, disabled })}" data-value="${escapeAttr(value)}"${disabledData}${staticData}${titleAttr} style="--tree-level: ${level}">`;
      const rowClose = isLink ? "</a>" : "</div>";
      const trailing = treeTrailing(node, value, isLink);
      const group = hasChildren ? `<ul class="xtyle-tree__group" role="group"${open ? "" : " hidden"}>${buildNodes(node.children, level + 1, selectedValue, expanded, roving)}</ul>` : "";
      const expandedAttr = hasChildren ? ` aria-expanded="${String(open)}"` : "";
      const disabledAttr = disabled ? ` aria-disabled="true"` : "";
      const lockedAttr = locked ? ` data-locked="true"` : "";
      const itemClass = locked ? "xtyle-tree__item xtyle-tree__item--locked" : "xtyle-tree__item";
      const tabindex = !isStatic && value === roving ? "0" : "-1";
      return `<li class="${itemClass}" role="treeitem"${expandedAttr} aria-selected="${escapeAttr(String(selected))}"${disabledAttr}${lockedAttr} aria-level="${level}" data-value="${escapeAttr(value)}" tabindex="${tabindex}">${rowOpen}${twisty}${label}${trailing}${rowClose}${group}</li>`;
    }).join("");
  }
  function tree(bindings) {
    const items = bindings.items ?? [];
    const expanded = new Set(bindings.expandedKeys ?? []);
    const selected = bindings.selectedValue ?? null;
    const roving = rovingTarget(bindings);
    return buildNodes(items, 1, selected, expanded, roving);
  }
  hooks.fragment.mount("tree", (bindings, ops) => {
    ops.setAttr(".xtyle-tree", "class", treeClass(bindings));
    if (bindings.labelledby) ops.setAttr("[data-root]", "aria-labelledby", bindings.labelledby);
    else if (bindings.label) ops.setAttr("[data-root]", "aria-label", bindings.label);
    ops.replaceChildren("[data-root]", tree(bindings));
  });
  hooks.fragment.update("tree", (bindings, ops) => {
    ops.setAttr(".xtyle-tree", "class", treeClass(bindings));
    const expanded = new Set(bindings.expandedKeys ?? []);
    const selected = bindings.selectedValue ?? null;
    const roving = rovingTarget(bindings);
    const walk = (nodes) => {
      for (const node of nodes) {
        const hasChildren = !!(node.children && node.children.length);
        const value = nodeKey(node);
        const sel = `[role="treeitem"][data-value="${escapeSelectorValue(value)}"]`;
        ops.setAttr(sel, "aria-selected", String(value === selected));
        ops.setAttr(sel, "tabindex", value === roving ? "0" : "-1");
        const rowOpen = hasChildren && isExpanded(node, hasChildren, expanded);
        ops.setAttr(`.xtyle-tree__row[data-value="${escapeSelectorValue(value)}"]`, "part", partList("row", { selected: value === selected, expanded: rowOpen, disabled: node.disabled ?? false }));
        if (hasChildren) {
          const open = isExpanded(node, hasChildren, expanded);
          const locked = (node.locked ?? false) && hasChildren;
          if (!locked) ops.setAttr(sel, "aria-expanded", String(open));
          ops.toggle(`${sel} > .xtyle-tree__group`, open);
          walk(node.children);
        }
      }
    };
    walk(bindings.items ?? []);
  });
  xript.exports.register("selectRow", (payload) => {
    const e = payload;
    if (e.dataset?.disabled === "true" || e.dataset?.static === "true") return {};
    const key = e.dataset?.value;
    if (!key) return {};
    const isLink = e.tagName === "A";
    if (isLink) return { select: key, focus: key };
    return { select: key, focus: key, expandKey: key };
  });
  xript.exports.register("rowAction", (payload) => {
    const e = payload;
    if (e.dataset?.disabled === "true") return { stopPropagation: true, preventDefault: true };
    const action = e.dataset?.action;
    const value = e.dataset?.value;
    if (!action || value === void 0) return { stopPropagation: true };
    return { emit: { type: "tree-action", detail: { value, action } }, stopPropagation: true, preventDefault: true };
  });
  xript.exports.register("toggleTwisty", (payload) => {
    const e = payload;
    if (e.dataset?.disabled === "true") return {};
    const key = e.dataset?.value;
    if (!key) return {};
    return { focus: key, expandKey: key, preventDefault: true, stopPropagation: true };
  });
  xript.exports.register("navKeydown", (payload, context) => {
    const e = payload;
    const ctx = context;
    const k = e.key ?? "";
    const current = e.dataset?.value ?? "";
    const rows = ctx.rows ?? [];
    const here = rows.findIndex((r) => r.key === current);
    const row = here >= 0 ? rows[here] : void 0;
    if (!row) return {};
    const isStatic = (r) => r.locked && !r.isLink;
    const navItems = rows.map((r) => ({ key: r.key, skip: isStatic(r) }));
    switch (k) {
      case "ArrowRight": {
        if (row.expandable && !row.expanded)
          return { expandKey: row.key, expand: true, focus: row.key, preventDefault: true, stopPropagation: true };
        if (row.expandable && row.expanded) {
          const child = rows.find((r) => r.parent === row.key && !isStatic(r));
          return child ? { focus: child.key, preventDefault: true, stopPropagation: true } : { preventDefault: true, stopPropagation: true };
        }
        return { preventDefault: true, stopPropagation: true };
      }
      case "ArrowLeft": {
        if (row.expandable && row.expanded && !row.locked)
          return { expandKey: row.key, expand: false, focus: row.key, preventDefault: true, stopPropagation: true };
        if (row.parent !== null) {
          const parent = rows.find((r) => r.key === row.parent);
          if (parent && !isStatic(parent)) return { focus: row.parent, preventDefault: true, stopPropagation: true };
          const above = stepKey(navItems, row.parent, -1);
          if (above !== null) return { focus: above, preventDefault: true, stopPropagation: true };
        }
        return { preventDefault: true, stopPropagation: true };
      }
      case "Enter":
      case " ":
      case "Spacebar": {
        if (row.disabled || isStatic(row)) return { preventDefault: true, stopPropagation: true };
        if (row.isLink) return { select: row.key, activate: row.key, preventDefault: true, stopPropagation: true };
        if (row.expandable) return { select: row.key, expandKey: row.key, preventDefault: true, stopPropagation: true };
        return { select: row.key, preventDefault: true, stopPropagation: true };
      }
    }
    const move = linearNav(navItems, current, k, { orientation: "vertical", homeEnd: true });
    if (move.handled) {
      return move.focus !== void 0 ? { focus: move.focus, preventDefault: true, stopPropagation: true } : { preventDefault: true, stopPropagation: true };
    }
    return { stopPropagation: true };
  });
})();
