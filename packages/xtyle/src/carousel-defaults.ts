export const CAROUSEL_DEFAULT_INTERVAL = 5000;

/** The state key a static `Carousel`'s fill plan is keyed by: the slide shown, and whether autoplay is running. */
export function carouselStateKey(index: number, playing: boolean): string {
	return `${index}:${playing ? 1 : 0}`;
}
