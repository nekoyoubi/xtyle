<script lang="ts">
	import "@xtyle/core/elements/keyboard.js";
	import type { KeyboardActionInput, Size } from "@xtyle/core";

	interface Props {
		value?: string;
		/** The character keys, one string per row. */
		rows?: string | readonly string[];
		/** The action row: built-in ids, characters that type themselves, and `{ id, label?, text? }` keys. */
		actions?: string | readonly KeyboardActionInput[];
		/** Turns every letter over and relabels the keys. */
		shift?: boolean;
		maxLength?: number;
		minLength?: number;
		placeholder?: string;
		/** Stepping past an edge of the grid comes round to the other side. */
		wrap?: boolean;
		size?: Size;
		/** The accessible name of the key grid. */
		label?: string;
		disabled?: boolean;
		/** Set false to keep every key out of sequential focus navigation, for a game driving it through `press()`. */
		focusable?: boolean;
		/** Mark this as the one an app-owned keyboard cursor rests on: draws the focus ring on the cursor's key without moving focus. */
		cursor?: boolean;
		name?: string;
		/** Fired whenever the text changes; `detail` carries `{ value }`. */
		oninput?: (event: CustomEvent<{ value: string }>) => void;
		/** Fired when Done is activated with enough text; `detail` carries `{ value }`. */
		ondone?: (event: CustomEvent<{ value: string }>) => void;
		/** Fired when the back action runs with nothing left to erase. */
		oncancel?: (event: Event) => void;
		/** Fired when a key of your own from `actions` is activated; `detail` carries `{ id, value }`. */
		onaction?: (event: CustomEvent<{ id: string; value: string }>) => void;
		/** Any other attribute (`title`, `id`, `data-*`, `aria-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let {
		value = $bindable(""),
		rows,
		actions,
		shift = false,
		maxLength,
		minLength,
		placeholder,
		wrap = false,
		size,
		label,
		disabled = false,
		focusable,
		cursor = false,
		name,
		oninput,
		ondone,
		oncancel,
		onaction,
		...rest
	}: Props = $props();

	type KeyboardHost = HTMLElement & {
		rows: string | readonly string[] | null;
		actions: string | readonly KeyboardActionInput[] | null;
		press(key: string): boolean;
	};

	let host: KeyboardHost | undefined = $state();

	/** Drive the keyboard from a game's own input: arrows, Home/End, Enter/Space, Backspace/Escape, or a character. Answers whether it did anything. */
	export function press(key: string): boolean {
		return host?.press(key) ?? false;
	}

	$effect(() => {
		if (host && Array.isArray(rows)) host.rows = rows;
	});

	$effect(() => {
		if (host && Array.isArray(actions)) host.actions = actions;
	});

	function handleInput(event: Event) {
		value = (event as CustomEvent<{ value: string }>).detail?.value ?? (event.currentTarget as HTMLElement & { value: string }).value;
		oninput?.(event as CustomEvent<{ value: string }>);
	}
</script>

<xtyle-keyboard
	bind:this={host}
	{...rest}
	value={value || undefined}
	rows={typeof rows === "string" ? rows : undefined}
	actions={typeof actions === "string" ? actions : undefined}
	shift={shift || undefined}
	max-length={maxLength}
	min-length={minLength}
	{placeholder}
	wrap={wrap || undefined}
	{size}
	{label}
	disabled={disabled || undefined}
	focusable={focusable === false ? "false" : undefined}
	cursor={cursor || undefined}
	{name}
	oninput={handleInput}
	{ondone}
	{oncancel}
	{onaction}
></xtyle-keyboard>
