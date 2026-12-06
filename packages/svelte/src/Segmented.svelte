<script lang="ts">
	import "@xtyle/core/elements/segmented.js";
	import type { Snippet } from "svelte";
	import type { Size, FullTone as Tone } from "@xtyle/core";

	type SegmentOption = { value: string; label?: string; disabled?: boolean; badge?: string; title?: string };

	interface Props {
		value?: string;
		options?: string | ReadonlyArray<string | SegmentOption>;
		disabled?: boolean;
		/** Set false to keep the control out of sequential focus navigation. */
		focusable?: boolean;
		/** Mark this as the one an app-owned keyboard cursor rests on: draws the focus ring without moving focus. */
		cursor?: boolean;
		/** `row` (default) shows every option; `cycle` shows the chosen one between prev/next steps with a dot per option. */
		variant?: "row" | "cycle";
		/** In the `cycle` variant, the pad whose art the steps draw their glyphs in. */
		device?: string;
		/** The pad control that steps back, drawn on the prev step (`bumper-left`). */
		prevGlyph?: string;
		/** The pad control that steps on, drawn on the next step (`bumper-right`). */
		nextGlyph?: string;
		size?: Size;
		tone?: Tone;
		label?: string;
		labelledby?: string;
		name?: string;
		onchange?: (event: Event) => void;
		/** `<Segment>` children for the rich-content mode (each holds an icon or other markup); they win
		 * over `options` when both are given. Omit for the plain-text `options` bar. */
		children?: Snippet;
		/** Any other attribute (`title`, `id`, `data-*`, `aria-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let {
		value = $bindable(""),
		options,
		disabled = false,
		focusable,
		cursor = false,
		variant,
		device,
		prevGlyph,
		nextGlyph,
		size = "md",
		tone = "accent",
		label,
		labelledby,
		name,
		onchange,
		children,
		...rest
	}: Props = $props();

	let host: (HTMLElement & { options: string | ReadonlyArray<string | SegmentOption> }) | undefined = $state();

	$effect(() => {
		if (host && options != null) host.options = options;
	});

	function handleChange(event: Event) {
		const target = event.currentTarget as HTMLElement & { value: string };
		value = target.value;
		onchange?.(event);
	}
</script>

<xtyle-segmented
	bind:this={host}
	{...rest}
	value={value || undefined}
	options={typeof options === "string" ? options : undefined}
	disabled={disabled || undefined}
	focusable={focusable === false ? "false" : undefined}
	cursor={cursor || undefined}
	{variant}
	{device}
	prev-glyph={prevGlyph}
	next-glyph={nextGlyph}
	{size}
	{tone}
	{label}
	labelledby={labelledby || undefined}
	{name}
	onchange={handleChange}
>{@render children?.()}</xtyle-segmented>
