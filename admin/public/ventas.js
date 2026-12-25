import { $, avisar, boton, crear, enviar, hoy, pedir, pesos } from "./util.js";

// El color acompaña siempre al mismo canal, aunque alguno no tenga ventas.
const CANALES = [["whatsapp", "WhatsApp y página", "#c98a00"], ["pedidosya", "PedidosYa", "#e0508c"], ["mostrador", "En el local", "#3f8ff0"]];
const plata = (n) => "$" + Math.round(n).toLocaleString("es-AR");
const corta = (n) => (n >= 1e6 ? `$${(n / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 1 })} M` : n >= 1000 ? `$${(n / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 })} mil` : `$${n}`);
const sumar = (dia, n) => new Date(Date.parse(dia) + n * 86_400_000).toISOString().slice(0, 10);
const fecha = (dia, o = { day: "numeric", month: "short" }) => new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...o }).format(Date.parse(dia));
const plural = (n, uno, varios) => `${n.toLocaleString("es-AR")} ${n === 1 ? uno : varios}`;

// ---- Pedidos ----
function globo(n) { $("globo").textContent = n > 99 ? "99+" : n; $("globo").hidden = !n; }
export async function contarPedidos() { try { globo((await pedir("/api/pedidos")).pendientes.length); } catch { /* se ve al abrir la pestaña */ } }
function fichaPedido(p) {
  const li = crear("li"), cabeza = crear("div", "titulo-pedido"), pie = crear("div", "fila");
  const cuando = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(p.creada);
  cabeza.append(crear("strong", "", p.codigo), crear("span", "ayuda", cuando), crear("span", "precio", pesos(p.total)));
  const marcar = (estado, texto) => async () => {
    try { await enviar("/api/pedidos/estado", "POST", { id: p.id, estado }); avisar(texto); await abrirPedidos(); } catch (e) { avisar(e.message, true); }
  };
  if (p.estado === "pendiente") pie.append(boton("No se vendió", marcar("cancelado", "Marcado como no vendido."), "", `No se vendió ${p.codigo}`), boton("Vendido", marcar("confirmado", "Sumado a tus ventas."), "oro", `Vendido ${p.codigo}`));
  else pie.append(crear("span", "", p.estado === "confirmado" ? "Vendido" : "No se vendió"), boton("Deshacer", marcar("pendiente", "Volvió a pendientes."), "", `Deshacer ${p.codigo}`));
  li.append(cabeza, crear("p", "", p.items.map((i) => `${i.cantidad} x ${i.nombre}`).join(", ")), pie);
  return li;
}
export async function abrirPedidos() {
  try {
    const { pendientes, resueltos } = await pedir("/api/pedidos");
    globo(pendientes.length);
    $("pendientes").replaceChildren(...(pendientes.length ? pendientes.map(fichaPedido) : [crear("li", "vacio", "No hay pedidos por revisar.")]));
    $("resueltos").replaceChildren(...resueltos.map(fichaPedido));
    $("caja-resueltos").hidden = !resueltos.length;
  } catch (e) { avisar(e.message, true); }
}
setInterval(() => { if (!document.hidden && !$("v-pedidos").hidden) abrirPedidos(); }, 60_000);

