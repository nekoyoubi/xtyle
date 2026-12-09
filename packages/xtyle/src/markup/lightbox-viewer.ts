/** What a lightbox opens: the full-size source, its accessible name, and an optional caption. */
export interface LightboxTarget {
	src: string;
	alt: string;
	caption?: string;
}

const IMAGE = "xtyle-image__full";
const CAPTION = "xtyle-image__lightbox-caption";

/** The image a lightbox viewer dialog carries in its body. */
export const lightboxViewerImage = `<img class="${IMAGE}" src="" alt="" />`;

/** The caption a lightbox viewer dialog carries in its footer, hidden until a target has one. */
export const lightboxViewerCaption = `<figcaption slot="footer" class="${CAPTION}" hidden></figcaption>`;

/** Show `target` in a lightbox viewer built from {@link lightboxViewerImage} and {@link lightboxViewerCaption}. */
export function fillLightboxViewer(viewer: ParentNode, target: LightboxTarget): void {
	const img = viewer.querySelector<HTMLImageElement>(`.${IMAGE}`);
	if (img) {
		img.setAttribute("src", target.src);
		img.setAttribute("alt", target.alt);
	}
	const caption = viewer.querySelector<HTMLElement>(`.${CAPTION}`);
	if (caption) {
		caption.textContent = target.caption ?? "";
		caption.hidden = !target.caption;
	}
}
