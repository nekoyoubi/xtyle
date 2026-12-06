import { XtyleElement, define, type StyleMode } from "./base.js";
import { kbdHostCss, type KbdSize, type KbdTone } from "../markup/index.js";
import { FragmentHost } from "./fragment-host.js";
import { manifest, fragmentSources } from "./fragments/kbd/source.generated.js";
import { resolveOptionalTone, resolveOptionalVocab, resolveVocab, KBD_DEVICES, KBD_GLYPHS, KBD_SIZES } from "../vocab.js";

export type KbdDevice = (typeof KBD_DEVICES)[number];
export type KbdGlyph = (typeof KBD_GLYPHS)[number];

export class XtyleKbd extends XtyleElement {
	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "kbd", {
		applyIntent: () => {},
	});

	protected override get styleMode(): StyleMode {
		return "auto";
	}

	static get observedAttributes(): string[] {
		return ["size", "tone", "device", "glyph"];
	}

	get size(): KbdSize {
		return resolveVocab(this.getAttribute("size"), KBD_SIZES, "md", "kbd size");
	}
	set size(value: KbdSize) {
		this.setAttribute("size", value);
	}

	get tone(): KbdTone | null {
		return resolveOptionalTone<KbdTone>(this.getAttribute("tone"));
	}
	set tone(value: KbdTone | null) {
		if (value) this.setAttribute("tone", value);
		else this.removeAttribute("tone");
	}

	/** Which device's art a `glyph` draws in. `keyboard` (the default) draws the key cap text. */
	get device(): KbdDevice {
		return resolveVocab(this.getAttribute("device"), KBD_DEVICES, "keyboard", "kbd device");
	}
	set device(value: KbdDevice) {
		this.setAttribute("device", value);
	}

	/** A device-neutral gamepad control (`face-south`, `bumper-left`, `dpad-up`, …), drawn in the `device`'s art. */
	get glyph(): KbdGlyph | null {
		return resolveOptionalVocab(this.getAttribute("glyph"), KBD_GLYPHS, "kbd glyph");
	}
	set glyph(value: KbdGlyph | null) {
		if (value) this.setAttribute("glyph", value);
		else this.removeAttribute("glyph");
	}

	attributeChangedCallback(): void {
		if (this.root.firstChild) this.render();
	}

	private get bindings(): Record<string, unknown> {
		return { size: this.size, tone: this.tone, device: this.device, glyph: this.glyph };
	}

	protected template(): string {
		return "";
	}

	protected override render(): void {
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(kbdHostCss);
		this.fragment.reshapeIfChanged(`${this.device}|${this.glyph ?? ""}`);
		this.fragment.update(this.bindings);
	}
}

define("xtyle-kbd", XtyleKbd);
