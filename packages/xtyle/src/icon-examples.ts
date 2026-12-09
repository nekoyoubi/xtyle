import type { Palette } from "./series.js";

/** One finished mark written in the icon-name grammar, ready to render, copy, or start from. */
export interface IconExample {
	/** The full icon name: the spec itself. */
	name: string;
	/** What the mark shows, in plain words. */
	title: string;
	/** The series palette the mark is drawn to read best in. A `---ps-` finish in the name still wins. */
	palette: Palette;
	/** Words to search it by. */
	tags: readonly string[];
}

const DICE_FACE = "---d3p8s1t20--pc1-e2e0e0--pc2-2d3038--pc3-000000";
const die = (face: number, pips: string): IconExample => ({
	name: `dice-${face}--square3-c1-o1c2${pips}${DICE_FACE}`,
	title: `A die showing ${face}`,
	palette: "accents",
	tags: ["dice", "die", "game", "random", "roll", String(face)],
});

/**
 * The worked library of finished marks: badges, objects, game pieces, weather, and shapes drawn point
 * by point with `poly` and `curve`. Each one is a plain icon name, so it renders anywhere a name does,
 * recolors with the theme, and makes a starting point for a new mark.
 */
export const ICON_EXAMPLES: readonly IconExample[] = [
	{ name: "Crest--shield-c1--star-s45-cf", title: "A star on a shield", palette: "accents", tags: ["crest", "shield", "star", "rank"] },
	{ name: "Bolt-badge--circle-c2--bolt-s52-cb", title: "A bolt on a disc", palette: "accents", tags: ["bolt", "energy", "power", "badge"] },
	die(1, "--dot-s20-c2"),
	die(2, "--dot-p7-x16-y-16-s20-c2--dot-p3-x-16-y16-s20-c2"),
	die(3, "--dot-p7-x12-y-12-s20-c2--dot-s20-c2--dot-p3-x-12-y12-s20-c2"),
	die(4, "--dot-p7-x16-y-16-s20-c2--dot-p1-x16-y16-s20-c2--dot-p3-x-16-y16-s20-c2--dot-p9-x-16-y-16-s20-c2"),
	die(5, "--dot-p7-x12-y-12-s20-c2--dot-p1-x12-y12-s20-c2--dot-s20-c2--dot-p3-x-12-y12-s20-c2--dot-p9-x-12-y-12-s20-c2"),
	die(6, "--dot-p7-x14-y-10-s20-c2--dot-p1-x14-y10-s20-c2--dot-p4-x14-s20-c2--dot-p6-x-14-s20-c2--dot-p3-x-14-y10-s20-c2--dot-p9-x-14-y-10-s20-c2"),
	{ name: "Target--ring-c1--dot-s28-c2", title: "A target", palette: "statuses", tags: ["target", "goal", "aim", "focus"] },
	{ name: "Heart-seal--circle-c3--heart-s48-cf", title: "A heart on a disc", palette: "skittles", tags: ["heart", "love", "favorite", "like"] },
	{ name: "Star-hex--hex-c1--star-s50-cb", title: "A star on a hexagon", palette: "accents", tags: ["star", "hex", "badge", "rank"] },
	{ name: "Gear-badge--circle-c2--gear-s54-cb", title: "A settings badge", palette: "accents", tags: ["settings", "gear", "options"] },
	{ name: "Eye-shield--shield-c4--eye-s46-cf", title: "An eye on a shield", palette: "skittles", tags: ["privacy", "watch", "visible", "eye"] },
	{ name: "Check-ring--ring-c1--check-s40-c1", title: "A check in a ring", palette: "statuses", tags: ["check", "done", "success", "complete"] },
	{ name: "Warn-diamond--diamond-c2--warning-s44-cb", title: "A warning on a diamond", palette: "statuses", tags: ["warning", "caution", "alert"] },
	{ name: "play-circle--circle-c1--play-s75-cb", title: "A play button", palette: "accents", tags: ["play", "media", "start", "video"] },
	{ name: "Moon--circle-c3--crescent-s60-cf", title: "A crescent moon on a disc", palette: "skittles", tags: ["moon", "night", "dark", "sleep"] },
	{ name: "Cross-shield--shield-c1--cross-s70-cf", title: "A cross on a shield", palette: "accents", tags: ["cross", "shield", "health", "crest"] },
	{ name: "Folder-tab--square-c2--folder-s52-cb", title: "A folder on a tile", palette: "accents", tags: ["folder", "files", "directory"] },
	{ name: "Bookmark--square1-c3--bookmark-s50-cf", title: "A bookmark on a tile", palette: "skittles", tags: ["bookmark", "save", "saved"] },
	{ name: "Palette-badge--circle-c4--palette-s50-cb", title: "A paint palette badge", palette: "skittles", tags: ["palette", "paint", "color", "theme"] },
	{ name: "Search-lens--circle-c1--search-s44-cb", title: "A search badge", palette: "accents", tags: ["search", "find", "lens", "magnify"] },
	{ name: "Bolt-diamond--diamond-c5--bolt-s54-cf", title: "A bolt on a diamond", palette: "skittles", tags: ["bolt", "energy", "power"] },
	{ name: "Alert-triangle--triangle-c2--warning-s34-cb", title: "A warning triangle", palette: "statuses", tags: ["warning", "alert", "caution", "hazard"] },
	{ name: "Twin-star--star-c1--star-s55-r180-c2", title: "A star inside a star", palette: "accents", tags: ["star", "rank", "special"] },
	{ name: "Pencil-note--square2-c3--pencil-s52-cf", title: "A pencil on a note", palette: "skittles", tags: ["edit", "note", "write", "pencil"] },
	{ name: "Download-badge--circle-c1--download-s48-cb", title: "A download badge", palette: "accents", tags: ["download", "save", "get"] },
	{ name: "heartbeat--heart-c5--heart-s60-cb-ko---d5p8s1t60", title: "A hollow heart with a shadow", palette: "skittles", tags: ["heart", "health", "life", "knockout"] },
	{ name: "Gear-hex--hex-c4--gear-s58-cf", title: "A gear on a hexagon", palette: "skittles", tags: ["settings", "gear", "hex"] },
	{ name: "Dot-grid--square-c1--dot-p1-s16-cf--dot-p3-s16-cf--dot-p7-s16-cf--dot-p9-s16-cf", title: "Four corner dots on a tile", palette: "accents", tags: ["grid", "dots", "pattern", "keypad"] },
	{ name: "shield-column--shield-c1--column-s80-cf", title: "A pale on a shield", palette: "accents", tags: ["heraldry", "shield", "column", "crest"] },
	{ name: "Thermal-ring--ring-c1--dot-s26-c5", title: "A thermal ring", palette: "thermal", tags: ["heat", "temperature", "ring"] },
	{ name: "Copy-badge--square3-c2--copy-s50-cb", title: "A copy badge", palette: "accents", tags: ["copy", "duplicate", "clipboard"] },
	{ name: "Crescent-star--circle-c4--crescent-s52-cf--star-p3-s18-cb", title: "A crescent and star", palette: "skittles", tags: ["moon", "star", "night"] },
	{ name: "Trash-badge--circle-c2--trash-s50-cb", title: "A delete badge", palette: "statuses", tags: ["delete", "trash", "remove", "bin"] },
	{ name: "Thermal-chip--hex-c1--dot-s30-c9---ps-thermal", title: "A chip that carries its own palette", palette: "accents", tags: ["chip", "thermal", "palette"] },
	{ name: "Skittle-crest--shield-c1--star-s45-c5---ps-skittles", title: "A crest in the crayon box", palette: "accents", tags: ["crest", "shield", "skittles"] },
	{ name: "database--cylinder-c1--disc-y-25-c3--disc-y-2-c2-a70", title: "A database drum", palette: "skittles", tags: ["database", "storage", "data", "server"] },
	{ name: "potion--flask-cf-a30--water-c8-y8--flask-i-ko", title: "A half-full potion", palette: "skittles", tags: ["potion", "flask", "health", "mana", "game", "lab"] },
	{ name: "key-badge--circle-c3--key-s60-cb-r-45", title: "A key on a disc", palette: "skittles", tags: ["key", "unlock", "access", "game"] },
	{ name: "locked--squircle-c1--lock-s56-cf", title: "A padlock on a tile", palette: "skittles", tags: ["lock", "secure", "private", "locked"] },
	{ name: "notify--bell-cf-s80--dot-p3-s32-c2-x-4-y6", title: "A bell with an unread badge", palette: "statuses", tags: ["notification", "bell", "alert", "unread"] },
	{ name: "royal--shield-c6--crown-s50-c3-y-2", title: "A crown on a shield", palette: "skittles", tags: ["crown", "royal", "rank", "crest", "game"] },
	{ name: "poison--circle-c1--skull-s60-cb", title: "A skull on a disc", palette: "skittles", tags: ["skull", "poison", "danger", "death", "game"] },
	{ name: "battle--circle-c1--sword-r45-s70-cb--sword-r-45-s70-cb", title: "Crossed swords", palette: "skittles", tags: ["battle", "sword", "combat", "fight", "game"] },
	{ name: "wait--circle-c5--hourglass-s55-cb", title: "An hourglass on a disc", palette: "skittles", tags: ["wait", "timer", "cooldown", "pending"] },
	{ name: "home-badge--squircle-c4--house-s58-cb", title: "A house on a tile", palette: "skittles", tags: ["home", "house", "start"] },
	{ name: "profile--circle-c6--person-s70-y10-cb--circle-i-ko", title: "A profile avatar", palette: "skittles", tags: ["profile", "user", "account", "avatar"] },
	{ name: "forest--pine-c4-s75-x-18-y6--pine-c4-s95-x12", title: "Two pine trees", palette: "skittles", tags: ["forest", "tree", "nature", "outdoors"] },
	{ name: "unread--envelope-c6--dot-p3-s32-c1-x-2-y4", title: "An envelope with an unread badge", palette: "skittles", tags: ["mail", "unread", "inbox", "message"] },
	{ name: "place--square2-ce--pin-c1-s70", title: "A map pin on a tile", palette: "skittles", tags: ["location", "map", "pin", "place"] },
	{ name: "plugin--puzzle-c5-r-10", title: "A tilted puzzle piece", palette: "skittles", tags: ["plugin", "extension", "mod", "puzzle"] },
	{ name: "machine--cog-c6-s75-x-12-y-12--cog-c3-s50-x18-y18-r22", title: "Two meshing cogs", palette: "skittles", tags: ["machine", "settings", "cog", "process"] },
	{ name: "pet--circle-c8--paw-s58-cb", title: "A paw print on a disc", palette: "skittles", tags: ["pet", "paw", "animal", "creature"] },
	{ name: "portal--circle-c7--spiral-s70-cf", title: "A spiral portal", palette: "skittles", tags: ["portal", "spiral", "magic", "warp", "game"] },
	{ name: "ocean--circle-c5--squiggle-s70-y-12-cb--squiggle-s70-y12-cb", title: "Waves on a disc", palette: "skittles", tags: ["ocean", "water", "waves", "sea"] },
	{ name: "night--circle-c7--crescent-s55-cf-x-6--star4-s20-p3-x-8-y8-cf", title: "A moon and a sparkle", palette: "skittles", tags: ["night", "moon", "sleep", "dark"] },
	{ name: "storm--cloud-c9-y-10--bolt-s50-c3-y28", title: "A storm cloud", palette: "skittles", tags: ["storm", "weather", "lightning", "cloud"] },
	{ name: "winner--seal-c3--crown-s46-cb", title: "A crown on a rosette", palette: "skittles", tags: ["winner", "award", "crown", "trophy", "game"] },
	{ name: "vault--shield-c6--lock-s50-cb", title: "A lock on a shield", palette: "skittles", tags: ["vault", "secure", "protected", "lock"] },
	{ name: "summit--sun-c3-s50-p3-x-6-y6--mountain-c4-y10", title: "A mountain under the sun", palette: "skittles", tags: ["mountain", "landscape", "outdoors", "summit"] },
	{ name: "ghost--curve-pts50,5,85,25,90,95,70,80,50,95,30,80,10,95,15,25-c9--dot-s12-x-8-y-8-cb--dot-s12-x8-y-8-cb", title: "A ghost drawn as one curve", palette: "skittles", tags: ["ghost", "spooky", "curve", "drawn", "game"] },
	{ name: "wave-mark--curveline-pts5,60,25,30,50,60,75,30,95,60-c6-s90", title: "A hand-drawn wave line", palette: "skittles", tags: ["wave", "line", "curve", "drawn"] },
	{ name: "flag--poly-pts10,5,95,25,10,45-c1--line-r90-s95-x-38", title: "A pennant on a pole", palette: "skittles", tags: ["flag", "pennant", "goal", "poly", "drawn"] },
];

