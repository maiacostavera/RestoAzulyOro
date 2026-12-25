// Ingreso con llave de acceso (passkey): el celular pide su PIN o huella y firma un reto.
// Acá nunca llega el PIN, solo la firma. Registrarse exige un código de un solo uso.
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";

const COOKIE = "__Host-sesion", DIAS = 30;
export const CODIGO_MIN = 16;
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
export const azar = (n = 32) => b64(crypto.getRandomValues(new Uint8Array(n)));
export const huella = async (t) => b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))));
const galleta = (valor, segundos) => `${COOKIE}=${valor}; Path=/; Max-Age=${segundos}; HttpOnly; Secure; SameSite=Strict`;
const mal = (error, estado = 400) => ({ error, estado });

const leerCookie = (request) => (request.headers.get("Cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
export async function sesion(request, base) {
  const c = leerCookie(request);
  return c && c.length < 100 ? base.sesion(await huella(c)) : null;
}
export async function salir(request, base) {
  const c = leerCookie(request);
  if (c) await base.cerrarSesion(await huella(c));
  return { ok: true, cookie: galleta("", 0) };
}
async function abrir(crear) {
  const secreto = azar(), r = await crear(await huella(secreto), Date.now() + DIAS * 86_400_000);
  return r?.error ? r : { ok: true, cookie: galleta(secreto, DIAS * 86_400) };
}
function retoDe(respuesta) {
  try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(respuesta.response.clientDataJSON.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)))).challenge; } catch { return null; }
}
// Primer ingreso: huella de un código al azar de un solo uso y con vencimiento. El código no está acá.
const ARRANQUE = { huella: "zMt3tGz4phGAVP5k1GV1qBsefWzja3r_WP2wqVJAE4Y", vence: Date.parse("2026-12-27T23:17Z") };
// El código inicial se carga como secreto en Cloudflare. Cada valor sirve una sola vez.
async function inicial(env, usado) {
  if (usado === ARRANQUE.huella && Date.now() < ARRANQUE.vence) return usado;
  const c = env.CODIGO_INICIAL?.trim() ?? "";
  return c.length >= CODIGO_MIN ? huella(c) : null;
}

export async function rutaDeIngreso(ruta, d, url, env, base) {
  const rp = { rpID: url.hostname }, esperado = { expectedOrigin: url.origin, expectedRPID: url.hostname, requireUserVerification: true };

  if (ruta === "/acceso/opciones-entrar") {
    const o = await generateAuthenticationOptions({ ...rp, userVerification: "required" });
    await base.guardarReto(o.challenge, "entrar", null);
    return o;
  }
  if (ruta === "/acceso/entrar") {
    const reto = retoDe(d), id = d?.id;
    if (typeof reto !== "string" || typeof id !== "string" || !(await base.tomarReto(reto, "entrar"))) return mal("El pedido venció. Probá de nuevo.");
    const llave = await base.llave(id);
    if (!llave) return mal("Este dispositivo no tiene acceso al panel.", 403);
    const v = await verifyAuthenticationResponse({ response: d, expectedChallenge: reto, ...esperado, credential: { id, publicKey: new Uint8Array(llave.publica), counter: llave.contador } }).catch(() => null);
    if (!v?.verified) return mal("No se pudo comprobar tu ingreso.", 403);
    return abrir((h, vence) => base.abrirSesion(h, vence, id, v.authenticationInfo.newCounter));
  }
  if (ruta === "/acceso/opciones-registrar") {
    const codigo = typeof d?.codigo === "string" ? d.codigo.trim().slice(0, 200) : "";
    const h = await huella(codigo), r = await base.revisarCodigo(h, await inicial(env, h));
    if (r.motivo === "no coincide" && !(await base.accesos()).length) {
      // Todavía no entró nadie: se explica qué falta, sin mostrar nunca el código.
      const largo = env.CODIGO_INICIAL?.trim().length ?? 0;
      if (!largo) return mal("El código inicial todavía no está cargado en Cloudflare (CODIGO_INICIAL, en restoazulyoro-admin).", 403);
      if (largo < CODIGO_MIN) return mal(`El código inicial cargado en Cloudflare es muy corto: tiene que tener ${CODIGO_MIN} caracteres o más.`, 403);
      return mal("El código no coincide con el que está cargado en Cloudflare. Fijate en mayúsculas, espacios y tildes.", 403);
    }
    if (r.error) return mal(r.error, r.estado);
    const o = await generateRegistrationOptions({
      ...rp, rpName: "Azul & Oro", userName: r.nombre, userDisplayName: r.nombre, attestationType: "none",
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
    });
    await base.guardarReto(o.challenge, "registrar", h);
    return o;
  }
  if (ruta === "/acceso/registrar") {
    const reto = retoDe(d), g = typeof reto === "string" && (await base.tomarReto(reto, "registrar"));
    if (!g) return mal("El pedido venció. Probá de nuevo.");
    const v = await verifyRegistrationResponse({ response: d, expectedChallenge: reto, ...esperado }).catch(() => null);
    if (!v?.verified) return mal("No se pudo registrar el dispositivo.");
    const { id, publicKey, counter } = v.registrationInfo.credential, codigoInicial = await inicial(env, g.codigo);
    return abrir((h, vence) => base.registrar(g.codigo, codigoInicial, { id, publica: publicKey, contador: counter }, h, vence));
  }
  return mal("No existe.", 404);
}
