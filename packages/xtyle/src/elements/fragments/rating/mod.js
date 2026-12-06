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

  // packages/xtyle/src/elements/fragments/rating/mod.ts
  var FILLED_STATES = ["filled", "gain", "loss"];
  function ownGlyph(state, glyphs) {
    return state === "partial" || state === "filled" || state === "empty" ? null : glyphs[state] ?? null;
  }
  function glyphFor(state, glyphs) {
    return ownGlyph(state, glyphs) ?? (FILLED_STATES.includes(state) ? glyphs.filled : glyphs.empty);
  }
  function unitHtml(unit, index, count, b) {
    const glyphs = b.glyphs ?? { filled: "", empty: "" };
    const state = unit.state;
    const styles = [`--xtyle-rating-i:${index}`, `--xtyle-rating-n:${count}`];
    if (unit.tone) styles.push(`--xtyle-rating-unit-fill:var(--${escapeAttr(unit.tone)})`);
    let inner = glyphFor(state, glyphs);
    if (state === "partial") {
      const percent = Math.round(Math.min(Math.max(unit.fraction ?? 0, 0), 1) * 1e3) / 10;
      inner += `<span class="xtyle-rating__unit-fill" part="unit-fill" style="width:${percent}%">${glyphs.filled}</span>`;
    }
    const own = ownGlyph(state, glyphs) !== null;
    if (state === "open" && !own && b.openMark) {
      inner += `<span class="xtyle-rating__mark" part="mark">${escapeHtml(b.openMark)}</span>`;
    }
    return `<span class="xtyle-rating__unit xtyle-rating__unit--${state}${own ? " xtyle-rating__unit--own" : ""}" part="unit ${state}" data-unit data-index="${index}" data-state="${state}" style="${styles.join(";")}">` + inner + `</span>`;
  }
  function rowHtml(b) {
    const units = b.units ?? [];
    let out = "";
    for (let i = 0; i < units.length; i++) out += unitHtml(units[i], i, units.length, b);
    return out;
  }
  hooks.fragment.mount("rating", (bindings, ops) => {
    ops.replaceChildren("[data-rating]", rowHtml(bindings));
  });
  hooks.fragment.update("rating", (bindings, ops) => {
    ops.replaceChildren("[data-rating]", rowHtml(bindings));
  });
})();
