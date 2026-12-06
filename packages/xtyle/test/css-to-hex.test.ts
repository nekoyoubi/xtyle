import { describe, expect, it } from "vitest";
import { cssToHex } from "../src/color.js";

describe("cssToHex", () => {
	it("leaves the corners of sRGB where they are", () => {
		for (const hex of ["#0000ff", "#00ff00", "#ff0000", "#00ffff", "#ff00ff", "#ffff00", "#ffffff", "#000000"]) {
			expect(cssToHex(hex)).toBe(hex);
		}
		expect(cssToHex("rgb(0,0,255)")).toBe("#0000ff");
		expect(cssToHex("red")).toBe("#ff0000");
	});

	it("keeps alpha on a saturated primary", () => {
		expect(cssToHex("rgba(0,0,255,0.5)")).toBe("#0000ff80");
		expect(cssToHex("#0000ff80")).toBe("#0000ff80");
	});

	it("passes every hex alpha through exactly, short hex included", () => {
		const drifted: string[] = [];
		for (let a = 0; a < 255; a++) {
			const hex = `#123456${a.toString(16).padStart(2, "0")}`;
			if (cssToHex(hex) !== hex) drifted.push(`${hex} -> ${cssToHex(hex)}`);
		}
		expect(drifted).toEqual([]);
		expect(cssToHex("#123456ff")).toBe("#123456");
		expect(cssToHex("#abcd")).toBe("#aabbccdd");
		expect(cssToHex("#abc1")).toBe("#aabbcc11");
		expect(cssToHex("rgb(18 52 86 / 0.0039215686)")).toBe("#12345601");
	});

	it("still pulls an out-of-gamut color back into sRGB", () => {
		expect(cssToHex("oklch(0.7 0.4 145)")).toMatch(/^#[0-9a-f]{6}$/);
	});
});
