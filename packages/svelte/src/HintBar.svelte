<script lang="ts">
	import "@xtyle/core/elements/hint-bar.js";
	import type { FullTone, HintBarHint, HintBarJustify, Size } from "@xtyle/core";

	interface Props {
		hints?: HintBarHint[];
		/** The device every hint's glyph is drawn for unless a hint names its own. */
		device?: "keyboard" | "xbox" | "playstation" | "generic";
		size?: Size;
		tone?: FullTone;
		justify?: HintBarJustify;
		/** Makes each entry a button that raises `hint`. */
		interactive?: boolean;
		/** The accessible name of the bar. */
		label?: string;
		/** The word announced after an unavailable entry's label. */
		unavailableLabel?: string;
		/** Fired when an available entry of an `interactive` bar is activated; `detail` carries `{ id, index, label }`. */
		onhint?: (event: CustomEvent<{ id: string | null; index: number; label: string }>) => void;
		/** Any other attribute (`title`, `id`, `data-*`, `aria-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let {
		hints = [],
		device,
		size,
		tone,
		justify,
		interactive = false,
		label,
		unavailableLabel,
		onhint,
		...rest
	}: Props = $props();

	let el: HTMLElement | undefined = $state();

	$effect(() => {
		if (!el) return;
		(el as unknown as { hints: HintBarHint[] }).hints = hints;
	});
</script>

<xtyle-hint-bar
	{...rest}
	bind:this={el}
	{device}
	{size}
	{tone}
	{justify}
	interactive={interactive || undefined}
	{label}
	unavailable-label={unavailableLabel}
	{onhint}
></xtyle-hint-bar>
