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
  function wornPaddingStyle(frame, framePadding) {
    return frame && framePadding !== "none" ? frameInsetStyle(frame.drawing?.padding ?? [0, 0, 0, 0]) : "";
  }

  // packages/xtyle/src/elements/fragments/card/mod.ts
  function cardClass(b) {
    return [
      "xtyle-card",
      b.overlay && "xtyle-card--overlay",
      (b.interactive || b.action) && "xtyle-card--interactive",
      b.action && "xtyle-card--action",
      b.compact && "xtyle-card--compact",
      b.depthStrength && `xtyle-card--depth-${b.depthStrength}`,
      b.tone && `xtyle-card--${b.tone}`,
      b.tone && "xtyle-card--toned",
      b.frame && "xtyle-card--framed",
      b.frame && b.framePadding === "none" && "xtyle-card--frame-unpadded"
    ].filter(Boolean).join(" ");
  }
  function cardHtml(b) {
    const headerHidden = b.hasHeader ? "" : " hidden";
    const footerHidden = b.hasFooter ? "" : " hidden";
    const frame = b.frame ? `<span class="xtyle-card__frame xtyle-frame__layer" part="frame" aria-hidden="true">${frameArtHtml(b.frame)}</span>` : "";
    return `<div part="card" class="${cardClass(b)}"${framePaddingOf(b) ? ` style="${escapeAttr(framePaddingOf(b))}"` : ""}>` + frame + `<div class="xtyle-card__header" part="header" data-slot="header"${headerHidden}><slot name="header"></slot></div><div class="xtyle-card__body" part="body" data-slot><slot></slot></div><div class="xtyle-card__footer" part="footer" data-slot="footer"${footerHidden}><slot name="footer"></slot></div></div>`;
  }
  hooks.fragment.mount("card", (bindings, ops) => {
    ops.replaceChildren("[data-card]", cardHtml(bindings));
  });
  hooks.fragment.update("card", (bindings, ops) => {
    ops.setAttr(".xtyle-card", "class", cardClass(bindings));
    if (bindings.frame) {
      ops.setAttr(".xtyle-card", "style", framePaddingOf(bindings));
      ops.replaceChildren(".xtyle-card__frame", frameArtHtml(bindings.frame));
    }
  });
  function framePaddingOf(b) {
    return wornPaddingStyle(b.frame, b.framePadding);
  }
})();
