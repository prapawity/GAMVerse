import { buildPrecachePlan, filterPrecacheManifest } from "./src/ui/pwa/precachePlan";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

let precacheFiles: ReadonlySet<string> | null = null;

export default defineConfig({
  plugins: [
    react(),
    {
      name: "gamverse-on-demand-precache",
      enforce: "post",
      generateBundle(_options, bundle) { precacheFiles = buildPrecachePlan(bundle); },
    },
    VitePWA({
      registerType: "prompt",
      includeAssets: ["favicon.svg", "app-icon-180.png", "app-icon-192.png", "app-icon-512.png"],
      manifest: {
        id: "/",
        name: "GAMVerse",
        short_name: "GAMVerse",
        description: "Meet and work together in your shared virtual office.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#120b1d",
        theme_color: "#120b1d",
        icons: [
          { src: "/favicon.svg?v=gam-cube-2", sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: "/app-icon-192.png?v=gam-cube-2", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/app-icon-512.png?v=gam-cube-2", sizes: "512x512", type: "image/png", purpose: "any" },
        ],
      },
      workbox: {
        globPatterns: ["index.html", "assets/*.{js,css}"],
        manifestTransforms: [async manifest => {
          if (!precacheFiles) throw new Error("The app chunk graph was not collected before precaching.");
          return { manifest: filterPrecacheManifest(manifest, precacheFiles), warnings: [] };
        }],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/(?:auth|offices|office-invites|maintainer|health|matchmake|media)(?:\/|$)/],
        cleanupOutdatedCaches: true,
        clientsClaim: false,
        skipWaiting: false,
      },
    }),
  ],
  resolve: { dedupe: ["three"] },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/office-socket": { target: "http://localhost:2567", ws: true },
      "/media/office-protocol": { target: "http://localhost:2567" },
    },
    allowedHosts: [process.env.DEV_HOST ?? "localhost", "localhost"],
    watch: {
      // Docker Desktop on Windows does not always forward bind-mount file
      // notifications to Vite. Poll source files without scanning imported
      // 3D asset packs every 250ms; those large directories are static during
      // a dev session and make the server unresponsive when polled recursively.
      usePolling: true,
      interval: 1500,
      ignored: ["**/packages/client/assets/**"],
    },
  },
});
