export type PartState = "checked" | "selected" | "current" | "done" | "expanded" | "pressed" | "disabled" | "indeterminate";

export function partList(name: string, states: Partial<Record<PartState, boolean | undefined>>): string {
	const held = (Object.keys(states) as PartState[]).filter((state) => states[state]);
	return [name, ...held].join(" ");
}
