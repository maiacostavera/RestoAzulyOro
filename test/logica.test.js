import test from "node:test";
import assert from "node:assert/strict";
import { abiertoHasta, ahoraEn, mensaje, linkWhatsApp } from "../public/logica.js";

const h = { 5: [["12:00", "15:00"], ["20:00", "01:00"]], 6: [] };
test("horarios, turno cortado y cruce de medianoche", () => {
  assert.equal(abiertoHasta(h, { dia: 5, min: 720 }), "15:00");
  assert.equal(abiertoHasta(h, { dia: 5, min: 900 }), null);
  assert.equal(abiertoHasta(h, { dia: 5, min: 1430 }), "01:00");
  assert.equal(abiertoHasta(h, { dia: 6, min: 30 }), "01:00");
  assert.equal(abiertoHasta(h, { dia: 6, min: 60 }), null);
});
test("usa la hora del local", () => {
  assert.deepEqual(ahoraEn("America/Argentina/Buenos_Aires", new Date("2026-12-26T02:30:00Z")), { dia: 5, min: 1410 });
});
test("el pedido se arma y se codifica bien", () => {
  const m = mensaje([{ nombre: "A & B", categoria: "Platos", precio: 1500, cantidad: 2 }], " sin sal ");
  assert.match(m, /2 x A & B \(Platos\): \$3\.000/);
  assert.equal(new URL(linkWhatsApp("123", m)).searchParams.get("text"), m);
});
test("turno noche que cierra a las 00:00", () => {
  const n = { 5: [["19:00", "00:00"]] };
  assert.equal(abiertoHasta(n, { dia: 5, min: 1439 }), "00:00");
  assert.equal(abiertoHasta(n, { dia: 6, min: 0 }), null);
});
