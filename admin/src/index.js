import { WorkerEntrypoint } from "cloudflare:workers";
import { CartaInvalida, ID_FOTO, tipoDeImagen, validarCarta } from "../../compartido/carta.js";
import { quienEs } from "./acceso.js";
export { Base } from "./base.js";

const base = (env) => env.BASE.get(env.BASE.idFromName("azulyoro"));
const FOTO_MAX = 700_000, CARTA_MAX = 1_000_000;
const SEGURIDAD = {
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
};
const json = (datos, estado = 200) => Response.json(datos, { status: estado });
const fallo = (error, estado) => json({ error }, estado);
const resultado = (r) => (r.error ? fallo(r.error, r.estado) : json(r));

// Lee el cuerpo sin pasarse nunca del máximo, diga lo que diga Content-Length.
async function cuerpo(request, max) {
  const partes = []; let largo = 0;
  for await (const p of request.body ?? []) {
    largo += p.byteLength;
    if (largo > max) return null;
    partes.push(p);
  }
  const todo = new Uint8Array(largo); let i = 0;
  for (const p of partes) { todo.set(p, i); i += p.byteLength; }
  return todo;
}

async function atender(request, env) {
  const quien = await quienEs(request, env);
  if (quien.estado === 503) return new Response("El panel todavía no está configurado.", { status: 503 });
  if (!quien.correo) return new Response("No tenés permiso para entrar.", { status: 403 });

  const url = new URL(request.url), ruta = `${request.method} ${url.pathname}`;
  if (!["GET", "HEAD"].includes(request.method) && request.headers.get("Origin") !== url.origin) return fallo("Pedido no permitido.", 403);

  if (ruta === "GET /api/carta") return json({ ...(await base(env).leer()), correo: quien.correo });
  if (ruta === "GET /api/historial") return json(await base(env).historial());
  if (ruta === "POST /api/fotos") {
    const datos = await cuerpo(request, FOTO_MAX);
    if (!datos) return fallo("La foto es muy pesada.", 413);
    const tipo = tipoDeImagen(datos);
    return tipo ? resultado(await base(env).subirFoto(tipo, datos)) : fallo("El archivo no es una foto válida.", 400);
  }
  if (ruta === "PUT /api/carta" || ruta === "POST /api/restaurar") {
    const datos = await cuerpo(request, CARTA_MAX);
    if (!datos) return fallo("La carta es demasiado grande.", 413);
    let d;
    try { d = JSON.parse(new TextDecoder().decode(datos)); } catch { return fallo("Pedido no válido.", 400); }
    if (!Number.isInteger(d?.version)) return fallo("Pedido no válido.", 400);
    if (request.method === "PUT") return resultado(await base(env).guardar(d.version, validarCarta(d.carta), quien.correo));
    return Number.isInteger(d.id) ? resultado(await base(env).restaurar(d.id, d.version, quien.correo)) : fallo("Pedido no válido.", 400);
  }
  if (ruta.startsWith("GET /foto/")) {
    const id = url.pathname.slice(6), f = ID_FOTO.test(id) && (await base(env).foto(id));
    return f ? new Response(f.datos, { headers: { "Content-Type": f.tipo, "Cache-Control": "private, max-age=86400" } }) : fallo("No existe.", 404);
  }
  if (url.pathname.startsWith("/api/")) return fallo("No existe.", 404);
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request, env) {
    let r;
    try { r = await atender(request, env); } catch (e) {
      if (e instanceof CartaInvalida) r = fallo(e.message, 400);
      else { console.error(e); r = fallo("Algo falló. Probá de nuevo en un momento.", 500); }
    }
    r = new Response(r.body, r);
    for (const [k, v] of Object.entries(SEGURIDAD)) r.headers.set(k, v);
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith("/foto/")) r.headers.set("Cache-Control", pathname.startsWith("/api/") ? "no-store" : "private, no-cache");
    return r;
  },
};

// Lo único que puede usar el sitio público: leer. No tiene forma de modificar nada.
export class Publico extends WorkerEntrypoint {
  async carta() { return (await base(this.env).leer()).carta; }
  async foto(id) { return ID_FOTO.test(id) ? base(this.env).foto(id) : null; }
}
