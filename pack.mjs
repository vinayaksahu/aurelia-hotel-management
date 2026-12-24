import { build } from "esbuild";
import { readFileSync, readdirSync, mkdirSync, copyFileSync } from "node:fs";
const assets = {};
for (let file of [
  "index.html",
  "sw.js",
  ...readdirSync("dist/client/assets").map((f) => "assets/" + f),
]) {
  let mime = {
    js: "text/javascript",
    css: "text/css",
    woff: "font/woff",
    woff2: "font/woff2",
    html: "text/html",
  }[file.split(".").pop()];
  if (mime)
    assets["/" + file] = [
      mime,
      readFileSync("dist/client/" + file).toString("base64"),
    ];
}
mkdirSync("dist/.openai", { recursive: true });
copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
await build({
  entryPoints: ["worker.mjs"],
  bundle: true,
  format: "esm",
  platform: "browser",
  outfile: "dist/server/index.js",
  plugins: [
    {
      name: "assets",
      setup(b) {
        b.onResolve({ filter: /assets\.json$/ }, () => ({
          path: "assets",
          namespace: "embedded",
        }));
        b.onLoad({ filter: /.*/, namespace: "embedded" }, () => ({
          contents: JSON.stringify(assets),
          loader: "json",
        }));
      },
    },
  ],
});
