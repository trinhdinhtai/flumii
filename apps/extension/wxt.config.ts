import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { defineConfig } from "wxt";
import { sharedBuildFolder } from "./build-folder";
import { flumiiOrigin } from "./flumii-origin";

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  // Chrome and Edge take the same build, so no browser is opened: see README.
  webExt: { disabled: true },
  // Away from 3000, where Flumii itself runs.
  dev: { server: { port: 3100 } },
  // Named flumii-<version>-chrome.zip, for the stores of both browsers.
  zip: { name: "flumii" },
  hooks: {
    "config:resolved": ({ config }) => {
      // A build for another address, to try something out, must not take the place of the one in use.
      if (config.command !== "build" || process.env.FLUMII_ORIGIN) return;
      const folder = sharedBuildFolder();
      if (!folder) return;
      config.outDir = path.join(folder, path.basename(config.outDir));
      config.outBaseDir = folder;
    },
  },
  manifest: ({ mode }) => ({
    name: "Flumii",
    description: "Tra và lưu từ tiếng Anh vào Sổ tay từ vựng Flumii từ trang web bất kỳ.",
    // Only Flumii: this is what sends the sign-in cookie along (ADR 0017).
    host_permissions: [`${flumiiOrigin(mode)}/*`],
    // For what the Learner chose in the toolbar popup, and to look up from the
    // menu of the right mouse button.
    permissions: ["storage", "contextMenus"],
    // The card, in a frame that the page cannot read. Its address changes with
    // each browser session, so a page cannot find out who has the Extension by asking for it.
    web_accessible_resources: [
      { resources: ["card.html"], matches: ["*://*/*"], use_dynamic_url: true },
    ],
  }),
  vite: ({ mode }) => ({
    plugins: [tailwindcss()],
    define: { __FLUMII_ORIGIN__: JSON.stringify(flumiiOrigin(mode)) },
  }),
});
