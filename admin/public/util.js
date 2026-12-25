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
export async function pedir(ruta, opciones = {}) {
  let r;
  try { r = await fetch(ruta, { ...opciones, redirect: "manual" }); } catch { throw new Error("No hay conexión. Tus cambios siguen acá, probá de nuevo."); }
  if (r.status === 401) throw new Error("Se venció tu ingreso. Recargá la página para entrar otra vez: tus cambios quedan guardados en este dispositivo.");
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "Algo falló. Probá de nuevo en un momento.");
  return d;
}
export const enviar = (ruta, metodo, datos) => pedir(ruta, { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });

