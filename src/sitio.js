// Sitio público: los archivos los sirve Cloudflare; acá se lee la carta y se avisa al panel de cada pedido armado.
const cabeceras = { "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'", "Strict-Transport-Security": "max-age=31536000" };

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url);
    if (request.method === "POST" && pathname === "/api/pedido") {
      try {
        if (request.headers.get("Origin") !== origin || Number(request.headers.get("Content-Length") ?? Infinity) > 10_000) return new Response(null, { status: 400, headers: cabeceras });
        const r = await env.CARTA.pedido(await request.json(), request.headers.get("CF-Connecting-IP") ?? "");
        return new Response(null, { status: r.error ? r.estado : 204, headers: cabeceras });
      } catch (e) {
        if (!(e instanceof SyntaxError)) console.error(e);
        return new Response(null, { status: e instanceof SyntaxError ? 400 : 503, headers: cabeceras });
      }
    }
    if (request.method !== "GET") return new Response(null, { status: 405, headers: { ...cabeceras, Allow: "GET" } });
    try {
      if (pathname === "/api/carta") return Response.json(await env.CARTA.carta(), { headers: { ...cabeceras, "Cache-Control": "public, max-age=15" } });
      if (pathname.startsWith("/foto/")) {
        const f = await env.CARTA.foto(pathname.slice(6));
        if (f) return new Response(f.datos, { headers: { ...cabeceras, "Content-Type": f.tipo, "Cache-Control": "public, max-age=31536000, immutable" } });
      }
      return new Response("No existe.", { status: 404, headers: cabeceras });
    } catch (e) {
      console.error(e);
      return new Response("No disponible.", { status: 503, headers: { ...cabeceras, "Cache-Control": "no-store" } });
    }
  },
};
