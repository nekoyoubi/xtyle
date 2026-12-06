<script lang="ts">
	import type { StepEntry } from "@xtyle/core/markup";
	import "@xtyle/core/elements/steps.js";
	import type { Snippet } from "svelte";

	interface Props {
		/** Zero-based index of the current step. */
		current?: number;
		/** The steps, to build from data rather than an authored `<ol>`: a label, or `{ label, description? }`. */
		steps?: StepEntry[];
		children?: Snippet;
		/** Any other attribute (`title`, `id`, `data-*`, `aria-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let { current = 0, steps, children, ...rest }: Props = $props();
</script>

<xtyle-steps {...rest} current={current} {steps}>
	{@render children?.()}
</xtyle-steps>
