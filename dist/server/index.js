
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
