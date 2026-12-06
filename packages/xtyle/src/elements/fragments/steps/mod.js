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

  // packages/xtyle/src/elements/fragments/steps/mod.ts
  var CHECK = "\u2713";
  var NAME_PATTERN = /^[a-zA-Z_:][-a-zA-Z0-9_:.]*$/;
  var OWNED = ["class", "part", "slot", "aria-current", "data-step", "data-marker", "data-connector"];
  function stepClass(step) {
    const base = `xtyle-steps__step xtyle-steps__step--${step.state}`;
    const authored = step.attrs?.class ?? "";
    return authored ? `${base} ${authored}` : base;
  }
  function markerText(step) {
    return step.state === "done" ? CHECK : String(step.index + 1);
  }
  function authoredAttrs(step) {
    const attrs = step.attrs ?? {};
    let out = "";
    for (const name of Object.keys(attrs)) {
      if (OWNED.includes(name) || !NAME_PATTERN.test(name)) continue;
      out += ` ${name}="${escapeAttr(String(attrs[name]))}"`;
    }
    return out;
  }
  function stepPart(name, step) {
    const current = step.state === "current";
    const done = step.state === "done";
    return name === "step" ? partList("step", { current, done }) : partList("marker", { current, done });
  }
  function stepHtml(step) {
    const current = step.state === "current" ? ' aria-current="step"' : "";
    const connector = step.index === 0 ? "" : `<span class="xtyle-steps__connector" part="connector" data-connector="${step.index}" aria-hidden="true"></span>`;
    return `<li class="${stepClass(step)}" part="${stepPart("step", step)}" data-step="${step.index}"${current}${authoredAttrs(step)}>` + connector + `<span class="xtyle-steps__marker" part="${stepPart("marker", step)}" data-marker="${step.index}" aria-hidden="true">${escapeAttr(markerText(step))}</span><span class="xtyle-steps__label" part="label" data-slot="step-${step.index}"></span></li>`;
  }
  hooks.fragment.mount("steps", (bindings, ops) => {
    const steps = bindings.steps ?? [];
    ops.replaceChildren("[data-steps]", steps.map(stepHtml).join(""));
  });
  hooks.fragment.update("steps", (bindings, ops) => {
    for (const step of bindings.steps ?? []) {
      const selector = `[data-step="${step.index}"]`;
      ops.setAttr(selector, "class", stepClass(step));
      ops.setAttr(selector, "aria-current", step.state === "current" ? "step" : "");
      ops.setText(`[data-marker="${step.index}"]`, markerText(step));
      ops.setAttr(`.xtyle-steps__step[data-step="${step.index}"]`, "part", stepPart("step", step));
      ops.setAttr(`.xtyle-steps__marker[data-marker="${step.index}"]`, "part", stepPart("marker", step));
    }
  });
})();
