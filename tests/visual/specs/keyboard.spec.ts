import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { themeEnvelope } from "./lib/theme.ts";
import { waitForTheme } from "./lib/page.ts";

const settleFocusOn = async (page: Page, target: Locator) => {
	await expect
		.poll(
			async () => {
				await target.focus().catch(() => {});
				return target.evaluate((el) => el === document.activeElement || el.contains(document.activeElement));
			},
			{ message: "focus never settled on the item before the key was pressed", timeout: 10_000 },
		)
		.toBe(true);
};

const drawn = (host: Locator) =>
	expect(host, "the component never drew, so its keyboard handling was never wired").toHaveAttribute("data-xtyle-drawn", "", {
		timeout: 10_000,
	});

const complaints = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
	const heard: string[] = [];
	complaints.set(page, heard);
	page.on("console", (msg) => {
		if (msg.text().startsWith("xtyle")) heard.push(msg.text());
	});
});

test.afterEach(({ page }) => {
	expect(
		[...new Set(complaints.get(page) ?? [])],
		"a component complained about its own usage while being driven from the keyboard",
	).toEqual([]);
});

const open = async (page: Page, id: string) => {
	await page.goto(`/components/${id}/`, { waitUntil: "domcontentloaded" });
	await waitForTheme(page);
};

const focused = (page: Page) =>
	page.evaluate(() => {
		const deep = (node: Element | null): Element | null => {
			const shadow = node?.shadowRoot?.activeElement;
			return shadow ? deep(shadow) : node;
		};
		const el = deep(document.activeElement);
		if (!el) return null;
		return {
			tag: el.tagName.toLowerCase(),
			role: el.getAttribute("role"),
			key: el.getAttribute("data-key"),
			text: (el.textContent ?? "").trim().slice(0, 24),
			inDialog: Boolean(el.closest("dialog, [role=dialog]")),
		};
	});

test.describe("a dialog keeps focus and gives it back", () => {
	test("moves focus inside on open, and restores it to the trigger on Escape", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "dialog");

		const trigger = page.locator("[data-open=confirm]").locator("button").first();
		await trigger.focus();
		await trigger.press("Enter");

		await expect(page.locator("dialog[open]").first()).toBeVisible();
		await expect
			.poll(async () => (await focused(page))?.inDialog, { message: "focus never entered the dialog" })
			.toBe(true);

		await page.keyboard.press("Escape");
		await expect(page.locator("dialog[open]")).toHaveCount(0);
		await expect
			.poll(async () => trigger.evaluate((el) => el === document.activeElement || el.contains(document.activeElement)), {
				message: "focus never came back to the trigger that opened it",
			})
			.toBe(true);
	});
});

test.describe("a tab strip moves on the arrows", () => {
	test("keeps one tab stop and walks selection with ArrowRight", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "tabs");

		const strip = page.locator("xtyle-tabs").first();
		await drawn(strip);
		const stops = await strip.evaluate((el) =>
			[...(el.shadowRoot ?? el).querySelectorAll('[role="tab"]')].map((tab) => tab.getAttribute("tabindex")),
		);
		expect(stops.filter((value) => value === "0"), "a roving tab strip carries exactly one tab stop").toHaveLength(1);

		const first = strip.locator('[role="tab"]').first();
		await settleFocusOn(page, first);
		const before = await focused(page);

		await expect
			.poll(
				async () => {
					await page.keyboard.press("ArrowRight");
					return (await focused(page))?.key;
				},
				{ message: "ArrowRight moved nothing once the strip was wired", intervals: [250] },
			)
			.not.toBe(before?.key);
		expect((await focused(page))?.role, "the arrows should land on another tab").toBe("tab");
	});
});

