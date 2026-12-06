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

  // packages/xtyle/src/elements/fragments/kbd/mod.ts
  var FACE = {
    xbox: {
      "face-south": { label: "A", hue: "green", symbol: "letter:A" },
      "face-east": { label: "B", hue: "red", symbol: "letter:B" },
      "face-west": { label: "X", hue: "blue", symbol: "letter:X" },
      "face-north": { label: "Y", hue: "yellow", symbol: "letter:Y" }
    },
    playstation: {
      "face-south": { label: "Cross", hue: "blue", symbol: "cross" },
      "face-east": { label: "Circle", hue: "red", symbol: "circle" },
      "face-west": { label: "Square", hue: "pink", symbol: "square" },
      "face-north": { label: "Triangle", hue: "green", symbol: "triangle" }
    }
  };
  var SHOULDER = {
    xbox: { "bumper-left": "LB", "bumper-right": "RB", "trigger-left": "LT", "trigger-right": "RT" },
    playstation: { "bumper-left": "L1", "bumper-right": "R1", "trigger-left": "L2", "trigger-right": "R2" },
    generic: { "bumper-left": "L", "bumper-right": "R", "trigger-left": "LT", "trigger-right": "RT" }
  };
  var STICK_PRESS = {
    xbox: { left: "LS", right: "RS" },
    playstation: { left: "L3", right: "R3" },
    generic: { left: "L", right: "R" }
  };
  var MENU = {
    xbox: { start: { label: "Menu", text: "\u2261" }, select: { label: "View", text: "\u29C9" }, home: { label: "Guide", text: "\u2302" } },
    playstation: { start: { label: "Options", text: "\u2261" }, select: { label: "Create", text: "\u29C9" }, home: { label: "Home", text: "\u2302" } },
    generic: { start: { label: "Start", text: "\u2261" }, select: { label: "Select", text: "\u29C9" }, home: { label: "Home", text: "\u2302" } }
  };
  var FACE_POSITIONS = {
    "face-south": [12, 19],
    "face-east": [19, 12],
    "face-west": [5, 12],
    "face-north": [12, 5]
  };
  var DIRECTION_WORDS = { up: "up", down: "down", left: "left", right: "right" };
  function text(x, y, value, size, fill = "currentColor") {
    const scale = size >= 10 ? "l" : size >= 8 ? "m" : "s";
    return `<text class="xtyle-kbd__glyph-text xtyle-kbd__glyph-text--${scale}" x="${x}" y="${y}" dy="0.35em" text-anchor="middle" fill="${fill}">${escapeHtml(value)}</text>`;
  }
  function svg(label, body) {
    return `<svg class="xtyle-kbd__glyph" part="glyph" viewBox="0 0 24 24" role="img" aria-label="${escapeAttr(label)}">${body}</svg>`;
  }
  function faceSymbol(symbol, hue) {
    const ink = `var(--${hue}-text)`;
    if (symbol.startsWith("letter:")) return text(12, 12.5, symbol.slice(7), 11, ink);
    const stroke = `fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
    if (symbol === "cross") return `<path ${stroke} d="M8.5 8.5 L15.5 15.5 M15.5 8.5 L8.5 15.5"/>`;
    if (symbol === "circle") return `<circle ${stroke} cx="12" cy="12" r="4.25"/>`;
    if (symbol === "square") return `<rect ${stroke} x="8.25" y="8.25" width="7.5" height="7.5"/>`;
    return `<path ${stroke} d="M12 7.75 L16.5 15.25 H7.5 Z"/>`;
  }
  function faceGlyph(device, glyph) {
    const art = FACE[device]?.[glyph];
    if (art) {
      return svg(
        art.label,
        `<circle cx="12" cy="12" r="10.5" fill="var(--${art.hue}-bg)" stroke="var(--${art.hue})" stroke-width="1.5"/>${faceSymbol(art.symbol, art.hue)}`
      );
    }
    const dots = Object.entries(FACE_POSITIONS).map(
      ([name, [x, y]]) => name === glyph ? `<circle cx="${x}" cy="${y}" r="3.75" fill="currentColor"/>` : `<circle cx="${x}" cy="${y}" r="3.25" fill="none" stroke="currentColor" stroke-width="1.25" opacity="0.55"/>`
    ).join("");
    return svg(`${glyph.slice(5)} face button`, dots);
  }
  function shoulderGlyph(device, glyph) {
    const name = (SHOULDER[device] ?? SHOULDER.generic)[glyph] ?? "";
    const trigger = glyph.startsWith("trigger");
    const shape = trigger ? `<path d="M5 20 V9 Q5 3 12 3 Q19 3 19 9 V20 Z" fill="none" stroke="currentColor" stroke-width="1.5"/>` : `<rect x="2" y="7" width="20" height="10" rx="5" fill="none" stroke="currentColor" stroke-width="1.5"/>`;
    return svg(name, shape + text(12, trigger ? 13 : 12.5, name, name.length > 1 ? 8 : 10));
  }
  function dpadGlyph(glyph) {
    const direction = glyph.slice(5);
    const arms = {
      up: "M9 2 H15 V9 H9 Z",
      down: "M9 15 H15 V22 H9 Z",
      left: "M2 9 H9 V15 H2 Z",
      right: "M15 9 H22 V15 H15 Z"
    };
    const outline = `<path d="M9 2 H15 V9 H22 V15 H15 V22 H9 V15 H2 V9 H9 Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>`;
    return svg(`D-pad ${DIRECTION_WORDS[direction] ?? direction}`, `${outline}<path d="${arms[direction] ?? ""}" fill="currentColor"/>`);
  }
  function stickGlyph(device, glyph) {
    const parts = glyph.split("-");
    const side = parts[1] ?? "left";
    const direction = parts[2];
    const ring = `<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.5"/>`;
    const sideWord = side === "right" ? "Right stick" : "Left stick";
    if (!direction) {
      const name = (STICK_PRESS[device] ?? STICK_PRESS.generic)[side] ?? "";
      return svg(`${sideWord} press`, `${ring}<circle cx="12" cy="12" r="6" fill="currentColor" opacity="0.2"/>${text(12, 12.5, name, 8)}`);
    }
    const arrows = {
      up: "M12 6 L16 11 H8 Z",
      down: "M12 18 L16 13 H8 Z",
      left: "M6 12 L11 8 V16 Z",
      right: "M18 12 L13 8 V16 Z"
    };
    const letter = side === "right" ? "R" : "L";
    return svg(
      `${sideWord} ${DIRECTION_WORDS[direction] ?? direction}`,
      `${ring}<path d="${arrows[direction] ?? ""}" fill="currentColor"/>${text(direction === "left" ? 15.5 : direction === "right" ? 8.5 : 12, direction === "up" ? 15.5 : direction === "down" ? 8.5 : 12, letter, 6)}`
    );
  }
  function menuGlyph(device, glyph) {
    const art = (MENU[device] ?? MENU.generic)[glyph] ?? { label: glyph, text: "" };
    return svg(art.label, `<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="1.5"/>${text(12, 12.5, art.text, 11)}`);
  }
  function glyphHtml(b) {
    const device = b.device ?? "keyboard";
    const glyph = b.glyph ?? null;
    if (!glyph || device === "keyboard") return null;
    if (glyph.startsWith("face-")) return faceGlyph(device, glyph);
    if (glyph.startsWith("bumper-") || glyph.startsWith("trigger-")) return shoulderGlyph(device, glyph);
    if (glyph.startsWith("dpad-")) return dpadGlyph(glyph);
    if (glyph.startsWith("stick-")) return stickGlyph(device, glyph);
    if (glyph === "start" || glyph === "select" || glyph === "home") return menuGlyph(device, glyph);
    return null;
  }
  function kbdClass(b) {
    const size = b.size ?? "md";
    const tone = b.tone ?? "";
    return ["xtyle-kbd", size !== "md" && `xtyle-kbd--${size}`, tone && `xtyle-kbd--${tone}`, glyphHtml(b) && "xtyle-kbd--glyph"].filter(Boolean).join(" ");
  }
  function kbdHtml(b) {
    return `<kbd part="kbd" class="${kbdClass(b)}">${glyphHtml(b) ?? "<slot></slot>"}</kbd>`;
  }
  hooks.fragment.mount("kbd", (bindings, ops) => {
    ops.replaceChildren("[data-kbd]", kbdHtml(bindings));
  });
  hooks.fragment.update("kbd", (bindings, ops) => {
    ops.setAttr(".xtyle-kbd", "class", kbdClass(bindings));
  });
})();
