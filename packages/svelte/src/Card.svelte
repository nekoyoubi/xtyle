<script lang="ts">
	import "@xtyle/core/elements/card.js";
	import type { Snippet } from "svelte";
	import type { FullTone as Tone } from "@xtyle/core";

	interface Props {
		overlay?: boolean;
		interactive?: boolean;
		action?: boolean;
		compact?: boolean;
		tone?: Tone;
		/** How far the surface lifts: `sm` a whisper, `md` the eased default, `lg` a pronounced shadow. */
		depthStrength?: "sm" | "md" | "lg";
		header?: Snippet;
		footer?: Snippet;
		children?: Snippet;
		/** A theme frame to wear, by name; left out, it wears whatever frame the theme targets at it. */
		frame?: string;
		/** `none` draws a procedural frame and keeps the card's own padding; `auto` (the default) pads clear of it. */
		framePadding?: "auto" | "none";
		/** Any other attribute (`title`, `id`, `data-*`, `aria-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let { overlay = false, interactive = false, action = false, compact = false, tone, depthStrength, framePadding, header, footer, children, ...rest }: Props = $props();
</script>

<xtyle-card {...rest} overlay={overlay || undefined} interactive={interactive || undefined} action={action || undefined} compact={compact || undefined} {tone} depth-strength={depthStrength} frame-padding={framePadding}>
	{#if header}<span slot="header">{@render header()}</span>{/if}
	{@render children?.()}
	{#if footer}<span slot="footer">{@render footer()}</span>{/if}
</xtyle-card>