test.describe("a switch answers the keyboard", () => {
	test("flips aria-checked on Space and reports it on the host", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "switch");

		const host = page.locator("xtyle-switch").first();
		await drawn(host);
		const control = host.locator('[role="switch"], input[type="checkbox"], button').first();
		const state = () =>
			control.evaluate((el) =>
				el.getAttribute("aria-checked") ?? String((el as HTMLInputElement).checked ?? ""),
			);

		await control.focus();
		const before = await state();
		await page.keyboard.press("Space");

		await expect.poll(state, { message: "Space did not flip the switch" }).not.toBe(before);
	});
});

const SUBSTRATE = [
	{ id: "segmented", host: "xtyle-segmented", item: '[role="radio"]', key: "ArrowRight" },
	{ id: "list", host: "xtyle-list[interaction=selectable]", item: '[role="option"]', key: "ArrowDown" },
	{ id: "tree", host: "xtyle-tree", item: '[role="treeitem"]', key: "ArrowDown" },
];

test.describe("the collection substrate rovers on one tab stop", () => {
	for (const skin of SUBSTRATE) {
		test(`${skin.id} keeps one tab stop and moves on ${skin.key}`, async ({ page, context }) => {
			await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
			await open(page, skin.id);

			const host = page.locator(skin.host).first();
			await expect(host).toBeVisible();
			await drawn(host);

			const stops = await host.evaluate(
				(el, selector) =>
					[...(el.shadowRoot ?? el).querySelectorAll(selector)].map((item) => item.getAttribute("tabindex")),
				skin.item,
			);
			expect(stops.length, `${skin.id} rendered no items to rove across`).toBeGreaterThan(1);
			expect(
				stops.filter((value) => value === "0").length,
				`${skin.id} should expose exactly one tab stop, found ${stops.filter((v) => v === "0").length}`,
			).toBe(1);

			const first = host.locator(skin.item).first();
			await settleFocusOn(page, first);
			const before = await focused(page);
			await page.keyboard.press(skin.key);

			await expect
				.poll(async () => (await focused(page))?.text, { message: `${skin.key} moved nothing in ${skin.id}` })
				.not.toBe(before?.text);
		});
	}
});

test.describe("a menu opens on the keyboard and hands focus back", () => {
	test("ArrowDown opens onto an item, moves, and Escape returns to the trigger", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "menu");

		const host = page.locator("xtyle-menu").first();
		await drawn(host);
		const trigger = host.locator("[data-trigger]").first();
		await settleFocusOn(page, trigger);
		await page.keyboard.press("ArrowDown");

		await expect
			.poll(async () => (await focused(page))?.role, { message: "ArrowDown did not land focus on a menu item" })
			.toBe("menuitem");
		const first = await focused(page);

		await page.keyboard.press("ArrowDown");
		await expect
			.poll(async () => (await focused(page))?.text, { message: "ArrowDown did not move within the menu" })
			.not.toBe(first?.text);

		await page.keyboard.press("Escape");
		await expect
			.poll(
				async () => trigger.evaluate((el) => el === document.activeElement || el.contains(document.activeElement)),
				{ message: "Escape did not hand focus back to the trigger" },
			)
			.toBe(true);
	});
});

