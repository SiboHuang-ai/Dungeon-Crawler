import { cp, mkdir, rm, writeFile } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist/server", { recursive: true });
await mkdir("dist/client", { recursive: true });
for (const file of ["index.html", "styles.css", "game.js"]) await cp(file, `dist/client/${file}`);
await mkdir("dist/.openai", { recursive: true });
await cp(".openai/hosting.json", "dist/.openai/hosting.json");
await writeFile("dist/server/index.js", `
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    return envAssets(request, path);
  }
};
async function envAssets(request, path) {
  if (globalThis.__STATIC_CONTENT) return fetch(new Request(new URL(path, request.url), request));
  return new Response("Static asset unavailable", { status: 404 });
}
`);