// ---- Ventas ----
function rango(nombre) {
  const h = hoy();
  const desde = { hoy: h, semana: sumar(h, -((new Date(h).getUTCDay() + 6) % 7)), mes: `${h.slice(0, 8)}01`, treinta: sumar(h, -29) }[nombre];
  $("desde").value = desde; $("hasta").value = h;
}
const historico = () => document.querySelector("[data-rango=todo]").hasAttribute("aria-current");
function elegir(nombre) {
  document.querySelectorAll("[data-rango]").forEach((b) => { if (b.dataset.rango === nombre) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
}
document.querySelectorAll("[data-rango]").forEach((b) => b.addEventListener("click", () => { elegir(b.dataset.rango); if (!historico()) rango(b.dataset.rango); abrirVentas(); }));
for (const id of ["desde", "hasta"]) $(id).addEventListener("change", () => { elegir(null); if ($("desde").value && $("hasta").value) abrirVentas(); });

const totales = (filas) => filas.reduce((s, f) => ({ total: s.total + f.total, pedidos: s.pedidos + f.pedidos }), { total: 0, pedidos: 0 });
function dato(titulo, valor, antes, ahora, conocido) {
  const caja = crear("div", "tarjeta dato");
  caja.append(crear("span", "ayuda", titulo), crear("strong", "", valor));
  if (conocido) {
    const cambio = Math.round((ahora / antes - 1) * 100);
    caja.append(crear("span", "cambio", cambio === 0 ? "Igual que antes" : `${cambio > 0 ? "▲ Subió" : "▼ Bajó"} ${Math.abs(cambio).toLocaleString("es-AR")}%`));
  }
  return caja;
}

// Hasta 31 días se ve por día, hasta 4 meses por semana y después por mes.
function agrupar(m) {
  const dias = (Date.parse(m.hasta) - Date.parse(m.desde)) / 86_400_000 + 1, modo = dias <= 31 ? "día" : dias <= 124 ? "semana" : "mes";
  const grupos = new Map(), anios = m.desde.slice(0, 4) !== m.hasta.slice(0, 4);
  const clave = (d) => (modo === "día" ? d : modo === "mes" ? d.slice(0, 7) : sumar(m.desde, Math.floor((Date.parse(d) - Date.parse(m.desde)) / 604_800_000) * 7));
  for (let d = m.desde; d <= m.hasta; d = sumar(d, 1)) {
    const k = clave(d), g = grupos.get(k) ?? { desde: d, canales: {} };
    g.hasta = d; grupos.set(k, g);
  }
  for (const f of m.actual) { const g = grupos.get(clave(f.dia)).canales; g[f.canal] = (g[f.canal] ?? 0) + f.total; }
  return { modo, barras: [...grupos.values()].map((g) => ({
    ...g, total: Object.values(g.canales).reduce((a, b) => a + b, 0),
    corto: modo === "mes" ? fecha(g.desde, { month: "short", ...(anios && { year: "2-digit" }) }) : dias <= 7 ? fecha(g.desde, { weekday: "short", day: "numeric" }) : fecha(g.desde, { day: "numeric", month: "numeric" }),
    largo: modo === "mes" ? fecha(g.desde, { month: "long", year: "numeric" }) : g.desde === g.hasta ? fecha(g.desde, { weekday: "long", day: "numeric", month: "long" }) : `${fecha(g.desde)} al ${fecha(g.hasta)}`,
  })) };
}
function svg(tag, atributos, texto) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  if (texto !== undefined) e.textContent = texto;
  return e;
}
function techo(n) { const p = 10 ** Math.floor(Math.log10(n)); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((x) => x * p).find((x) => x >= n); }

function grafico(m, ancho) {
  const { modo, barras } = agrupar(m), caja = crear("div", "tarjeta");
  const presentes = CANALES.filter(([c]) => m.actual.some((f) => f.canal === c));
  caja.append(crear("h3", "", `Ventas por ${modo}`));
  if (presentes.length > 1) {
    const ley = crear("div", "leyenda");
    for (const [, n, color] of presentes) { const s = crear("span", "", n), i = crear("i"); i.style.background = color; s.prepend(i); ley.append(s); }
    caja.append(ley);
  }
  const alto = 220, izq = 62, abajo = 26, arriba = 10, util = alto - abajo - arriba, max = techo(Math.max(...barras.map((b) => b.total)));
  const g = svg("svg", { viewBox: `0 0 ${ancho} ${alto}`, width: ancho, height: alto, role: "img", "aria-label": `Ventas por ${modo}. El detalle está en la tabla de abajo.` });
  const y = (v) => arriba + util * (1 - v / max), paso = (ancho - izq) / barras.length, grosor = Math.max(3, Math.min(24, paso * 0.66));
  for (const v of [0, max / 2, max]) g.append(svg("line", { x1: izq, x2: ancho, y1: y(v), y2: y(v), class: "guia" }), svg("text", { x: izq - 8, y: y(v) + 4, "text-anchor": "end" }, corta(v)));
  const cada = Math.ceil((modo === "mes" && barras[0].corto.length > 4 ? 58 : 46) / paso), nota = crear("p", "nota-grafico", "Tocá una barra para ver el detalle.");
  nota.setAttribute("role", "status");
  barras.forEach((b, i) => {
    const x = izq + paso * i + (paso - grosor) / 2, col = svg("g", { class: "columna" });
    let base = y(0);
    const tramos = CANALES.filter(([c]) => b.canales[c]);
    tramos.forEach(([c, , color], k) => {
      const h = Math.max(2, (b.canales[c] / max) * util), ultimo = k === tramos.length - 1, t = base - h + (ultimo ? 0 : 2), r = ultimo ? Math.min(4, grosor / 2, base - t) : 0;
      col.append(svg("path", { fill: color, d: `M${x} ${base}V${t + r}q0 ${-r} ${r} ${-r}h${grosor - 2 * r}q${r} 0 ${r} ${r}V${base}z` }));
      base -= h;
    });
    const zona = svg("rect", { x: izq + paso * i, y: 0, width: paso, height: alto - abajo, fill: "transparent" });
    const mostrar = () => {
      g.querySelectorAll(".elegida").forEach((e) => e.classList.remove("elegida")); col.classList.add("elegida"); g.classList.add("con-elegida");
      nota.textContent = `${b.largo}: ${plata(b.total)}${tramos.length > 1 ? ` (${tramos.map(([c, n]) => `${n} ${plata(b.canales[c])}`).join(", ")})` : ""}`;
    };
    zona.addEventListener("pointerenter", mostrar); zona.addEventListener("click", mostrar);
    col.append(zona); g.append(col);
    if (i % cada === 0) {
      const centro = izq + paso * (i + 0.5), justo = centro + b.corto.length * 3.6 > ancho;
      g.append(svg("text", { x: justo ? ancho : centro, y: alto - 6, "text-anchor": justo ? "end" : "middle" }, b.corto));
    }
  });
  const det = crear("details"), tabla = crear("table"), cab = crear("tr");
  det.append(crear("summary", "", "Ver en tabla"));
  for (const t of ["Fecha", ...presentes.map(([, n]) => n), "Total"]) { const th = crear("th", "", t); th.scope = "col"; cab.append(th); }
  tabla.append(cab);
  for (const b of barras.filter((x) => x.total)) { const tr = crear("tr"); tr.append(crear("td", "", modo === "día" ? fecha(b.desde) : b.largo), ...presentes.map(([c]) => crear("td", "", plata(b.canales[c] ?? 0))), crear("td", "", plata(b.total))); tabla.append(tr); }
  const rueda = crear("div", "rueda"); rueda.append(tabla); det.append(rueda);
  caja.append(g, nota, det);
  return caja;
}

function comparar(m) {
  const caja = crear("div", "tarjeta"), todo = totales(m.actual).total;
  caja.append(crear("h3", "", "Dónde vendés más"));
  for (const [c, nombre, color] of CANALES) {
    const t = totales(m.actual.filter((f) => f.canal === c)), a = totales(m.anterior.filter((f) => f.canal === c));
    const fila = crear("div", "canal"), arriba = crear("div", "fila-canal"), pista = crear("div", "pista"), barra = crear("i");
    barra.style.width = `${(t.total / todo) * 100}%`; barra.style.background = color; pista.append(barra);
    arriba.append(crear("strong", "", nombre), crear("strong", "", plata(t.total)));
    const partes = t.pedidos ? [`${Math.round((t.total / todo) * 100)}% del total`, plural(t.pedidos, "pedido", "pedidos"), `${plata(t.total / t.pedidos)} por pedido`] : ["Sin ventas en este período"];
    if (a.total) partes.push(`antes ${plata(a.total)}`);
    fila.append(arriba, pista, crear("span", "ayuda", partes.join(" · ")));
    caja.append(fila);
  }
  return caja;
}

let ultimas, vez = 0;
function dibujar() {
  const m = ultimas, t = totales(m.actual), a = totales(m.anterior), caja = $("metricas"), datos = crear("div", "datos-ventas"), partes = [];
  const prom = t.pedidos ? t.total / t.pedidos : 0, promAntes = a.pedidos ? a.total / a.pedidos : 0;
  datos.append(dato("Total vendido", plata(t.total), a.total, t.total, a.total), dato("Ventas", t.pedidos.toLocaleString("es-AR"), a.pedidos, t.pedidos, a.pedidos), dato("Promedio por venta", plata(prom), promAntes, prom, a.pedidos && t.pedidos));
  partes.push(datos, crear("p", "ayuda comparado", historico() ? `Todo lo registrado desde el ${fecha(m.desde, { day: "numeric", month: "long", year: "numeric" })}.` : a.total ? `Comparado con ${m.antesDesde === m.antesHasta ? `el ${fecha(m.antesDesde)}` : `los días anteriores: ${fecha(m.antesDesde)} al ${fecha(m.antesHasta)}`}.` : "Todavía no hay ventas del período anterior para comparar."));
  if (m.sinConfirmar) partes.push(crear("p", "tarjeta", `Hay ${plural(m.sinConfirmar, "pedido", "pedidos")} de la página sin marcar. No ${m.sinConfirmar === 1 ? "está sumado" : "están sumados"} acá.`));
  if (t.total) partes.push(comparar(m), grafico(m, Math.max(260, caja.clientWidth - 32)));
  else partes.push(crear("p", "tarjeta vacio-ventas", "No hay ventas en estas fechas. Marcá pedidos como vendidos o cargá las de PedidosYa."));
  if (m.productos.length) {
    const top = crear("div", "tarjeta"), lista = crear("ol", "top");
    top.append(crear("h3", "", "Lo más pedido en la página"));
    for (const p of m.productos) { const li = crear("li"); li.append(crear("span", "", p.nombre), crear("strong", "", plural(p.cantidad, "unidad", "unidades"))); lista.append(li); }
    top.append(lista); partes.push(top);
  }
  if (m.cargas.length) {
    const det = crear("details", "tarjeta"), lista = crear("ul", "filas");
    det.append(crear("summary", "", m.cargas.length < 100 ? `Cargado a mano (${m.cargas.length})` : "Cargado a mano (últimas 100)"));
    for (const c of m.cargas) {
      const li = crear("li"), nombre = CANALES.find(([x]) => x === c.canal)[1], s = crear("span", "", `${fecha(c.dia, { day: "numeric", month: "short", year: "numeric" })}: ${nombre}`);
      s.append(crear("small", "", `${plata(c.total)} en ${plural(c.pedidos, "pedido", "pedidos")}`));
      li.append(s, boton("Borrar", async () => {
        if (!confirm("¿Borrar esta carga?")) return;
        try { await enviar("/api/ventas/borrar", "POST", { id: c.id }); await abrirVentas(); } catch (e) { avisar(e.message, true); }
      }, "peligro", `Borrar carga de ${nombre} del ${fecha(c.dia)}`));
      lista.append(li);
    }
    det.append(lista); partes.push(det);
  }
  caja.replaceChildren(...partes);
}
export async function abrirVentas() {
  if (!$("desde").value) rango("semana");
  const esta = ++vez;
  try {
    const m = await pedir(historico() ? "/api/metricas?todo=1" : `/api/metricas?desde=${$("desde").value}&hasta=${$("hasta").value}`);
    if (esta === vez) { ultimas = m; $("desde").value = m.desde; $("hasta").value = m.hasta; dibujar(); }
  } catch (e) { avisar(e.message, true); }
}
let anchoAntes = innerWidth;
addEventListener("resize", () => { if (innerWidth !== anchoAntes && ultimas && !$("v-ventas").hidden) { anchoAntes = innerWidth; dibujar(); } });

$("cargar").addEventListener("click", () => {
  $("f-venta").reset(); $("n-dia").value = $("n-dia").max = hoy(); $("n-error").hidden = true;
  $("cargador").showModal();
});
$("n-cancelar").addEventListener("click", () => $("cargador").close());
$("f-venta").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const numero = (id) => { const t = $(id).value.trim().replace(/^\$\s*/, ""); return /^(\d+|\d{1,3}(\.\d{3})+)$/.test(t) ? Number(t.replaceAll(".", "")) : null; };
  const pedidos = numero("n-pedidos"), total = numero("n-total"), b = ev.submitter;
  const error = (t) => { $("n-error").textContent = t; $("n-error").hidden = false; };
  if (!pedidos || !total) return error("Escribí la cantidad y el total solo con números, sin centavos. Por ejemplo: 85.000");
  if (b) b.disabled = true;
  try { await enviar("/api/ventas", "POST", { canal: $("n-canal").value, dia: $("n-dia").value, pedidos, total }); $("cargador").close(); avisar("Ventas guardadas."); await abrirVentas(); } catch (e) { error(e.message); }
  if (b) b.disabled = false;
});
