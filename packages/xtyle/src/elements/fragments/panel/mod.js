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
    const body2 = paths.map((layer) => `<path d="${attr(layer.d)}" style="${attr(pathStyle(layer))}"></path>`).join("");
    return `<svg class="${attr(classes)}"${options.part ? ` part="${attr(options.part)}"` : ""} aria-hidden="true" focusable="false" width="${number(w)}" height="${number(h)}" viewBox="${number(-bleed)} ${number(-bleed)} ${number(w)} ${number(h)}" style="left:${number(-bleed)}px;top:${number(-bleed)}px">${body2}</svg>`;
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

  // packages/xtyle/src/icons.ts
  var stroke = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  var dot = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="1.8" fill="currentColor"/>`;
  var fill = (d) => `<path d="${d}" fill="currentColor"/>`;
  var bar = (x, w) => `<rect x="${x}" y="5" width="${w}" height="14" rx="1" fill="currentColor"/>`;
  var circle = stroke("M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z");
  var ICONS = {
    "chevron-up": stroke("M18 15l-6-6-6 6"),
    "chevron-down": stroke("M6 9l6 6 6-6"),
    "chevron-left": stroke("M15 18l-6-6 6-6"),
    "chevron-right": stroke("M9 6l6 6-6 6"),
    "chevron-expand": stroke("M8 9l4-4 4 4") + stroke("M16 15l-4 4-4-4"),
    "arrow-up": stroke("M12 19V5") + stroke("M6 11l6-6 6 6"),
    "arrow-down": stroke("M12 5v14") + stroke("M6 13l6 6 6-6"),
    "arrow-left": stroke("M19 12H5") + stroke("M11 6l-6 6 6 6"),
    "arrow-right": stroke("M5 12h14") + stroke("M13 6l6 6-6 6"),
    close: stroke("M18 6L6 18") + stroke("M6 6l12 12"),
    check: stroke("M20 6L9 17l-5-5"),
    plus: stroke("M12 5v14") + stroke("M5 12h14"),
    minus: stroke("M5 12h14"),
    menu: stroke("M4 6h16") + stroke("M4 12h16") + stroke("M4 18h16"),
    "more-vertical": dot(12, 5) + dot(12, 12) + dot(12, 19),
    "more-horizontal": dot(5, 12) + dot(12, 12) + dot(19, 12),
    search: stroke("M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z") + stroke("M20 20l-3.6-3.6"),
    info: circle + stroke("M12 11v5") + stroke("M12 8h.01"),
    warning: stroke("M12 3L2 20h20L12 3z") + stroke("M12 10v4") + stroke("M12 17h.01"),
    error: circle + stroke("M15 9l-6 6") + stroke("M9 9l6 6"),
    success: circle + stroke("M8.5 12l2.5 2.5L16 9"),
    "external-link": stroke("M14 4h6v6") + stroke("M20 4l-9 9") + stroke("M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"),
    maximize: stroke("M15 3h6v6") + stroke("M9 21H3v-6") + stroke("M21 3l-7 7") + stroke("M3 21l7-7"),
    dot: `<circle cx="12" cy="12" r="4" fill="currentColor"/>`,
    loader: stroke("M12 3a9 9 0 1 0 9 9"),
    play: fill("M8 5v14l11-7z"),
    pause: bar(7, 3.2) + bar(13.8, 3.2),
    stop: `<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>`,
    "skip-forward": fill("M6 5l9 7-9 7z") + bar(16, 2.6),
    "skip-back": fill("M18 5l-9 7 9 7z") + bar(5.4, 2.6),
    volume: fill("M11 5L6 9H3v6h3l5 4V5z") + stroke("M15.5 8.5a5 5 0 0 1 0 7") + stroke("M18.5 6a9 9 0 0 1 0 12"),
    "volume-off": fill("M11 5L6 9H3v6h3l5 4V5z") + stroke("M22 9l-6 6") + stroke("M16 9l6 6"),
    gear: stroke("M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z") + stroke(
      "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
    ),
    folder: stroke("M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"),
    pencil: stroke("M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"),
    trash: stroke("M3 6h18") + stroke("M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6") + stroke("M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"),
    eye: stroke("M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z") + stroke("M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"),
    copy: stroke("M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z") + stroke("M6 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"),
    palette: stroke(
      "M12 3a9 9 0 1 0 0 18c.9 0 1.5-.7 1.5-1.5 0-.4-.15-.72-.4-1-.24-.27-.35-.6-.35-1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8z"
    ) + dot(8.5, 10.5) + dot(12, 8) + dot(15.5, 10.5),
    bookmark: stroke("M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"),
    download: stroke("M12 3v12") + stroke("M7 10l5 5 5-5") + stroke("M4 20h16")
  };
  var ICON_NAMES = Object.keys(ICONS);
  function hasIcon(name) {
    return Object.prototype.hasOwnProperty.call(ICONS, name);
  }
  function escapeAttr2(value) {
    return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function iconClass(opts) {
    const size = opts.size ?? "md";
    return [
      "xtyle-icon",
      size !== "md" && `xtyle-icon--${size}`,
      opts.tone && `xtyle-icon--${opts.tone}`,
      opts.spin && "xtyle-icon--spin",
      opts.class
    ].filter(Boolean).join(" ");
  }
  var MISSING = stroke("M5 5h14v14H5z");
  function renderIcon(name, opts = {}) {
    const body2 = opts.body ?? (hasIcon(name) ? ICONS[name] : MISSING);
    const part = opts.part ? ` part="${escapeAttr2(opts.part)}"` : "";
    const a11y = opts.label ? `role="img" aria-label="${escapeAttr2(opts.label)}"` : `aria-hidden="true"`;
    const title = opts.label ? `<title>${escapeAttr2(opts.label)}</title>` : "";
    return `<svg${part} class="${iconClass(opts)}" viewBox="0 0 24 24" width="1em" height="1em" focusable="false" ${a11y}>${title}${body2}</svg>`;
  }

  // packages/xtyle/src/elements/fragments/panel/mod.ts
  function marker(b) {
    const name = b.markerIcon ?? "chevron-right";
    return `<xtyle-icon class="xtyle-panel__marker" part="marker" name="${escapeAttr(name)}" aria-hidden="true">` + renderIcon(name, { body: b.markerBody }) + "</xtyle-icon>";
  }
  function level(b) {
    const raw = Number(b.level);
    return raw >= 1 && raw <= 6 ? Math.trunc(raw) : 2;
  }
  function isCollapsible(b) {
    return (b.variant ?? "default") === "collapsible";
  }
  function actionsSlot(style = "") {
    return `<span class="xtyle-slot xtyle-panel__actions" data-slot="actions" data-panel-actions${style ? ` data-placed="true" style="${escapeAttr(style)}"` : ""}><slot name="actions"></slot></span>`;
  }
  function hasHeader(b) {
    return (b.heading ?? "") !== "" || b.hasActions === true;
  }
  function panelClass(b) {
    const variant = b.variant ?? "default";
    return [
      "xtyle-panel",
      variant !== "default" && `xtyle-panel--${variant}`,
      b.scrollable && "xtyle-panel--scroll",
      b.fill && "xtyle-panel--fill",
      b.frame && !isCollapsible(b) && "xtyle-panel--framed",
      b.frame?.titled && !isCollapsible(b) && "xtyle-panel--frame-titled",
      b.frame && !isCollapsible(b) && b.framePadding === "none" && "xtyle-panel--frame-unpadded"
    ].filter(Boolean).join(" ");
  }
  function body(b) {
    const bodyAttrs = b.scrollable ? ` tabindex="0" role="region" aria-label="${escapeAttr(b.heading || b.label || "Scrollable content")}"` : "";
    const footer = b.hasFooter ? `<div class="xtyle-panel__footer" part="footer" data-slot="footer"><slot name="footer"></slot></div>` : "";
    return `<div class="xtyle-panel__body" part="body"${bodyAttrs} data-slot><slot></slot></div>` + footer;
  }
  function inner(b) {
    const uid = b.titleId ?? "xtyle-panel";
    if (isCollapsible(b)) {
      const expanded = b.open ? "true" : "false";
      return `<div class="xtyle-panel__header xtyle-panel__header--toggle" part="header"><button class="xtyle-panel__toggle" part="toggle" type="button" aria-expanded="${expanded}" aria-controls="${escapeAttr(uid)}-region">${marker(b)}<span class="xtyle-panel__title" part="title" id="${escapeAttr(uid)}">${escapeHtml(b.heading ?? "")}</span></button>${actionsSlot()}</div><div class="xtyle-panel__collapse" part="collapse" id="${escapeAttr(uid)}-region" role="region" aria-labelledby="${escapeAttr(uid)}"${b.open ? "" : " hidden"}>${body(b)}</div>`;
    }
    const tag = `h${level(b)}`;
    const headingText = b.frame?.titled ? `<span class="xtyle-panel__title-text" data-panel-title-text>${escapeHtml(b.heading ?? "")}</span>` : escapeHtml(b.heading ?? "");
    const headingHtml = b.heading ? `<${tag} class="xtyle-panel__title" part="title" id="${escapeAttr(uid)}"${frameTitle(b) ? ` style="${escapeAttr(frameTitle(b))}"` : ""}>${headingText}</${tag}>` : "";
    const header = hasHeader(b) ? `<header class="xtyle-panel__header" part="header">${headingHtml}<span class="xtyle-panel__spacer" part="spacer"></span>${actionsSlot(frameActions(b))}</header>` : "";
    const frame = b.frame ? `<span class="xtyle-panel__frame xtyle-frame__layer" part="frame" aria-hidden="true" data-panel-frame>${frameArtHtml(b.frame)}</span>` : "";
    return `${frame}${header}${body(b)}`;
  }
  function frameTitle(b) {
    return b.frame?.titled && b.frame.measured ? frameTitleStyle(b.frame.drawing?.title) : "";
  }
  function frameActions(b) {
    return b.frame?.titled && b.frame.measured ? frameRectStyle(b.frame.drawing?.headActions) : "";
  }
  function frameSurface(b) {
    return isCollapsible(b) ? "" : wornPaddingStyle(b.frame, b.framePadding);
  }
  function applyName(bindings, ops) {
    const uid = bindings.titleId ?? "xtyle-panel";
    const named = !isCollapsible(bindings) && !!bindings.heading;
    const labelled = !isCollapsible(bindings) && !bindings.heading && !!bindings.label;
    ops.setAttr("[data-root]", "aria-labelledby", named ? uid : "");
    ops.setAttr("[data-root]", "aria-label", labelled ? bindings.label ?? "" : "");
  }
  hooks.fragment.mount("panel", (bindings, ops) => {
    ops.setAttr(".xtyle-panel", "class", panelClass(bindings));
    ops.setAttr(".xtyle-panel", "style", frameSurface(bindings));
    applyName(bindings, ops);
    ops.replaceChildren("[data-panel]", inner(bindings));
  });
  hooks.fragment.update("panel", (bindings, ops) => {
    ops.setAttr(".xtyle-panel", "class", panelClass(bindings));
    applyName(bindings, ops);
    if (bindings.frame && !isCollapsible(bindings)) {
      ops.setAttr(".xtyle-panel", "style", frameSurface(bindings));
      ops.replaceChildren(".xtyle-panel__frame", frameArtHtml(bindings.frame));
      ops.setAttr(".xtyle-panel__title", "style", frameTitle(bindings));
      ops.setAttr(".xtyle-panel__actions", "style", frameActions(bindings));
      ops.setAttr(".xtyle-panel__actions", "data-placed", frameActions(bindings) ? "true" : "");
    }
    if (isCollapsible(bindings)) {
      const open = bindings.open === true;
      ops.setAttr(".xtyle-panel__toggle", "aria-expanded", String(open));
      ops.toggle(".xtyle-panel__collapse", open);
    }
  });
  xript.exports.register("togglePanel", () => {
    return { toggleOpen: true };
  });
})();
