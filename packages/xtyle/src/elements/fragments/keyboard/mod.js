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

  // packages/xtyle/src/elements/collection/grid-nav.ts
  function columnOf(row, index) {
    return row[index]?.col ?? index + 0.5;
  }
  function locate(rows, key) {
    if (key === null) return null;
    for (let row = 0; row < rows.length; row++) {
      const index = rows[row].findIndex((item) => item.key === key);
      if (index !== -1) return { row, index };
    }
    return null;
  }
  function nearestInRow(row, column) {
    let best = null;
    let distance = Infinity;
    row.forEach((item, index) => {
      if (item.skip) return;
      const gap = Math.abs(columnOf(row, index) - column);
      if (gap < distance) {
        distance = gap;
        best = item.key;
      }
    });
    return best;
  }
  function verticalStep(rows, from, dir, wrap) {
    const column = columnOf(rows[from.row], from.index);
    const n = rows.length;
    for (let s = 1; s < n; s++) {
      let row = from.row + dir * s;
      if (wrap) row = (row % n + n) % n;
      else if (row < 0 || row >= n) return null;
      const target = nearestInRow(rows[row], column);
      if (target !== null) return target;
    }
    return null;
  }
  function firstInGrid(rows) {
    for (const row of rows) {
      const key = firstKey(row);
      if (key !== null) return key;
    }
    return null;
  }
  function gridNav(rows, currentKey, key, opts = {}) {
    const wrap = opts.wrap ?? false;
    const at = locate(rows, currentKey);
    const moved = (target) => target !== null ? { focus: target, handled: true } : { handled: true };
    if (key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown") {
      if (!at) return moved(firstInGrid(rows));
      const row = rows[at.row];
      if (key === "ArrowRight") return moved(stepKey(row, row[at.index].key, 1, wrap));
      if (key === "ArrowLeft") return moved(stepKey(row, row[at.index].key, -1, wrap));
      return moved(verticalStep(rows, at, key === "ArrowDown" ? 1 : -1, wrap));
    }
    if (opts.homeEnd && (key === "Home" || key === "End")) {
      const row = at ? rows[at.row] : rows.find((each) => firstKey(each) !== null) ?? [];
      return moved(key === "Home" ? firstKey(row) : lastKey(row));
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

  // packages/xtyle/src/elements/fragments/keyboard/mod.ts
  var ACTION_KINDS = ["shift", "space", "back", "clear", "done", "custom"];
  function rootClass(b) {
    const size = b.size ?? "md";
    return ["xtyle-keyboard", size !== "md" && `xtyle-keyboard--${size}`, b.disabled && "xtyle-keyboard--disabled"].filter(Boolean).join(" ");
  }
  function keyClass(k) {
    if (k.kind === "char") return "xtyle-keyboard__key";
    return `xtyle-keyboard__key xtyle-keyboard__key--action xtyle-keyboard__key--${k.kind}`;
  }
  function keyPart(k) {
    const disabled = k.disabled;
    switch (k.kind) {
      case "shift":
        return partList("shift", { pressed: !!k.pressed, disabled });
      case "space":
        return partList("space", { disabled });
      case "back":
        return partList("back", { disabled });
      case "clear":
        return partList("clear", { disabled });
      case "done":
        return partList("done", { disabled });
      case "custom":
        return partList("action", { disabled });
      default:
        return partList("key", { disabled });
    }
  }
  function tabStop(k, b) {
    return b.focusable !== false && !b.disabled && k.key === b.active ? "0" : "-1";
  }
  function underCursor(k, b) {
    return !!b.cursor && !b.disabled && k.key === b.active;
  }
  function keyHtml(k, b) {
    const pressed = k.kind === "shift" ? ` aria-pressed="${k.pressed ? "true" : "false"}"` : "";
    const disabled = b.disabled ? " disabled" : "";
    const cursor = underCursor(k, b) ? ' data-cursor="true"' : "";
    return `<button type="button" class="${keyClass(k)}" part="${keyPart(k)}" data-key="${escapeAttr(k.key)}" data-row="${k.row}" data-col="${k.col}" tabindex="${tabStop(k, b)}" aria-disabled="${k.disabled ? "true" : "false"}"${pressed}${disabled}${cursor}>${escapeHtml(k.label)}</button>`;
  }
  function rowHtml(row, b) {
    const actions = row.length > 0 && row.every((k) => ACTION_KINDS.includes(k.kind));
    const cls = actions ? "xtyle-keyboard__row xtyle-keyboard__row--actions" : "xtyle-keyboard__row";
    return `<div class="${cls}" part="row">${row.map((k) => keyHtml(k, b)).join("")}</div>`;
  }
  function paintReadout(b, ops) {
    const value = b.value ?? "";
    const empty = value === "";
    ops.setAttr("[data-readout]", "class", empty ? "xtyle-keyboard__readout xtyle-keyboard__readout--empty" : "xtyle-keyboard__readout");
    ops.setText("[data-readout]", empty ? b.placeholder ?? "" : value);
  }
  function paintFrame(b, ops) {
    ops.setAttr(".xtyle-keyboard", "class", rootClass(b));
    ops.setAttr("[data-keys]", "aria-label", b.label ?? "Keyboard");
  }
  hooks.fragment.mount("keyboard", (bindings, ops) => {
    paintFrame(bindings, ops);
    paintReadout(bindings, ops);
    ops.replaceChildren("[data-keys]", (bindings.rows ?? []).map((row) => rowHtml(row, bindings)).join(""));
  });
  hooks.fragment.update("keyboard", (bindings, ops) => {
    paintFrame(bindings, ops);
    paintReadout(bindings, ops);
    for (const row of bindings.rows ?? []) {
      for (const k of row) {
        const sel = `.xtyle-keyboard__key[data-key="${escapeSelectorValue(k.key)}"]`;
        ops.setText(sel, k.label);
        ops.setAttr(sel, "part", keyPart(k));
        ops.setAttr(sel, "tabindex", tabStop(k, bindings));
        ops.setAttr(sel, "aria-disabled", k.disabled ? "true" : "false");
        ops.setAttr(sel, "data-cursor", underCursor(k, bindings) ? "true" : "");
        if (k.kind === "shift") ops.setAttr(sel, "aria-pressed", k.pressed ? "true" : "false");
      }
    }
  });
  xript.exports.register("pressKey", (payload) => {
    const e = payload;
    if (e.disabled || e.ariaDisabled === "true") return {};
    const key = e.dataset?.key;
    return key ? { activate: key } : {};
  });
  xript.exports.register("navKeydown", (payload, context) => {
    const e = payload;
    const ctx = context;
    if (!ctx) return {};
    const move = gridNav(ctx.rows, e.dataset?.key ?? null, e.key ?? "", { wrap: ctx.wrap, homeEnd: true });
    if (move.activate) return {};
    return move.handled ? { focus: move.focus, preventDefault: true } : {};
  });
})();
