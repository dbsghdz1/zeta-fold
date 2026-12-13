import { build } from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });

await build({
  entryPoints: {
    fold: "src/fold/index.ts",
    page: "src/page/index.ts",
    background: "src/background/index.ts",
    popup: "src/popup/index.ts",
  },
  outdir: "dist",
  bundle: true,
  format: "iife",
  target: "chrome120",
});

await cp("manifest.json", "dist/manifest.json");
await cp("src/fold/fold.css", "dist/fold.css");
await cp("src/popup/popup.html", "dist/popup.html");
await cp("icons", "dist/icons", {
  recursive: true,
  filter: (source) => !source.endsWith(".svg"),
});
