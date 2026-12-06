<script lang="ts">
	import type { TimelineEntry } from "@xtyle/core/markup";
	import "@xtyle/core/elements/timeline.js";
	import type { Snippet } from "svelte";

	interface Props {
		/** The events, to build from data rather than an authored `<ol>`: a title, or `{ title, time?, text?, tone? }`. */
		events?: TimelineEntry[];
		children?: Snippet;
		/** Any other attribute (`title`, `id`, `data-*`, `aria-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let { events, children, ...rest }: Props = $props();
</script>

<xtyle-timeline {...rest} {events}>
	{@render children?.()}
</xtyle-timeline>
