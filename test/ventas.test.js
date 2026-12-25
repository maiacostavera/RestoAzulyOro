import test from "node:test";
import assert from "node:assert/strict";
import { diaDe, esFecha, periodo, validarCarga, validarPedido } from "../compartido/ventas.js";

const carta = { menu: [{ categoria: "C", items: [{ nombre: "A", precio: 100 }, { nombre: "B", precio: null }, { nombre: "D", precio: 5, agotado: true }] }] };
const p = (items) => ({ clave: "00000000-0000-4000-8000-000000000000", codigo: "AB23", items });
test("el total sale de la carta, no del navegador", () => {
  assert.equal(validarPedido(p([{ categoria: "C", nombre: "A", cantidad: 3, precio: 1 }]), carta).total, 300);
  for (const i of [[], [{ categoria: "C", nombre: "B", cantidad: 1 }], [{ categoria: "C", nombre: "D", cantidad: 1 }], [{ categoria: "C", nombre: "A", cantidad: -1 }], [{ categoria: "C", nombre: "A", cantidad: 51 }], [{ categoria: "X", nombre: "A", cantidad: 1 }], [null]]) assert.throws(() => validarPedido(p(i), carta));
});
test("fechas y período anterior", () => {
  assert.equal(diaDe(Date.parse("2026-12-26T02:59:00Z")), "2026-12-25");
  assert.deepEqual(periodo("2026-03-01", "2026-03-07"), { desde: "2026-03-01", hasta: "2026-03-07", antesDesde: "2026-02-22", antesHasta: "2026-02-28" });
  assert.equal(esFecha("2026-02-30"), false);
  assert.throws(() => periodo("2026-03-02", "2026-03-01")); assert.throws(() => periodo(null, "x"));
});
test("cargas a mano", () => {
  const c = { dia: "2026-12-01", canal: "pedidosya", pedidos: 4, total: 5000 };
  assert.deepEqual(validarCarga(c, "2026-12-25"), c);
  for (const m of [{ dia: "2026-12-26" }, { canal: "otro" }, { pedidos: 0 }, { total: 1.5 }]) assert.throws(() => validarCarga({ ...c, ...m }, "2026-12-25"));
});
