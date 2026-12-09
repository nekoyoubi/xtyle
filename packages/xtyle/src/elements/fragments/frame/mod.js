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
  function framePaddingStyle(drawing) {
    const padding = drawing?.padding ?? [0, 0, 0, 0];
    return `padding: ${padding.map(px).join(" ")}`;
  }
  function frameRectStyle(rect) {
    if (!rect) return "";
    return `left: ${px(rect.x)}; top: ${px(rect.y)}; width: ${px(rect.width)}; height: ${px(rect.height)}`;
  }
  function frameTitleStyle(title2) {
    if (!title2) return "";
    const justify = title2.align === "start" ? "flex-start" : title2.align === "end" ? "flex-end" : "center";
    return `${frameRectStyle(title2)}; color: ${title2.color}; justify-content: ${justify}; padding: 0 ${px(title2.padding)}`;
  }

  // packages/xtyle/src/elements/fragments/frame/mod.ts
  function uid(b) {
    return escapeAttr(b.uid ?? "xtyle-frame");
  }
  function rootClass(b) {
    return ["xtyle-frame", b.measured ? "xtyle-frame--measured" : "xtyle-frame--unmeasured", b.titled && "xtyle-frame--titled", b.hasActions && "xtyle-frame--actions"].filter(Boolean).join(" ");
  }
  function stateClasses(b, ops, root) {
    const states = [
      ["xtyle-frame--measured", b.measured === true],
      ["xtyle-frame--unmeasured", b.measured !== true],
      ["xtyle-frame--titled", b.titled === true],
      ["xtyle-frame--actions", b.hasActions === true]
    ];
    for (const [name2, on] of states) {
      if (on) ops.addClass(root, name2);
      else ops.removeClass(root, name2);
    }
  }
  function titleStyle(b) {
    return b.measured && b.titled ? frameTitleStyle(b.drawing?.title) : "";
  }
  function actionsStyle(b) {
    return b.measured ? frameRectStyle(b.drawing?.footer) : "";
  }
  function title(b) {
    if (!b.heading) return "";
    const id = uid(b);
    return `<span class="xtyle-frame__title" part="title" id="${id}-title" data-frame-title="${id}" style="${escapeAttr(titleStyle(b))}"><span class="xtyle-frame__title-text" part="title-text" data-frame-title-text="${id}">${escapeHtml(b.heading)}</span></span>`;
  }
  function inner(b) {
    const id = uid(b);
    const lead = b.titled ? "" : title(b);
    return `<span class="xtyle-frame__layer" part="layer" data-frame-art="${id}">${frameArtHtml(b)}</span>` + (b.titled ? title(b) : "") + `<div class="xtyle-frame__content" part="content" data-frame-content="${id}" style="${escapeAttr(framePaddingStyle(b.drawing))}">${lead}<div class="xtyle-frame__body" part="body" data-slot><slot></slot></div></div><div class="xtyle-frame__actions" part="actions" data-frame-actions="${id}" style="${escapeAttr(actionsStyle(b))}"${b.hasActions ? "" : " hidden"}><span class="xtyle-frame__actions-row" part="actions-row" data-frame-actions-row="${id}" data-slot="actions"><slot name="actions"></slot></span></div>`;
  }
  function name(b, ops, root) {
    ops.setAttr(root, "role", b.heading || b.label ? "group" : "");
    ops.setAttr(root, "aria-labelledby", b.heading ? `${b.uid ?? "xtyle-frame"}-title` : "");
    ops.setAttr(root, "aria-label", !b.heading && b.label ? b.label : "");
  }
  hooks.fragment.mount("frame", (bindings, ops) => {
    const root = `[data-frame="${uid(bindings)}"]`;
    ops.setAttr("[data-frame]", "data-frame", bindings.uid ?? "xtyle-frame");
    ops.setAttr(root, "class", rootClass(bindings));
    ops.setAttr(root, "data-kind", bindings.kind ?? "");
    name(bindings, ops, root);
    ops.replaceChildren(root, inner(bindings));
  });
  hooks.fragment.update("frame", (bindings, ops) => {
    const id = uid(bindings);
    const root = `[data-frame="${id}"]`;
    stateClasses(bindings, ops, root);
    ops.setAttr(root, "data-kind", bindings.kind ?? "");
    name(bindings, ops, root);
    ops.replaceChildren(`[data-frame-art="${id}"]`, frameArtHtml(bindings));
    ops.setAttr(`[data-frame-content="${id}"]`, "style", framePaddingStyle(bindings.drawing));
    ops.setAttr(`[data-frame-title="${id}"]`, "style", titleStyle(bindings));
    ops.setText(`[data-frame-title-text="${id}"]`, bindings.heading ?? "");
    ops.setAttr(`[data-frame-actions="${id}"]`, "style", actionsStyle(bindings));
    ops.setAttr(`[data-frame-actions="${id}"]`, "hidden", bindings.hasActions ? "" : "hidden");
  });
})();
