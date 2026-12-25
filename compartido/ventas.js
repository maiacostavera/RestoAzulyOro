import { CartaInvalida } from "./carta.js";

// "whatsapp" son los pedidos de la página; los otros se cargan a mano.
export const CANALES = ["whatsapp", "pedidosya", "mostrador"];
const exigir = (ok, texto) => { if (!ok) throw new CartaInvalida(texto); };
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const UN_DIA = 86_400_000;

export const diaDe = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
export const sumarDias = (dia, n) => new Date(Date.parse(dia) + n * UN_DIA).toISOString().slice(0, 10);
export const esFecha = (d) => typeof d === "string" && FECHA.test(d) && !Number.isNaN(Date.parse(d)) && sumarDias(d, 0) === d;

// El período anterior tiene la misma cantidad de días y termina justo antes.
export function periodo(desde, hasta) {
  exigir(esFecha(desde) && esFecha(hasta) && desde <= hasta, "Revisá las fechas: \"desde\" tiene que ser anterior a \"hasta\".");
  const dias = (Date.parse(hasta) - Date.parse(desde)) / UN_DIA + 1;
  exigir(dias <= 3660, "Elegí un período de hasta diez años.");
  return { desde, hasta, antesDesde: sumarDias(desde, -dias), antesHasta: sumarDias(desde, -1) };
}

// Los precios salen de la carta guardada: lo que mande el navegador no se usa.
export function validarPedido(d, carta) {
  exigir(d && /^[0-9a-f-]{36}$/.test(d.clave) && /^[A-HJ-NP-Z2-9]{4}$/.test(d.codigo) && Array.isArray(d.items) && d.items.length > 0 && d.items.length <= 40, "Pedido no válido.");
  const items = d.items.map((x) => {
    const item = carta.menu.find((c) => c.categoria === x?.categoria)?.items.find((i) => i.nombre === x.nombre);
    exigir(item && item.precio && !item.agotado && Number.isInteger(x.cantidad) && x.cantidad > 0 && x.cantidad <= 50, "Pedido no válido.");
    return { nombre: item.nombre, cantidad: x.cantidad, precio: item.precio };
  });
  return { clave: d.clave, codigo: d.codigo, items, total: items.reduce((s, i) => s + i.precio * i.cantidad, 0) };
}

export function validarCarga(d, hoy) {
  exigir(esFecha(d?.dia) && d.dia <= hoy && d.dia >= "2020-01-01", "Revisá la fecha: no puede ser futura.");
  exigir(CANALES.includes(d.canal), "Elegí dónde se vendió.");
  exigir(Number.isInteger(d.pedidos) && d.pedidos > 0 && d.pedidos <= 5000, "Revisá la cantidad de pedidos.");
  exigir(Number.isInteger(d.total) && d.total > 0 && d.total <= 1_000_000_000, "Revisá el total vendido.");
  return { dia: d.dia, canal: d.canal, pedidos: d.pedidos, total: d.total };
}