/** The slot a mod fills to add finished marks to the library, declared in its own manifest as data. */
export const ICON_EXAMPLE_SLOT = "xtyle.icon-examples";

const contributedExamples = new Map<string, IconExample>();

/** Add marks to the library, last-wins on the name, so a contribution can also replace a built-in one. */
export function registerIconExamples(examples: readonly IconExample[]): void {
	for (const example of examples) if (typeof example?.name === "string" && example.name) contributedExamples.set(example.name, example);
}

/** Drop every contributed mark, leaving the built-in library. */
export function resetIconExamples(): void {
	contributedExamples.clear();
}

/** The library as it stands: the built-in marks, each replaced by a contribution of the same name, then the new ones. */
export function iconExamples(): IconExample[] {
	const builtIn = ICON_EXAMPLES.map((example) => contributedExamples.get(example.name) ?? example);
	const known = new Set(ICON_EXAMPLES.map((example) => example.name));
	return [...builtIn, ...[...contributedExamples.values()].filter((example) => !known.has(example.name))];
}

/** Register every mark a mod manifest's `xtyle.icon-examples` fills declare, answering how many. */
export function registerIconExampleFills(modManifest: unknown): number {
	const declared = (modManifest as { fills?: Record<string, unknown> } | null | undefined)?.fills?.[ICON_EXAMPLE_SLOT];
	if (!declared) return 0;
	let added = 0;
	for (const fill of Array.isArray(declared) ? declared : [declared]) {
		const examples = (fill as { examples?: unknown } | null)?.examples;
		if (!Array.isArray(examples)) continue;
		registerIconExamples(examples as IconExample[]);
		added += examples.length;
	}
	return added;
}
