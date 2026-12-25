// Sitio público: los archivos los sirve Cloudflare; acá solo se lee la carta y sus fotos.
const cabeceras = { "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'", "Strict-Transport-Security": "max-age=31536000" };

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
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
