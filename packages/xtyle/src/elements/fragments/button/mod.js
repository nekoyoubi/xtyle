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

  // packages/xtyle/src/frames/svg.ts
  function attr(value) {
    return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }
  function number(value) {
    return String(Math.round(value * 100) / 100);
  }
  function pathStyle(layer) {
    const parts = [`fill:${layer.fill ?? "none"}`];
    if (layer.stroke) {
      parts.push(`stroke:${layer.stroke}`, `stroke-width:${number(layer.width ?? 1)}`);
      if (layer.join) parts.push(`stroke-linejoin:${layer.join}`);
      if (layer.cap) parts.push(`stroke-linecap:${layer.cap}`);
      if (layer.dash?.length) parts.push(`stroke-dasharray:${layer.dash.map(number).join(" ")}`);
    }
    if (layer.opacity !== void 0 && layer.opacity < 1) parts.push(`opacity:${number(Math.max(0, layer.opacity))}`);
    return parts.join(";");
  }
  function frameSvg(drawing, width, height, options = {}) {
    const paths = drawing.layers.filter((layer) => layer.type === "path" && layer.d !== "");
    if (paths.length === 0 || width <= 0 || height <= 0) return "";
    const bleed = Math.max(0, Math.ceil(drawing.bleed));
    const w = width + bleed * 2;
    const h = height + bleed * 2;
    const classes = ["xtyle-frame__art", options.className].filter(Boolean).join(" ");
    const body = paths.map((layer) => `<path d="${attr(layer.d)}" style="${attr(pathStyle(layer))}"></path>`).join("");
    return `<svg class="${attr(classes)}"${options.part ? ` part="${attr(options.part)}"` : ""} aria-hidden="true" focusable="false" width="${number(w)}" height="${number(h)}" viewBox="${number(-bleed)} ${number(-bleed)} ${number(w)} ${number(h)}" style="left:${number(-bleed)}px;top:${number(-bleed)}px">${body}</svg>`;
  }

  // packages/xtyle/src/elements/fragments/frame-art.ts
  function px(value) {
    return `${Math.round(value * 100) / 100}px`;
  }
  function patch(layer) {
    const attrs = [
      `src="${escapeAttr(layer.src)}"`,
      `slice="${escapeAttr(layer.slice)}"`,
      `width="${escapeAttr(layer.width)}"`,
      `outset="${escapeAttr(layer.outset)}"`,
      `repeat="${escapeAttr(layer.repeat)}"`,
      layer.fill ? "fill" : "",
      layer.tint ? `tint="${escapeAttr(layer.tint)}"` : ""
    ].filter(Boolean).join(" ");
    return `<xtyle-nine-patch class="xtyle-frame__patch" aria-hidden="true" ${attrs}></xtyle-nine-patch>`;
  }
  function frameArtHtml(b) {
    const drawing = b.drawing;
    if (!b.measured || !drawing) {
      return b.fallback ? `<span class="xtyle-frame__fallback" aria-hidden="true" style="${escapeAttr(b.fallback)}"></span>` : "";
    }
    const patches = drawing.layers.filter((layer) => layer.type === "nine-patch").map(patch);
    return patches.join("") + frameSvg(drawing, b.width ?? 0, b.height ?? 0);
  }
  var INSET_SIDES = ["top", "right", "bottom", "left"];
  function frameInsetStyle(insets) {
    return INSET_SIDES.map((side, at) => `--_frame-${side}: ${px(insets[at] ?? 0)}`).join("; ");
  }
  function frameClearance(b) {
    const drawings = [b, ...Object.values(b.states ?? {})].map((art) => art?.drawing).filter((drawing) => !!drawing);
    const clearance = [0, 0, 0, 0];
    for (const drawing of drawings) {
      const reach = Math.max(0, Math.ceil(drawing.bleed));
      for (let side = 0; side < 4; side++) clearance[side] = Math.max(clearance[side], drawing.padding[side] ?? 0, reach);
    }
    return clearance;
  }

  // packages/xtyle/src/elements/fragments/button/mod.ts
  var FRAME_STATES = ["hover", "focus", "pressed", "disabled"];
  function frameLayers(b) {
    if (!b.frame) return "";
    const layers = [`<span class="xtyle-button__frame xtyle-frame__layer" part="frame" aria-hidden="true" data-frame-state="base">${frameArtHtml(b.frame)}</span>`];
    for (const state of FRAME_STATES) {
      const own = b.frame.states?.[state];
      if (own) layers.push(`<span class="xtyle-button__frame xtyle-frame__layer" part="frame" aria-hidden="true" data-frame-state="${state}">${frameArtHtml(own)}</span>`);
    }
    return layers.join("");
  }
  function frameStyle(b) {
    return b.frame && b.framePadding !== "none" ? frameInsetStyle(frameClearance(b.frame)) : "";
  }
  function styleAttr(b) {
    const style = frameStyle(b);
    return style ? ` style="${escapeAttr(style)}"` : "";
  }
  function buttonPart(b) {
    const blocked = (b.disabled ?? false) || (b.loading ?? false);
    return partList("button", { pressed: b.pressed === true, selected: b.selected === true, disabled: blocked || b.unavailable === true });
  }
  function buttonClass(b) {
    const variant = b.variant ?? "solid";
    const tone = b.tone ?? "accent";
    const size = b.size ?? "md";
    const align = b.align ?? "center";
    return [
      "xtyle-button",
      `xtyle-button--${variant}`,
      `xtyle-button--${tone}`,
      size !== "md" && `xtyle-button--${size}`,
      align !== "center" && `xtyle-button--align-${align}`,
      b.block && "xtyle-button--block",
      b.wrap && "xtyle-button--wrap",
      b.hold && "xtyle-button--hold",
      b.iconOnly && "xtyle-button--icon",
      b.loading && "xtyle-button--loading",
      b.frame && "xtyle-button--framed",
      ...FRAME_STATES.map((state) => b.frame?.states?.[state] && `xtyle-button--frame-${state}`)
    ].filter(Boolean).join(" ");
  }
  function inner(b) {
    const spinner = b.loading ? '<span class="xtyle-button__spinner" part="spinner" aria-hidden="true"></span>' : "";
    const hold = b.hold ? '<span class="xtyle-button__hold" part="hold" aria-hidden="true"></span><span class="xtyle-button__hold-count" part="hold-count" aria-hidden="true"></span>' : "";
    return frameLayers(b) + hold + '<span class="xtyle-button__icon" part="icon-start" data-slot="icon-start"><slot name="icon-start"></slot></span><span class="xtyle-button__label" part="label" data-slot><slot></slot></span><span class="xtyle-button__icon" part="icon-end" data-slot="icon-end"><slot name="icon-end"></slot></span>' + spinner;
  }
  function buttonHtml(b) {
    const blocked = (b.disabled ?? false) || (b.loading ?? false);
    const pressed = b.pressed ?? null;
    const ariaPressed = pressed === null ? "" : ` aria-pressed="${String(pressed)}"`;
    const selected = b.selected ?? null;
    const ariaCurrent = selected ? ' aria-current="true"' : "";
    const tabAttr = b.focusable === false ? ' tabindex="-1"' : "";
    const cursorAttr = b.cursor ? ' data-cursor="true"' : "";
    const name = b.ariaLabelledby ? ` aria-labelledby="${escapeAttr(b.ariaLabelledby)}"` : b.ariaLabel ? ` aria-label="${escapeAttr(b.ariaLabel)}"` : "";
    const body = inner(b);
    const part = buttonPart(b);
    if (b.href != null) {
      const hrefAttr = blocked ? "" : ` href="${escapeAttr(b.href)}"`;
      const ariaDisabled2 = blocked || b.unavailable ? ' aria-disabled="true"' : "";
      const ariaBusy2 = b.loading ? ' aria-busy="true"' : "";
      return `<a part="${part}" class="${buttonClass(b)}"${styleAttr(b)}${hrefAttr}${ariaDisabled2}${ariaBusy2}${ariaPressed}${ariaCurrent}${tabAttr}${cursorAttr}${name} role="button">${body}</a>`;
    }
    const disabledAttr = blocked ? " disabled" : "";
    const ariaDisabled = !blocked && b.unavailable ? ' aria-disabled="true"' : "";
    const ariaBusy = b.loading ? ' aria-busy="true"' : "";
    const type = b.type ?? "button";
    return `<button part="${part}" class="${buttonClass(b)}"${styleAttr(b)} type="${escapeAttr(type)}"${disabledAttr}${ariaDisabled}${ariaBusy}${ariaPressed}${ariaCurrent}${tabAttr}${cursorAttr}${name}>${body}</button>`;
  }
  hooks.fragment.mount("button", (bindings, ops) => {
    ops.replaceChildren("[data-button]", buttonHtml(bindings));
  });
  hooks.fragment.update("button", (bindings, ops) => {
    ops.setAttr(".xtyle-button", "class", buttonClass(bindings));
    ops.setAttr(".xtyle-button", "part", buttonPart(bindings));
    ops.setAttr(".xtyle-button", "style", frameStyle(bindings));
    ops.setAttr('button[part~="button"]', "type", bindings.type ?? "button");
    if (bindings.pressed != null) ops.setAttr('[part~="button"]', "aria-pressed", String(bindings.pressed));
    if (bindings.selected != null) ops.setAttr('[part~="button"]', "aria-current", bindings.selected ? "true" : "false");
    if (bindings.ariaLabelledby == null) ops.setAttr('[part~="button"]', "aria-label", bindings.ariaLabel ?? "");
    ops.setAttr('[part~="button"]', "tabindex", bindings.focusable === false ? "-1" : "");
    ops.setAttr('[part~="button"]', "data-cursor", bindings.cursor ? "true" : "");
    if (bindings.frame) {
      ops.replaceChildren('.xtyle-button__frame[data-frame-state="base"]', frameArtHtml(bindings.frame));
      for (const state of FRAME_STATES) {
        const own = bindings.frame.states?.[state];
        if (own) ops.replaceChildren(`.xtyle-button__frame[data-frame-state="${state}"]`, frameArtHtml(own));
      }
    }
    const blocked = (bindings.disabled ?? false) || (bindings.loading ?? false);
    if (!blocked) ops.setAttr('[part~="button"]', "aria-disabled", bindings.unavailable ? "true" : "");
  });
})();
