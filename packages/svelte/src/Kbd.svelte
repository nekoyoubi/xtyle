<script lang="ts">
	import "@xtyle/core/elements/kbd.js";
	import type { Snippet } from "svelte";
	import type { FullTone as KbdTone } from "@xtyle/core";
	import { KBD_SIZES } from "@xtyle/core";

	type KbdSize = (typeof KBD_SIZES)[number];

	interface Props {
		size?: KbdSize;
		tone?: KbdTone;
		/** Which device's art a `glyph` draws in: `keyboard` (default, draws the children), `xbox`, `playstation`, or `generic`. */
		device?: "keyboard" | "xbox" | "playstation" | "generic";
		/** A device-neutral gamepad control (`face-south`, `bumper-left`, `dpad-up`, `stick-left`, `start`, …). */
		glyph?: string;
		children?: Snippet;
		/** Any other attribute (`title`, `id`, `data-*`, `aria-*`, …) passes through to the element. */
		[key: string]: unknown;
	}

	let { size = "md", tone, device, glyph, children, ...rest }: Props = $props();
</script>

<xtyle-kbd {...rest} {size} {tone} {device} {glyph}>
	{@render children?.()}
</xtyle-kbd>
