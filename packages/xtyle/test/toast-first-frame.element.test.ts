// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "../src/elements/toast.js";
import { awaitsDraw, whenDrawn } from "../src/elements/fragment-host.js";

describe("a toast drawn before its fill has loaded", () => {
	it("carries its severity's role from the first frame, not the polite default", async () => {
		const toast = document.createElement("xtyle-toast");
		toast.setAttribute("severity", "danger");
		toast.textContent = "Could not save";
		document.body.append(toast);
		expect(awaitsDraw(toast)).toBe(true);
		const region = (toast.shadowRoot ?? toast).querySelector("[data-root]") as Element;
		expect(region.getAttribute("role")).toBe("alert");
		expect(region.getAttribute("aria-live")).toBe("assertive");
		await whenDrawn(toast);
		expect(region.getAttribute("role")).toBe("alert");
		expect(toast.hasAttribute("data-xtyle-drawn")).toBe(true);
	});
});