test.describe("a modal popover traps focus through shadow-rendered controls", () => {
	test("lands on the first field's input and wraps Tab between the inner controls", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "popover");
		await page.evaluate(async () => {
			const anchor = document.createElement("button");
			anchor.id = "trap-anchor";
			anchor.textContent = "Open";
			const pop = document.createElement("xtyle-popover");
			pop.id = "trap";
			pop.setAttribute("modal", "");
			pop.setAttribute("label", "Trap");
			pop.innerHTML = `<xtyle-field label="First" id="trap-first"></xtyle-field><xtyle-field label="Last" id="trap-last"></xtyle-field>`;
			document.body.append(anchor, pop);
			for (let tries = 0; tries < 60; tries++) {
				const ready = ["trap-first", "trap-last"].every((id) => document.getElementById(id)?.shadowRoot?.querySelector("input"));
				if (ready) break;
				await new Promise((resolve) => setTimeout(resolve, 50));
			}
			(pop as HTMLElement & { openFrom(el: HTMLElement): void }).openFrom(anchor);
		});
		const leafHost = () =>
			page.evaluate(() => {
				let el = document.activeElement;
				while (el?.shadowRoot?.activeElement) {
					if (el.id.startsWith("trap-")) return `${el.id}:${el.shadowRoot.activeElement.tagName.toLowerCase()}`;
					el = el.shadowRoot.activeElement;
				}
				return el ? `${el.id}:${el.tagName.toLowerCase()}` : null;
			});
		await expect.poll(leafHost, { message: "initial focus did not reach the first field's input" }).toBe("trap-first:input");
		await page.keyboard.press("Shift+Tab");
		await expect.poll(leafHost, { message: "Shift+Tab from the first control did not wrap to the last" }).toBe("trap-last:input");
		await page.keyboard.press("Tab");
		await expect.poll(leafHost, { message: "Tab from the last control did not wrap to the first" }).toBe("trap-first:input");
	});
});

test.describe("closing an overlay hands focus back into a shadow-rendered trigger", () => {
	test("Escape returns focus to the inner control of the xtyle-button that opened the popover", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "popover");
		await page.evaluate(async () => {
			const trigger = document.createElement("xtyle-button");
			trigger.id = "return-trigger";
			trigger.textContent = "Open";
			const pop = document.createElement("xtyle-popover");
			pop.id = "return-pop";
			pop.setAttribute("label", "Return");
			pop.innerHTML = `<button id="return-inside">Inside</button>`;
			document.body.append(trigger, pop);
			await (trigger as HTMLElement & { whenDrawn(): Promise<void> }).whenDrawn();
			trigger.shadowRoot!.querySelector("button")!.focus();
			(pop as HTMLElement & { openFrom(el: HTMLElement): void }).openFrom(trigger);
		});
		const leaf = () =>
			page.evaluate(() => {
				let el = document.activeElement;
				let host = "";
				while (el?.shadowRoot?.activeElement) {
					host = el.id;
					el = el.shadowRoot.activeElement;
				}
				return `${host || el?.id}:${el?.tagName.toLowerCase()}`;
			});
		await expect.poll(leaf, { message: "the popover never took focus" }).toBe("return-inside:button");
		await page.keyboard.press("Escape");
		await expect.poll(leaf, { message: "focus did not return into the trigger's inner button" }).toBe("return-trigger:button");
	});
});

const DELEGATES = [
	{ tag: "xtyle-field", markup: `<xtyle-field label="Name"></xtyle-field>`, lands: "input" },
	{ tag: "xtyle-textarea", markup: `<xtyle-textarea label="Notes"></xtyle-textarea>`, lands: "textarea" },
	{ tag: "xtyle-number-input", markup: `<xtyle-number-input label="Count"></xtyle-number-input>`, lands: "input" },
	{ tag: "xtyle-select", markup: `<xtyle-select label="Size"><option>S</option><option>M</option></xtyle-select>`, lands: "select" },
	{ tag: "xtyle-checkbox", markup: `<xtyle-checkbox label="Agree"></xtyle-checkbox>`, lands: "input" },
	{ tag: "xtyle-radio", markup: `<xtyle-radio label="One"></xtyle-radio>`, lands: "input" },
	{ tag: "xtyle-switch", markup: `<xtyle-switch label="Wi-Fi"></xtyle-switch>`, lands: '[role="switch"]' },
	{ tag: "xtyle-slider", markup: `<xtyle-slider label="Volume" value="40"></xtyle-slider>`, lands: '[role="slider"]' },
	{ tag: "xtyle-button", markup: `<xtyle-button>Save</xtyle-button>`, lands: "button" },
	{ tag: "xtyle-link", markup: `<xtyle-link href="#x">Docs</xtyle-link>`, lands: "a" },
	{ tag: "xtyle-segmented", markup: `<xtyle-segmented label="View" options="Day,Week,Month" value="Week"></xtyle-segmented>`, lands: '[role="radio"][data-value="Week"]' },
];

