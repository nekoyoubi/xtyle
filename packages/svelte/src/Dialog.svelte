<script lang="ts">
	import "@xtyle/core/elements/dialog.js";
	import type { Snippet } from "svelte";
	import type { DialogSize } from "@xtyle/core";

	interface Props {
		open?: boolean;
		size?: DialogSize;
		heading?: string;
		label?: string;
		labelledby?: string;
		closeLabel?: string;
		noCloseButton?: boolean;
		onclose?: (event: Event) => void;
		oncancel?: (event: Event) => void;
		header?: Snippet;
		footer?: Snippet;
		children?: Snippet;
		/** A theme frame to wear, by name; left out, it wears whatever frame the theme targets at it. */
		frame?: string;
		/** `none` draws a procedural frame and keeps the dialog's own padding; `auto` (the default) pads clear of it. */
		framePadding?: "auto" | "none";
		/** Any other attribute (`title`, `id`, `data-*`, `aria-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let {
		open = $bindable(false),
		size = "md",
		heading,
		label,
		labelledby,
		closeLabel,
		noCloseButton = false,
		onclose,
		oncancel,
		header,
		footer,
		children,
		framePadding,
		...rest
	}: Props = $props();

	function handleClose(event: Event) {
		open = false;
		onclose?.(event);
	}

	let el: (HTMLElement & { showModal(): void; close(reason?: string): void }) | undefined = $state();

	/** Open it modally, the imperative half of `bind:open` for a caller that has no state to flip. */
	export function showModal(): void {
		el?.showModal();
	}

	/** Close it, optionally naming why — the reason rides the `close` event's detail. */
	export function close(reason?: string): void {
		el?.close(reason);
	}
</script>

<xtyle-dialog
	bind:this={el}
	{...rest}
	frame-padding={framePadding}
	open={open || undefined}
	{size}
	{heading}
	label={label || undefined}
	labelledby={labelledby || undefined}
	close-label={closeLabel}
	no-close-button={noCloseButton || undefined}
	onclose={handleClose}
	{oncancel}
>
	{#if header}<span slot="header">{@render header()}</span>{/if}
	{@render children?.()}
	{#if footer}<span slot="footer">{@render footer()}</span>{/if}
</xtyle-dialog>
