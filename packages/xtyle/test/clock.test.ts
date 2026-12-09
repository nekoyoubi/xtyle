// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { clockSheet, followClock, liveKnobs, liveSourceNames, liveValue, onClockTick, registerLiveSource, unregisterLiveSources, withLiveKnobs, deriveInScheme } from "../src/clock.js";
import { nxiNite, xtyleDefault } from "../src/derive.js";
import { schemeOf } from "../src/color.js";

const at = (hours: number, minutes = 0): Date => new Date(2026, 11, 9, hours, minutes);

afterEach(() => {
	document.head.innerHTML = "";
	vi.useRealTimers();
});

describe("live knobs", () => {
	it("reads the hour as a fractional hour", () => {
		expect(liveValue("hour", at(13, 30))).toBe(13.5);
	});

	it("finds a knob by its declared `live` source, never by the algorithm's name", () => {
		expect([...liveKnobs(nxiNite, { hour: "live" } as never)]).toEqual([["hour", "hour"]]);
		expect(liveKnobs(nxiNite, {}).size).toBe(0);
		expect(liveKnobs(nxiNite, {}, true).size).toBe(1);
		expect(liveKnobs(nxiNite, { hour: 9 } as never, true).size).toBe(0);
		expect(liveKnobs(xtyleDefault, { hour: "live" } as never, true).size).toBe(0);
	});

	it("substitutes the source's reading for each live knob", () => {
		const live = liveKnobs(nxiNite, { hour: "live" } as never);
		expect(withLiveKnobs({ hour: "live" } as never, live, at(6, 15))).toMatchObject({ hour: 6.25 });
	});

	it("follows a source registered later, and restores the built-in when its owner goes", () => {
		registerLiveSource("hour", () => 3, { owner: "test-live" });
		expect(liveValue("hour", at(13))).toBe(3);
		expect(unregisterLiveSources("test-live")).toEqual(["hour"]);
		expect(liveValue("hour", at(13))).toBe(13);
		registerLiveSource("tide", (now) => now.getHours() / 2, { owner: "test-live" });
		expect(liveSourceNames()).toContain("tide");
		expect(liveValue("tide", at(10))).toBe(5);
		unregisterLiveSources("test-live");
	});

	it("warns once about a source nothing registered, and leaves that knob to its default", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const tidal = { ...nxiNite, id: "tidal", knobSpecs: nxiNite.knobSpecs.map((spec) => ({ ...spec, live: "tide" })) };
		expect(liveKnobs(tidal, { hour: "live" } as never).size).toBe(0);
		expect(liveKnobs(tidal, { hour: "live" } as never).size).toBe(0);
		expect(warn).toHaveBeenCalledOnce();
		expect(withLiveKnobs({ hour: "live" } as never, new Map())).toEqual({});
		warn.mockRestore();
	});
});

describe("onClockTick", () => {
	it("ticks on the interval and when the tab comes back into view, until stopped", () => {
		vi.useFakeTimers();
		const tick = vi.fn();
		const stop = onClockTick(tick, 1000);
		vi.advanceTimersByTime(2000);
		expect(tick).toHaveBeenCalledTimes(2);
		document.dispatchEvent(new Event("visibilitychange"));
		expect(tick).toHaveBeenCalledTimes(3);
		stop();
		vi.advanceTimersByTime(2000);
		expect(tick).toHaveBeenCalledTimes(3);
	});
});

describe("deriveInScheme", () => {
	it("lands on the scheme asked for, whichever the algorithm defaults to", () => {
		expect(schemeOf(deriveInScheme(xtyleDefault, {}, "light")["--bg-0"]!)).toBe("light");
		expect(schemeOf(deriveInScheme(xtyleDefault, {}, "dark")["--bg-0"]!)).toBe("dark");
	});
});

describe("clockSheet", () => {
	it("writes both schemes under their selectors and moves with the hour", () => {
		const noon = clockSheet({ algorithm: nxiNite }, { now: () => at(12) });
		const night = clockSheet({ algorithm: nxiNite }, { now: () => at(23) });
		expect(noon).toContain(":root {");
		expect(noon).toContain(':root[data-scheme="light"] {');
		expect(night).not.toBe(noon);
	});

	it("holds a pinned hour still", () => {
		const pinned = { algorithm: nxiNite, knobs: { hour: 18 } } as never;
		expect(clockSheet(pinned, { now: () => at(3) })).toBe(clockSheet(pinned, { now: () => at(15) }));
	});
});

describe("followClock", () => {
	it("writes a sheet, re-derives on the interval, and removes it on stop", () => {
		vi.useFakeTimers();
		let now = at(9);
		const stop = followClock({ algorithm: nxiNite }, { interval: 1000, now: () => now });
		const style = document.getElementById("xtyle-clock")!;
		const morning = style.textContent;
		expect(morning).toContain("--bg-0");
		now = at(22);
		vi.advanceTimersByTime(1000);
		expect(style.textContent).not.toBe(morning);
		stop();
		expect(document.getElementById("xtyle-clock")).toBeNull();
	});

	it("warns and does nothing for an algorithm with no live knob", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		followClock({ algorithm: xtyleDefault })();
		expect(warn).toHaveBeenCalledOnce();
		expect(document.getElementById("xtyle-clock")).toBeNull();
		warn.mockRestore();
	});
});
