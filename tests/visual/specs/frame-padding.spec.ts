import { test, expect } from "@playwright/test";

type Measured = { height: number; padding: [string, string, string, string] };

async function measure(page: import("@playwright/test").Page, markup: string[]): Promise<Measured[]> {
	return page.evaluate(async (markup) => {
		await customElements.whenDefined("xtyle-button");
		const holder = document.createElement("div");
		holder.style.cssText = "display:flex;align-items:flex-start;gap:16px;padding:24px";
		holder.innerHTML = markup.join("");
		document.body.append(holder);
		const buttons = Array.from(holder.querySelectorAll("xtyle-button")) as Array<HTMLElement & { whenDrawn?: () => Promise<void> }>;
		await Promise.all(buttons.map((button) => button.whenDrawn?.()));
		for (let at = 0; at < 4; at++) await new Promise((done) => requestAnimationFrame(() => done(null)));
		const result = buttons.map((button) => {
			const native = (button.shadowRoot ?? button).querySelector<HTMLElement>(".xtyle-button")!;
			const style = getComputedStyle(native);
			return {
				height: native.getBoundingClientRect().height,
				padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft] as [string, string, string, string],
			};
		});
		holder.remove();
		return result;
	}, markup);
}

test.beforeEach(async ({ page }) => {
	await page.goto("/components/button/");
	await page.waitForFunction(() => {
		const demo = document.querySelector<HTMLElement>('xtyle-button[frame="demo-heavy"]');
		return !!demo && !!(demo.shadowRoot ?? demo).querySelector(".xtyle-button__frame svg");
	});
});

test("a light frame leaves a button the size of a plain one where its size already clears it", async ({ page }) => {
	for (const size of ["md", "lg"]) {
		const [plain, framed] = await measure(page, [
			`<xtyle-button size="${size}" variant="ghost">Make</xtyle-button>`,
			`<xtyle-button size="${size}" variant="ghost" frame="demo-key">Make</xtyle-button>`,
		]);
		expect(framed!.height, size).toBe(plain!.height);
		expect(framed!.padding, size).toEqual(plain!.padding);
	}
});

test("a heavy frame grows the button's padding to clear its line and glow, and no further", async ({ page }) => {
	const [plain, heavy] = await measure(page, [
		`<xtyle-button variant="ghost">Make</xtyle-button>`,
		`<xtyle-button variant="ghost" frame="demo-heavy">Make</xtyle-button>`,
	]);
	expect(plain!.padding).toEqual(["8px", "16px", "8px", "16px"]);
	expect(heavy!.padding).toEqual(["12px", "16px", "12px", "16px"]);
	expect(heavy!.height).toBe(plain!.height + 8);
});

test("frame-padding=none draws the frame and keeps the size's own padding", async ({ page }) => {
	const [plain, unpadded] = await measure(page, [
		`<xtyle-button variant="ghost">Make</xtyle-button>`,
		`<xtyle-button variant="ghost" frame="demo-heavy" frame-padding="none">Make</xtyle-button>`,
	]);
	expect(unpadded!.padding).toEqual(plain!.padding);
	expect(unpadded!.height).toBe(plain!.height);
});

test("--xtyle-button-frame-padding replaces the computed padding, from the button or an ancestor", async ({ page }) => {
	const [own, inherited, unpadded] = await measure(page, [
		`<xtyle-button variant="ghost" frame="demo-heavy" style="--xtyle-button-frame-padding: 3px 30px">Make</xtyle-button>`,
		`<div style="--xtyle-button-frame-padding: 5px"><xtyle-button variant="ghost" frame="demo-heavy">Make</xtyle-button></div>`,
		`<xtyle-button variant="ghost" frame="demo-heavy" frame-padding="none" style="--xtyle-button-frame-padding: 2px 4px">Make</xtyle-button>`,
	]);
	expect(own!.padding).toEqual(["3px", "30px", "3px", "30px"]);
	expect(inherited!.padding).toEqual(["5px", "5px", "5px", "5px"]);
	expect(unpadded!.padding).toEqual(["2px", "4px", "2px", "4px"]);
});
