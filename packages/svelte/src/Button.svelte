<script lang="ts">
	import "@xtyle/core/elements/button.js";
	import type { Snippet } from "svelte";
	import type { ButtonVariant, ButtonAlign, Size, FullTone } from "@xtyle/core";

	type ButtonSize = Size | "xs";

	interface Props {
		variant?: ButtonVariant;
		tone?: FullTone;
		size?: ButtonSize;
		align?: ButtonAlign;
		type?: "button" | "submit" | "reset";
		/** The id of the form this button submits or resets, when it sits outside that form. */
		form?: string;
		href?: string;
		disabled?: boolean;
		loading?: boolean;
		block?: boolean;
		wrap?: boolean;
		/** Milliseconds the button must be held before it fires; a fill sweeps across it while held, and letting go early cancels. */
		hold?: number;
		/** Fires when a hold begins. `event.detail` carries `{ hold }`. */
		onholdstart?: (event: CustomEvent<{ hold: number }>) => void;
		/** Fires when a hold is let go before it completes. `event.detail` carries `{ progress }`. */
		onholdcancel?: (event: CustomEvent<{ progress: number }>) => void;
		iconOnly?: boolean;
		pressed?: boolean;
		selected?: boolean;
		/** Set false to keep the control out of sequential focus navigation. */
		focusable?: boolean;
		/** Mark this as the one an app-owned keyboard cursor rests on: draws the focus ring without moving focus. */
		cursor?: boolean;
		/** Reachable but unusable: reads and looks disabled, stays in the tab order, never submits. */
		unavailable?: boolean;
		ariaLabel?: string;
		onclick?: (event: MouseEvent) => void;
		iconStart?: Snippet;
		iconEnd?: Snippet;
		children?: Snippet;
		/** A theme frame to wear, by name; left out, it wears whatever frame the theme targets at it. */
		frame?: string;
		/** `none` draws a procedural frame without growing the padding to clear it; `auto` (the default) pads. */
		framePadding?: "auto" | "none";
		/** Any other attribute (`title`, `id`, `data-*`, `aria-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let {
		variant = "solid",
		tone = "accent",
		size = "md",
		align = "center",
		type = "button",
		form,
		href,
		disabled = false,
		loading = false,
		block = false,
		wrap = false,
		hold,
		onholdstart,
		onholdcancel,
		iconOnly = false,
		pressed,
		selected,
		focusable,
		cursor = false,
		unavailable = false,
		ariaLabel,
		onclick,
		iconStart,
		iconEnd,
		children,
		framePadding,
		...rest
	}: Props = $props();

	const blocked = $derived(disabled || loading);

	let el: (HTMLElement & { push(): void; release(): void }) | undefined = $state();

	/** Start a hold, as a pointer or Enter/Space would, for a game driving the button from its own key. */
	export function push(): void {
		el?.push();
	}

	/** Let go of a hold: early, it cancels with `holdcancel`. */
	export function release(): void {
		el?.release();
	}
</script>

<xtyle-button
	bind:this={el}
	{...rest}
	frame-padding={framePadding}
	{variant}
	{tone}
	{size}
	{align}
	{type}
	{form}
	href={href && !blocked ? href : undefined}
	disabled={disabled || undefined}
	loading={loading || undefined}
	block={block || undefined}
	wrap={wrap || undefined}
	hold={hold || undefined}
	{onholdstart}
	{onholdcancel}
	icon-only={iconOnly || undefined}
	pressed={pressed === undefined ? undefined : String(pressed)}
	selected={selected === undefined ? undefined : String(selected)}
	focusable={focusable === false ? "false" : undefined}
	cursor={cursor || undefined}
	unavailable={unavailable || undefined}
	aria-label={ariaLabel ?? (rest["aria-label"] as string | undefined)}
	{onclick}
>
	{#if iconStart}<span slot="icon-start">{@render iconStart()}</span>{/if}
	{@render children?.()}
	{#if iconEnd}<span slot="icon-end">{@render iconEnd()}</span>{/if}
</xtyle-button>
