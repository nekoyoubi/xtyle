<script lang="ts">
	import "@xtyle/core/elements/text.js";
	import type { Snippet } from "svelte";
	import type { FullTone } from "@xtyle/core";
	import type { FitResult } from "@xtyle/core/dom";
	import { TEXT_TAGS, TEXT_SIZES, TEXT_WEIGHTS, TEXT_LEADINGS } from "@xtyle/core";

	type TextAs = (typeof TEXT_TAGS)[number];
	type TextSize = (typeof TEXT_SIZES)[number];
	type TextWeight = (typeof TEXT_WEIGHTS)[number];
	type TextLeading = (typeof TEXT_LEADINGS)[number];
	type TextTone = "default" | "muted" | "subtle" | FullTone;

	interface Props {
		as?: TextAs;
		size?: TextSize;
		weight?: TextWeight;
		leading?: TextLeading;
		tone?: TextTone;
		mono?: boolean;
		/** `shrink` fits the text to its box: smaller size, then `fitFallbacks`, then a smaller box. */
		fit?: "none" | "shrink";
		fitMin?: number;
		fitStep?: number;
		/** A selector for the box to fit inside, matched from the parent outward. */
		fitWithin?: string;
		/** The smallest scale the box itself shrinks to; `1` leaves it alone. */
		fitWithinMin?: number;
		/** Shorter strings tried in order once the text is at `fitMin` and still overflows. */
		fitFallbacks?: string[];
		/** Fires when nothing fits: the text is at its floor, the fallbacks are spent, and the box is at `fitWithinMin`. */
		oncrowded?: (event: CustomEvent<FitResult>) => void;
		children?: Snippet;
		/** Any other attribute (`title`, `id`, `data-*`, `aria-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let {
		as = "p",
		size = "body",
		weight = "normal",
		leading = "snug",
		tone = "default",
		mono = false,
		fit,
		fitMin,
		fitStep,
		fitWithin,
		fitWithinMin,
		fitFallbacks,
		oncrowded,
		children,
		...rest
	}: Props = $props();

	let el: (HTMLElement & { refit(): void }) | undefined = $state();

	/** Measure the fit again, after changing something in the box the element can't see. */
	export function refit(): void {
		el?.refit();
	}
</script>

<xtyle-text
	bind:this={el}
	{...rest}
	{as}
	{size}
	{weight}
	{leading}
	{tone}
	mono={mono || undefined}
	{fit}
	fit-min={fitMin}
	fit-step={fitStep}
	fit-within={fitWithin}
	fit-within-min={fitWithinMin}
	fit-fallbacks={fitFallbacks?.length ? JSON.stringify(fitFallbacks) : undefined}
	{oncrowded}
>
	{@render children?.()}
</xtyle-text>
