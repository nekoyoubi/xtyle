import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import { defineConfig } from "astro/config";
import { llmsTxt } from "./integrations/llms-txt.mjs";

export default defineConfig({
	site: "https://xtyle.dev",
	trailingSlash: "ignore",
	server: { port: 4381, host: false },
	devToolbar: { enabled: false },
	integrations: [svelte(), sitemap(), llmsTxt()],
	vite: {
		server: { strictPort: true },
		assetsInclude: ["**/*.wasm"],
		optimizeDeps: {
			// INFO: pre-bundle only leaf deps; adding @xtyle/core to include risks a dual-instance split of its custom-element registry
			include: [
				"culori",
				"prismjs",
				"prism-svelte",
				"astro/virtual-modules/transitions-router.js",
				"astro/virtual-modules/transitions-types.js",
				"astro/virtual-modules/transitions-events.js",
				"astro/virtual-modules/transitions-swap-functions.js",
			],
		},
		ssr: {
			external: ["@xtyle/core"],
		},
	},
});
