export const $ = (id) => document.getElementById(id);
export const pesos = (n) => (n ? "$" + n.toLocaleString("es-AR") : "Consultar");
export const hoy = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export function crear(tag, clase, texto) {
  const el = document.createElement(tag);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}
export function boton(texto, accion, clase, etiqueta) {
  const b = crear("button", clase, texto);
  b.type = "button";
  if (etiqueta) b.setAttribute("aria-label", etiqueta);
  b.addEventListener("click", accion);
  return b;
}

let reloj;
export function avisar(texto, mal) {
  clearTimeout(reloj);
  $("aviso").textContent = texto;
  $("aviso").classList.toggle("mal", Boolean(mal));
  $("aviso").hidden = false;
  reloj = setTimeout(() => { $("aviso").hidden = true; }, mal ? 9000 : 4000);
}
// Si esta pantalla quedó de una versión anterior, se vuelve a cargar sola. El borrador está guardado y se recupera.
function actualizarSiEsVieja(version) {
  if (!version || version === document.documentElement.dataset.version || document.querySelector("dialog[open]")) return false;
  if (Date.now() - Number(sessionStorage.getItem("actualizada") ?? 0) < 60_000) return false; // nunca en bucle
  sessionStorage.setItem("actualizada", Date.now());
  location.replace(`/?v=${encodeURIComponent(version)}`);
  return true;
}
export async function pedir(ruta, opciones = {}) {
  let r;
  try { r = await fetch(ruta, { ...opciones, redirect: "manual" }); } catch { throw new Error("No hay conexión. Tus cambios siguen acá, probá de nuevo."); }
  if (r.status === 401) throw new Error("Se venció tu ingreso. Recargá la página para entrar otra vez: tus cambios quedan guardados en este dispositivo.");
  if (!opciones.method && actualizarSiEsVieja(r.headers.get("X-Version"))) return new Promise(() => {}); // la página ya se está yendo
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "Algo falló. Probá de nuevo en un momento.");
  return d;
}
export const enviar = (ruta, metodo, datos) => pedir(ruta, { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });

if (location.search.startsWith("?v=")) history.replaceState(null, "", "/");
