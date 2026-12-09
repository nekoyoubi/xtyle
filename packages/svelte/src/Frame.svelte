<script lang="ts">
	import "@xtyle/core/elements/frame.js";
	import type { Snippet } from "svelte";

	interface Props {
		/** The frame kind that draws it: `shape`, `slice`, or one registered with `registerFrameKind`. */
		kind?: string;
		/** The heading: set in the line or a tab when the kind places it there, else leading the content. */
		heading?: string;
		/** A theme frame to wear, by name: its kind and parameters, which `kind` and `params` lay over. */
		name?: string;
		/** The accessible name of a frame with no heading. */
		label?: string;
		/** The kind's parameters by name, in camelCase (`{ headingStyle: "legend", corners: "cut" }`). */
		params?: Record<string, unknown>;
		/** Buttons for the frame's footer. */
		actions?: Snippet;
		children?: Snippet;
		/** Any other attribute (`id`, `data-*`, `aria-*`, a parameter's own kebab-case attribute) passes through to the element. */
		[key: string]: unknown;
	}

	let { kind, name, heading, label, params, actions, children, ...rest }: Props = $props();

	const attributes = $derived(
		Object.fromEntries(Object.entries(rest).map(([key, value]) => [key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), value])),
	);

	let el: HTMLElement | undefined = $state();

	$effect(() => {
		if (!el) return;
		(el as unknown as { params: Record<string, unknown> | null }).params = params ?? null;
	});
</script>

<xtyle-frame {...attributes} bind:this={el} {kind} {name} {heading} {label}>
	{#if actions}<span slot="actions" class="xtyle-frame__slotted-actions">{@render actions()}</span>{/if}
	{@render children?.()}
</xtyle-frame>
