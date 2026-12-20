import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vite";

const cyPkg = JSON.parse(
  readFileSync(fileURLToPath(new URL("./node_modules/cytoscape/package.json", import.meta.url)), "utf8")
);

export default defineConfig({
  define: {
    __CYTOSCAPE_VERSION__: JSON.stringify(cyPkg.version),
    "process.env.NODE_ENV": JSON.stringify("production"),
    "process.env": "{}"
  },
  build: {
    target: "es2020",
    minify: "esbuild",
    outDir: "dist",
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
    lib: {
      entry: "src/entry.js",
      formats: ["es"],
      fileName: () => "cytoscape-graph.js"
    }
  }
});
