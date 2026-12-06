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

  // packages/xtyle/src/elements/fragments/breadcrumb/mod.ts
  function breadcrumbClass(bindings) {
    const tone = bindings.tone ?? "accent";
    const size = bindings.size ?? "md";
    return ["xtyle-breadcrumb", `xtyle-breadcrumb--${tone}`, size !== "md" && `xtyle-breadcrumb--${size}`].filter(Boolean).join(" ");
  }
  function separatorMarkup(separator) {
    return `<li class="xtyle-breadcrumb__separator" part="separator" aria-hidden="true">${escapeAttr(separator)}</li>`;
  }
  function crumbCell(item, isCurrent, label) {
    const title = item.title ? ` title="${escapeAttr(item.title)}"` : "";
    if (isCurrent) return `<span class="xtyle-breadcrumb__current" part="item current" aria-current="page"${title}>${label}</span>`;
    if (item.href) return `<a class="xtyle-breadcrumb__link" part="item" href="${escapeAttr(item.href)}"${title}>${label}</a>`;
    if (item.value !== void 0)
      return `<button type="button" class="xtyle-breadcrumb__link" part="item" data-value="${escapeAttr(item.value)}"${title}>${label}</button>`;
    return `<span class="xtyle-breadcrumb__current" part="item"${title}>${label}</span>`;
  }
  function list(bindings) {
    const items = bindings.items ?? [];
    if (items.length === 0) return "<slot></slot>";
    const separator = bindings.separator ?? "/";
    const lastIndex = items.length - 1;
    return items.map((item, index) => {
      const isCurrent = item.current === true || item.current === void 0 && index === lastIndex;
      const label = escapeAttr(item.label ?? "");
      const cell = crumbCell(item, isCurrent, label);
      const row = `<li class="xtyle-breadcrumb__item" part="item-wrap">${cell}</li>`;
      return index < lastIndex ? `${row}${separatorMarkup(separator)}` : row;
    }).join("");
  }
  hooks.fragment.mount("breadcrumb", (bindings, ops) => {
    ops.setAttr(".xtyle-breadcrumb", "class", breadcrumbClass(bindings));
    ops.setAttr("[data-root]", "aria-label", bindings.label ?? "Breadcrumb");
    ops.replaceChildren("[data-list]", list(bindings));
  });
  hooks.fragment.update("breadcrumb", (bindings, ops) => {
    ops.setAttr(".xtyle-breadcrumb", "class", breadcrumbClass(bindings));
    ops.setAttr("[data-root]", "aria-label", bindings.label ?? "Breadcrumb");
  });
  xript.exports.register("selectCrumb", (payload) => {
    const value = payload.dataset?.value;
    return value !== void 0 ? { select: value } : {};
  });
})();
