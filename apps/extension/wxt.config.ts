import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";
import { flumiiOrigin } from "./flumii-origin";

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  // Chrome and Edge take the same build, so no browser is opened: see README.
  webExt: { disabled: true },
  // Away from 3000, where Flumii itself runs.
  dev: { server: { port: 3100 } },
  manifest: ({ mode }) => ({
    name: "Flumii",
    description: "Tra và lưu từ tiếng Anh vào Sổ tay từ vựng Flumii từ trang web bất kỳ.",
    // Only Flumii: this is what sends the sign-in cookie along (ADR 0017).
    host_permissions: [`${flumiiOrigin(mode)}/*`],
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
