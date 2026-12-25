import { WorkerEntrypoint } from "cloudflare:workers";
import { CartaInvalida, ID_FOTO, limpiarNombre, tipoDeImagen, validarCarta } from "../../compartido/carta.js";
import { diaDe, periodo, validarCarga, validarPedido } from "../../compartido/ventas.js";
import { azar, huella, rutaDeIngreso, salir, sesion } from "./ingreso.js";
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
function resultado({ cookie, ...r }) {
  const res = r.error ? fallo(r.error, r.estado) : json(r);
  if (cookie) res.headers.set("Set-Cookie", cookie);
  return res;
}
// Lo único visible sin haber ingresado: la pantalla de ingreso.
const ABIERTO = new Set(["/entrar", "/entrar.js", "/panel.css", "/fonts/archivo.woff2", "/img/icono.png"]);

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

async function leerJson(request, max) {
  const datos = await cuerpo(request, max);
  if (!datos) return null;
  try { return JSON.parse(new TextDecoder().decode(datos)); } catch { return null; }
}

// Siempre se manda el archivo entero: el iPhone puede reabrir una pestaña con la pantalla vieja si la tiene guardada.
async function archivo(request, env) {
  const pedido = new Request(request);
  pedido.headers.delete("If-None-Match"); pedido.headers.delete("If-Modified-Since");
  const r = await env.ASSETS.fetch(pedido);
  if (!r.headers.get("Content-Type")?.startsWith("text/html")) return r;
  return new HTMLRewriter().on("html", { element(e) { e.setAttribute("data-version", env.VERSION.id); } }).transform(r);
}

async function atender(request, env) {
  const url = new URL(request.url), ruta = `${request.method} ${url.pathname}`;
  if (!["GET", "HEAD"].includes(request.method) && request.headers.get("Origin") !== url.origin) return fallo("Pedido no permitido.", 403);

  if (request.method === "GET" && ABIERTO.has(url.pathname)) return archivo(request, env);
  if (ruta.startsWith("POST /acceso/")) return resultado(await rutaDeIngreso(url.pathname, await leerJson(request, 20_000), url, env, base(env)));

  // De acá en adelante, solo con una sesión válida.
  const quien = await sesion(request, base(env));
  if (!quien) return request.method === "GET" && url.pathname === "/" ? new Response(null, { status: 302, headers: { Location: "/entrar" } }) : fallo("Tenés que ingresar.", 401);

  if (ruta === "POST /api/salir") return resultado(await salir(request, base(env)));
  if (ruta === "GET /api/accesos") return json((await base(env).accesos()).map((a) => ({ ...a, propio: a.id === quien.id })));
  if (ruta === "POST /api/invitar") {
    const nombre = limpiarNombre((await leerJson(request, 2000))?.nombre), codigo = azar(18);
    const r = await base(env).invitar(await huella(codigo), nombre);
    return resultado(r.error ? r : { codigo });
  }
  if (ruta === "POST /api/quitar-acceso") {
    const id = (await leerJson(request, 2000))?.id;
    return typeof id === "string" ? resultado(await base(env).quitarAcceso(id, quien.id)) : fallo("Pedido no válido.", 400);
  }
  if (ruta === "GET /api/carta") return json({ ...(await base(env).leer()), nombre: quien.nombre });
  if (ruta === "GET /api/pedidos") return json(await base(env).pedidos());
  if (ruta === "GET /api/metricas" && url.searchParams.has("todo")) return json(await base(env).historico());
  if (ruta === "GET /api/metricas") return json(await base(env).metricas(periodo(url.searchParams.get("desde"), url.searchParams.get("hasta"))));
  if (ruta === "POST /api/ventas") return resultado(await base(env).cargarVenta(validarCarga(await leerJson(request, 2000), diaDe(Date.now())), quien.nombre));
  if (ruta === "POST /api/pedidos/estado" || ruta === "POST /api/ventas/borrar") {
    const d = await leerJson(request, 2000);
    if (!Number.isInteger(d?.id)) return fallo("Pedido no válido.", 400);
    if (ruta === "POST /api/ventas/borrar") return resultado(await base(env).borrarCarga(d.id));
    return ["pendiente", "confirmado", "cancelado"].includes(d.estado) ? resultado(await base(env).marcarPedido(d.id, d.estado, quien.nombre)) : fallo("Pedido no válido.", 400);
  }
  if (ruta === "GET /api/historial") return json(await base(env).historial());
  if (ruta === "POST /api/fotos") {
    const datos = await cuerpo(request, FOTO_MAX);
    if (!datos) return fallo("La foto es muy pesada.", 413);
    const tipo = tipoDeImagen(datos);
    return tipo ? resultado(await base(env).subirFoto(tipo, datos)) : fallo("El archivo no es una foto válida.", 400);
  }
  if (ruta === "PUT /api/carta" || ruta === "POST /api/restaurar") {
    const d = await leerJson(request, CARTA_MAX);
    if (!Number.isInteger(d?.version)) return fallo("Pedido no válido.", 400);
    if (request.method === "PUT") return resultado(await base(env).guardar(d.version, validarCarta(d.carta), quien.nombre));
    return Number.isInteger(d.id) ? resultado(await base(env).restaurar(d.id, d.version, quien.nombre)) : fallo("Pedido no válido.", 400);
  }
  if (ruta.startsWith("GET /foto/")) {
    const id = url.pathname.slice(6), f = ID_FOTO.test(id) && (await base(env).foto(id));
    return f ? new Response(f.datos, { headers: { "Content-Type": f.tipo, "Cache-Control": "private, max-age=86400" } }) : fallo("No existe.", 404);
  }
  if (url.pathname.startsWith("/api/")) return fallo("No existe.", 404);
  return archivo(request, env);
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
    if (/^\/(fonts|img)\//.test(pathname)) r.headers.set("Cache-Control", "private, max-age=86400");
    else if (!pathname.startsWith("/foto/")) { r.headers.set("Cache-Control", "no-store"); r.headers.delete("ETag"); }
    r.headers.set("X-Version", env.VERSION.id);
    return r;
  },
};

// Lo único que puede usar el sitio público: leer la carta y avisar que se armó un pedido.
// No puede ver ventas ni modificar nada de lo que ya está.
export class Publico extends WorkerEntrypoint {
  async carta() { return (await base(this.env).leer()).carta; }
  async pedido(datos, visitante) {
    const b = base(this.env);
    try { return await b.recibirPedido(validarPedido(datos, (await b.leer()).carta), String(visitante).slice(0, 60)); } catch (e) {
      if (e instanceof CartaInvalida) return { error: e.message, estado: 400 };
      throw e;
    }
  }
  async foto(id) { return ID_FOTO.test(id) ? base(this.env).foto(id) : null; }
}
