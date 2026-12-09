interface Layer<T> {
	definition: T;
	owner: string | undefined;
}

export class LayeredRegistry<T extends { name: string }> {
	private layers = new Map<string, Layer<T>[]>();

	constructor(builtIns: readonly T[] = []) {
		for (const definition of builtIns) this.set(definition, undefined);
	}

	set(definition: T, owner: string | undefined): void {
		const stack = (this.layers.get(definition.name) ?? []).filter((layer) => layer.owner !== owner);
		stack.push({ definition, owner });
		this.layers.set(definition.name, stack);
	}

	get(name: string): T | undefined {
		return this.layers.get(name)?.at(-1)?.definition;
	}

	has(name: string): boolean {
		return this.layers.has(name);
	}

	values(): T[] {
		return [...this.layers.values()].map((stack) => (stack.at(-1) as Layer<T>).definition);
	}

	deleteName(name: string, owner?: string): boolean {
		const stack = this.layers.get(name);
		if (!stack) return false;
		if (owner === undefined) return this.layers.delete(name);
		const kept = stack.filter((layer) => layer.owner !== owner);
		if (kept.length === stack.length) return false;
		if (kept.length) this.layers.set(name, kept);
		else this.layers.delete(name);
		return true;
	}

	deleteOwner(owner: string): string[] {
		const removed: string[] = [];
		for (const name of [...this.layers.keys()]) {
			if (this.deleteName(name, owner)) removed.push(name);
		}
		return removed;
	}
}
