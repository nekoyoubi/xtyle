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
  function frameRectStyle(rect) {
    if (!rect) return "";
    return `left: ${px(rect.x)}; top: ${px(rect.y)}; width: ${px(rect.width)}; height: ${px(rect.height)}`;
  }
  function frameTitleStyle(title) {
    if (!title) return "";
    const justify = title.align === "start" ? "flex-start" : title.align === "end" ? "flex-end" : "center";
    return `${frameRectStyle(title)}; color: ${title.color}; justify-content: ${justify}; padding: 0 ${px(title.padding)}`;
  }

  // packages/xtyle/src/elements/fragments/dialog/mod.ts
  var CLOSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6L6 18" /></svg>';
  function dialogClass(b) {
    const size = b.size ?? "md";
    return [
      "xtyle-dialog",
      size !== "md" && `xtyle-dialog--${size}`,
      b.frame && "xtyle-dialog--framed",
      b.frame?.titled && "xtyle-dialog--frame-titled",
      b.frame && b.framePadding === "none" && "xtyle-dialog--frame-unpadded"
    ].filter(Boolean).join(" ");
  }
  function titleId(b) {
    return `${b.elementId ?? "xtyle-dialog"}-title`;
  }
  function inner(b) {
    const heading = b.heading ?? null;
    const label = b.label ?? null;
    const labelledby = b.labelledby ?? null;
    const closeLabel = b.closeLabel ?? "Close";
    const showCloseButton = !b.noCloseButton;
    const labelAttr = labelledby ? ` aria-labelledby="${escapeAttr(labelledby)}"` : heading ? ` aria-labelledby="${titleId(b)}"` : label ? ` aria-label="${escapeAttr(label)}"` : "";
    const closeButton = showCloseButton ? `<button type="button" class="xtyle-dialog__close" part="close" aria-label="${escapeAttr(closeLabel)}">${CLOSE_ICON}</button>` : "";
    const titleText = b.frame?.titled ? `<span class="xtyle-dialog__title-text" data-dialog-title-text>${escapeHtml(heading ?? "")}</span>` : escapeHtml(heading ?? "");
    const titleStyle = frameTitle(b);
    const titleMarkup = heading ? `<h2 class="xtyle-dialog__title" id="${titleId(b)}"${titleStyle ? ` style="${escapeAttr(titleStyle)}"` : ""}>${titleText}</h2>` : "";
    const frame = b.frame ? `<span class="xtyle-dialog__frame xtyle-frame__layer" part="frame" aria-hidden="true">${frameArtHtml(b.frame)}</span>` : "";
    const surfaceStyle = frameSurface(b);
    const header = b.hasHeader !== false ? `<header class="xtyle-dialog__header" part="header"><slot name="header">${titleMarkup}</slot>${closeButton}</header>` : "";
    const footer = b.hasFooter ? `<footer class="xtyle-dialog__footer" part="footer" data-slot="footer"><slot name="footer"></slot></footer>` : "";
    return `<dialog class="${dialogClass(b)}" part="dialog"${labelAttr}${surfaceStyle ? ` style="${escapeAttr(surfaceStyle)}"` : ""}>` + frame + header + `<div class="xtyle-dialog__body" part="body" data-slot><slot></slot></div>` + footer + `</dialog>`;
  }
  hooks.fragment.mount("dialog", (bindings, ops) => {
    ops.replaceChildren("[data-dialog]", inner(bindings));
  });
  function frameTitle(b) {
    return b.frame?.titled && b.frame.measured ? frameTitleStyle(b.frame.drawing?.title) : "";
  }
  function frameSurface(b) {
    return wornPaddingStyle(b.frame, b.framePadding);
  }
  hooks.fragment.update("dialog", (bindings, ops) => {
    ops.setAttr(".xtyle-dialog", "class", dialogClass(bindings));
    if (bindings.frame) {
      ops.setAttr(".xtyle-dialog", "style", frameSurface(bindings));
      ops.replaceChildren(".xtyle-dialog__frame", frameArtHtml(bindings.frame));
      ops.setAttr(".xtyle-dialog__title", "style", frameTitle(bindings));
    }
    if (bindings.heading) ops.setText(bindings.frame?.titled ? ".xtyle-dialog__title-text" : ".xtyle-dialog__title", bindings.heading);
    if (bindings.labelledby) ops.setAttr(".xtyle-dialog", "aria-labelledby", bindings.labelledby);
    else if (!bindings.heading && bindings.label) ops.setAttr(".xtyle-dialog", "aria-label", bindings.label);
    if (bindings.closeLabel) ops.setAttr(".xtyle-dialog__close", "aria-label", bindings.closeLabel);
  });
  xript.exports.register("requestClose", (payload) => {
    const e = payload;
    if (e.disabled || e.ariaDisabled === "true") return {};
    return { requestClose: true };
  });
})();
