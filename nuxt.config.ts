// https://nuxt.com/docs/api/configuration/nuxt-config
import { fileURLToPath } from "node:url";
export default defineNuxtConfig({
	compatibilityDate: "2026-09-01",
	devtools: { enabled: true },
	modules: ["@nuxt/ui", "@vite-pwa/nuxt"],

	// Icons load from this app's own endpoint (/api/_nuxt_icon, the installed collections), never
	// from api.iconify.design (privacy, and the Content-Security-Policy allows no third-party
	// requests).
	icon: {
		fallbackToApi: false,
		// Every page renders client-side, so no icon comes with the HTML: bundle the ones the code
		// names. The default scan skips .ts files (navigation lists, composables); names built at
		// runtime still load from the endpoint.
		clientBundle: { scan: { globInclude: ["app/**/*.{vue,ts}"] } },
	},

	colorMode: {
		preference: "dark",
		fallback: "dark",
		classSuffix: "",
	},

	ssr: true,

	css: ["~/assets/css/main.css"],

	$production: {
		nitro: {
			// Nitro's Bun entry plus request size limits (uploads: IVENTWORKS_MAX_UPLOAD_SIZE_MB)
			// and the realtime WebSocket. Production only: `nuxt dev` needs Nitro's own dev entry
			// (with this one, the dev worker started a second server and never answered).
			entry: fileURLToPath(new URL("./server/runtime/bun.ts", import.meta.url)),
		},
	},

	nitro: {
		// Write .gz/.br next to each compressible public file (≥ 1 KB) at build time; Nitro serves
		// those instead of the original.
		compressPublicAssets: true,

		// The realtime channel (`server/routes/ws/realtime.ts`): chat updates, typing, presence.
		experimental: {
			websocket: true,
		},

		rollupConfig: {
			external: ["bun:sqlite"],

			output: {
				banner: (() => {
					// The first one set wins (CMP_* is the name before the rename to Iventworks).
					const mappings = {
						IVENTWORKS_APP_URL: "APP_URL",
						CMP_APP_URL: "APP_URL",
					};

					const bannerCode = `
						(function () {
							const mappings = ${JSON.stringify(mappings)};
							const env = globalThis.process?.env ?? {};
							for (const [envName, runtimeName] of Object.entries(mappings)) {
								if (!env['NUXT_PUBLIC_' + runtimeName] && env[envName]) {
									env['NUXT_PUBLIC_' + runtimeName] = env[envName];
								}
							}
						})();
					`;

					return bannerCode.replace(/^\s+|\s+$/g, "").replace(/\n\s*/g, " ");
				})(),
			},
		},

		esbuild: {
			options: {
				target: "esnext",
			},
		},
	},

	runtimeConfig: {
		public: {
			//@ts-ignore
			appUrl: process.env.IVENTWORKS_APP_URL || process.env.CMP_APP_URL || "http://localhost:31316",
		},
	},

	// The whole portal is behind login and renders client-side.
	routeRules: {
		"/**": { ssr: false },
		// "/s/**": { ssr: true },
	},

	app: {
		head: {
			htmlAttrs: { lang: "de" },
			title: "Iventworks",
			meta: [{ name: "theme-color", content: "#020617" }],
			// Per host: every org has its own name, icons and installable app (served by the API
			// from the org of the request's host, see routes/instance). The instance plugin swaps the
			// favicon for the org's icon once it knows it.
			link: [
				{ rel: "manifest", href: "/api/v1/instance/manifest.webmanifest" },
				{ rel: "icon", href: "/api/v1/instance/favicon" },
				// iOS home-screen icon (Safari ignores the manifest icons).
				{ rel: "apple-touch-icon", href: "/api/v1/instance/apple-touch-icon" },
			],
		},
	},

	pwa: {
		registerType: "autoUpdate",
		injectRegister: false,
		// The manifest depends on the host's org: `/api/v1/instance/manifest.webmanifest`.
		manifest: false,
		// The API lives under /api on the same origin: never let the service worker answer those
		// requests from its navigation fallback.
		workbox: {
			navigateFallbackDenylist: [/^\/api\//],
			// Web Push: shows pushes and opens the right page on a click (public/sw-push.js).
			importScripts: ["/sw-push.js"],
		},
	},

	telemetry: false,
});