test.describe("a control's host hands focus to its control", () => {
	for (const control of DELEGATES) {
		test(`${control.tag}.focus() lands on ${control.lands}`, async ({ page, context }) => {
			await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
			await open(page, "field");
			const landed = await page.evaluate(async ({ tag, markup, lands }) => {
				const holder = document.createElement("div");
				holder.innerHTML = markup;
				document.body.prepend(holder);
				const host = holder.querySelector(tag) as HTMLElement & { whenDrawn(): Promise<void> };
				await host.whenDrawn();
				host.focus();
				const inner = host.shadowRoot?.activeElement ?? null;
				return {
					delegates: host.shadowRoot?.delegatesFocus ?? false,
					lands: Boolean(inner?.matches(lands)),
					hostFocus: host.matches(":focus"),
					hostRing: host.matches(":focus-visible"),
				};
			}, control);
			expect(landed).toEqual({ delegates: true, lands: true, hostFocus: true, hostRing: false });
		});
	}

	test("a button kept out of the tab order still takes focus when asked, and Tab passes it", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "field");
		await page.evaluate(async () => {
			const holder = document.createElement("div");
			holder.innerHTML = `<button id="df-before">before</button><xtyle-button id="df-quiet" focusable="false">Quiet</xtyle-button><button id="df-after">after</button>`;
			document.body.prepend(holder);
			await (holder.querySelector("xtyle-button") as HTMLElement & { whenDrawn(): Promise<void> }).whenDrawn();
		});
		await page.locator("#df-before").focus();
		await page.keyboard.press("Tab");
		await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("df-after");
		const asked = await page.evaluate(() => {
			const host = document.getElementById("df-quiet")!;
			host.focus();
			return host.shadowRoot?.activeElement?.localName ?? null;
		});
		expect(asked).toBe("button");
	});

	test("a server-rendered radio group delegates the same way a bare one does", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "radio");
		const group = page.locator("xtyle-radio-group").first();
		await expect(group).toBeVisible();
		const landed = await group.evaluate(async (host) => {
			await (host as HTMLElement & { whenDrawn(): Promise<void> }).whenDrawn?.();
			host.focus();
			let leaf = document.activeElement;
			while (leaf?.shadowRoot?.activeElement) leaf = leaf.shadowRoot.activeElement;
			return { delegates: host.shadowRoot?.delegatesFocus ?? false, inside: host.contains(document.activeElement), leaf: leaf?.localName ?? null };
		});
		expect(landed).toEqual({ delegates: true, inside: true, leaf: "input" });
	});
});

test.describe("a reveal fires from the keyboard", () => {
	test("Enter commits a control reveal, an arrow opens a container one, and Escape closes it", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "reveal");

		const travel = page.locator('xtyle-reveal[label="Travel to the abbey"]').first();
		await drawn(travel);
		const commits = await travel.evaluateHandle((host) => {
			const seen: string[] = [];
			host.addEventListener("xtyle:reveal-commit", (event) => seen.push((event as CustomEvent).detail.direction));
			return seen;
		});
		await settleFocusOn(page, travel.locator('[part="lid"]'));
		await expect.poll(async () => (await focused(page))?.role).toBe("button");
		await page.keyboard.press("Enter");
		await expect.poll(() => commits.evaluate((seen) => seen.join(","))).toBe("end");

		const message = page.locator('xtyle-reveal[label="Message from Ada"]').first();
		await drawn(message);
		await settleFocusOn(page, message.locator('[part="lid"]'));
		await page.keyboard.press("ArrowLeft");
		await expect.poll(() => message.getAttribute("open")).toBe("end");
		await page.keyboard.press("Escape");
		await expect.poll(() => message.getAttribute("open")).toBeNull();
	});

	test("Enter on a two-way reveal opens the start side first, and the next Enter takes it", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "reveal");

		const call = page.locator('xtyle-reveal[label="Incoming call from Katherine Johnson"]').first();
		await drawn(call);
		const commits = await call.evaluateHandle((host) => {
			const seen: string[] = [];
			host.addEventListener("xtyle:reveal-commit", (event) => seen.push((event as CustomEvent).detail.direction));
			return seen;
		});
		await settleFocusOn(page, call.locator('[part="lid"]'));
		await page.keyboard.press("Enter");
		await expect.poll(() => call.getAttribute("open")).toBe("start");
		expect(await commits.evaluate((seen) => seen.length), "the first Enter only shows the side").toBe(0);
		await page.keyboard.press("Enter");
		await expect.poll(() => commits.evaluate((seen) => seen.join(","))).toBe("start");
	});
});

