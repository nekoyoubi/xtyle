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

  // packages/xtyle/src/elements/fragments/hint-bar/mod.ts
  function barClass(b) {
    const size = b.size ?? "md";
    const justify = b.justify ?? "start";
    return [
      "xtyle-hint-bar",
      size !== "md" && `xtyle-hint-bar--${size}`,
      justify !== "start" && `xtyle-hint-bar--justify-${justify}`,
      b.interactive && "xtyle-hint-bar--interactive"
    ].filter(Boolean).join(" ");
  }
  function hintClass(hint) {
    return hint.available ? "xtyle-hint-bar__hint" : "xtyle-hint-bar__hint xtyle-hint-bar__hint--unavailable";
  }
  function hintPart(hint) {
    return partList("hint", { disabled: !hint.available });
  }
  function capHtml(cap, b) {
    const size = ` size="${escapeAttr(b.size ?? "md")}"`;
    const tone = b.tone ? ` tone="${escapeAttr(b.tone)}"` : "";
    if (cap.glyph && cap.device) {
      return `<xtyle-kbd${size}${tone} device="${escapeAttr(cap.device)}" glyph="${escapeAttr(cap.glyph)}"></xtyle-kbd>`;
    }
    return `<xtyle-kbd${size}${tone}>${escapeHtml(cap.text ?? "")}</xtyle-kbd>`;
  }
  function hintBody(hint, b) {
    const caps = hint.caps ?? [];
    const keys = caps.length ? `<span class="xtyle-hint-bar__keys" part="keys">${caps.map((cap) => capHtml(cap, b)).join("")}</span>` : "";
    const state = `<span class="xtyle-hint-bar__state" part="state" data-hint-state="${hint.index}">${stateText(hint, b)}</span>`;
    return `${keys}<span class="xtyle-hint-bar__label" part="label">${escapeHtml(hint.label)}</span>${state}`;
  }
  function stateText(hint, b) {
    return hint.available ? "" : `, ${escapeHtml(b.unavailableLabel ?? "unavailable")}`;
  }
  function hintHtml(hint, b) {
    const index = ` data-hint-index="${hint.index}"`;
    if (b.interactive) {
      const disabled = ` aria-disabled="${hint.available ? "false" : "true"}"`;
      return `<button type="button" class="${hintClass(hint)}" part="${hintPart(hint)}"${index}${disabled}>${hintBody(hint, b)}</button>`;
    }
    return `<span class="${hintClass(hint)}" part="${hintPart(hint)}" role="listitem"${index}>${hintBody(hint, b)}</span>`;
  }
  function paintBar(b, ops) {
    ops.setAttr(".xtyle-hint-bar", "class", barClass(b));
    ops.setAttr(".xtyle-hint-bar", "role", b.interactive ? "group" : "list");
    ops.setAttr("[data-hint-bar]", "aria-label", b.label ?? "Controls");
  }
  function paintAvailability(b, ops) {
    for (const hint of b.hints ?? []) {
      const entry = `.xtyle-hint-bar__hint[data-hint-index="${hint.index}"]`;
      ops.setAttr(entry, "class", hintClass(hint));
      ops.setAttr(entry, "part", hintPart(hint));
      if (b.interactive) ops.setAttr(entry, "aria-disabled", hint.available ? "false" : "true");
      ops.setText(`.xtyle-hint-bar__state[data-hint-state="${hint.index}"]`, hint.available ? "" : `, ${b.unavailableLabel ?? "unavailable"}`);
    }
  }
  hooks.fragment.mount("hint-bar", (bindings, ops) => {
    paintBar(bindings, ops);
    ops.replaceChildren("[data-hint-bar]", (bindings.hints ?? []).map((hint) => hintHtml(hint, bindings)).join(""));
  });
  hooks.fragment.update("hint-bar", (bindings, ops) => {
    paintBar(bindings, ops);
    paintAvailability(bindings, ops);
  });
})();
