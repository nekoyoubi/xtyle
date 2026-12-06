<script lang="ts">
	import "@xtyle/core/elements/rating.js";
	import type { Size } from "@xtyle/core";

	interface Props {
		value?: number;
		max?: number;
		size?: Size;
		/** The icon a filled unit draws: `star` (default), any functional glyph, a shape (`slant`), or a mark spec (`taco--…`). */
		icon?: string;
		/** The icon an empty unit draws. Defaults to the filled icon's silhouette in the track color. */
		emptyIcon?: string;
		/** The icon an open unit draws. Defaults to the empty icon with the `openMark` over it. */
		openIcon?: string;
		/** The icon a locked unit draws. Defaults to the empty icon, dimmed. */
		lockedIcon?: string;
		/** The icon a previewed gain draws. Defaults to the filled icon, lightened. */
		gainIcon?: string;
		/** The icon a previewed loss draws. Defaults to the filled icon in the danger color. */
		lossIcon?: string;
		/** How many units after the filled ones are available to take now. */
		open?: number;
		/** How many units at the end can't be reached yet. */
		locked?: number;
		/** A previewed change to the value: positive shows a gain, negative a loss. */
		pending?: number;
		/** The mark over an open unit that has no icon of its own. Defaults to `+`; empty draws none. */
		openMark?: string;
		/** A tone per unit, comma-separated; the last carries on (`success,success,warn`). */
		tones?: string;
		/** The color of an open unit's mark or icon. Defaults to `success`. */
		openTone?: string;
		/** Space between units: a space step (`2`, `-1` to overlap) or any CSS length. */
		gap?: string | number;
		/** `row` (default), `wrap`, or `ring`. */
		layout?: "row" | "wrap" | "ring";
		/** Read-only display (fixed, fractional). Omit for an interactive slider (focusable, click / keys). */
		readonly?: boolean;
		/** Snap interactive input to half steps. */
		allowHalf?: boolean;
		/** The series scheme a colorful mark draws its palette from. */
		colors?: string;
		/** Fill tone for a monochrome icon: a register hue (`accent`, `success`, `red`, …). */
		tone?: string;
		/** Form field name; when set, the value posts through a hidden input. */
		name?: string;
		/** Accessible label (also the no-JS fallback text). */
		label?: string;
		/** Fires as the pointer moves across the row. `event.detail` carries `{ value }`. */
		oninput?: (event: CustomEvent<{ value: number }>) => void;
		/** Fires when the rating is committed. `event.detail` carries `{ value }`. */
		onchange?: (event: CustomEvent<{ value: number }>) => void;
		/** Any other attribute (`title`, `id`, `data-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let {
		value = 0,
		max = 5,
		size,
		icon,
		emptyIcon,
		openIcon,
		lockedIcon,
		gainIcon,
		lossIcon,
		open,
		locked,
		pending,
		openMark,
		tones,
		openTone,
		gap,
		layout,
		readonly,
		allowHalf,
		colors,
		tone,
		name,
		label,
		oninput,
		onchange,
		...rest
	}: Props = $props();
</script>

<xtyle-rating
	{...rest}
	{oninput}
	{onchange}
	value={value}
	max={max}
	{size}
	{icon}
	empty-icon={emptyIcon}
	open-icon={openIcon}
	locked-icon={lockedIcon}
	gain-icon={gainIcon}
	loss-icon={lossIcon}
	{open}
	{locked}
	{pending}
	open-mark={openMark}
	{tones}
	open-tone={openTone}
	{gap}
	{layout}
	{colors}
	{tone}
	{name}
	{label}
	readonly={readonly || undefined}
	allow-half={allowHalf || undefined}>{label ?? `${value} out of ${max}`}</xtyle-rating>