const VIRTUAL_CURSOR = [
	{ id: "combobox", host: "xtyle-combobox", launch: "" },
	{ id: "command-palette", host: "xtyle-command-palette", launch: "#cp-launch" },
];

test.describe("a virtual cursor moves without taking focus", () => {
	for (const skin of VIRTUAL_CURSOR) {
		test(`${skin.id} walks aria-activedescendant and leaves focus on the input`, async ({ page, context }) => {
			await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
			await open(page, skin.id);

			await drawn(page.locator(skin.host).first());
			if (skin.launch) await page.locator(skin.launch).first().click();
			else await settleFocusOn(page, page.locator(skin.host).first().locator("input").first());

			const state = () =>
				page.evaluate(() => {
					const input = document.activeElement as HTMLInputElement | null;
					const owner = input?.closest?.("xtyle-combobox, xtyle-command-palette") ?? null;
					return {
						onInput: input?.tagName.toLowerCase() === "input",
						ad: input?.getAttribute?.("aria-activedescendant") ?? null,
						owned: Boolean(owner),
					};
				});

			await page.keyboard.press("ArrowDown");
			await expect.poll(async () => (await state()).ad, { message: `${skin.id} set no active descendant` }).toBeTruthy();
			const first = (await state()).ad;

			await page.keyboard.press("ArrowDown");
			await expect
				.poll(async () => (await state()).ad, { message: `${skin.id} did not move its active descendant` })
				.not.toBe(first);

			const end = await state();
			expect(end.onInput, `${skin.id} moved real focus off the input, which would break typing`).toBe(true);
			expect(end.owned, `${skin.id} left focus outside the component`).toBe(true);
		});
	}
});

test.describe("a date picker hands focus to its grid", () => {
	test("opens onto a day, walks the grid, and keeps focus on Escape", async ({ page, context }) => {
		await context.addInitScript((env: string) => localStorage.setItem("xtyle.themes.v1", env), themeEnvelope("xtyle-default"));
		await open(page, "date-picker");

		const host = page.locator("xtyle-date-picker").first();
		await drawn(host);
		const trigger = host.locator(".xtyle-datepicker__trigger").first();
		await settleFocusOn(page, trigger);
		await trigger.press("Enter");
		await expect(page.locator("xtyle-popover[open]").first()).toBeVisible();

		await expect
			.poll(async () => (await focused(page))?.tag, { message: "opening the calendar did not move focus into the grid" })
			.toBe("td");
		const firstDay = await focused(page);

		await page.keyboard.press("ArrowRight");
		await expect
			.poll(async () => (await focused(page))?.text, { message: "ArrowRight did not walk the grid" })
			.not.toBe(firstDay?.text);

		await page.keyboard.press("Escape");
		await expect(page.locator("xtyle-popover[open]")).toHaveCount(0, { timeout: 10_000 });
		await expect
			.poll(async () => host.evaluate((el) => el.contains(document.activeElement)), {
				message: "closing the calendar left focus on nothing",
				timeout: 10_000,
			})
			.toBe(true);
	});
});
