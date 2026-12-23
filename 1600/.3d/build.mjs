// Bundles everything (three.js, textures, font, styles) into the one file ../3d/index.html, the page /1600/3d/.
import { build } from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";
const r = await build({ entryPoints: ["src/main.js"], bundle: true, minify: true, format: "iife", target: ["safari16", "chrome110"], loader: { ".webp": "dataurl" }, legalComments: "none", write: false });
const js = r.outputFiles[0].text.replaceAll("</script", "<\\/script"), css = await readFile("src/style.css", "utf8");
const lic = "/* Contains three.js, MIT licence, Copyright 2010-2026 three.js authors, https://threejs.org */\n";
const html = (await readFile("src/index.html", "utf8")).replace("/*STYLE*/", () => css).replace("/*SCRIPT*/", () => lic + js);
await mkdir("../3d", { recursive: true }); await writeFile("../3d/index.html", html);
console.log(`3d/index.html ${(html.length / 1e6).toFixed(2)} MB`);
