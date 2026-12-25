import test from "node:test";
import assert from "node:assert/strict";
import { validarCarta, tipoDeImagen } from "../compartido/carta.js";
import { LOCAL, MENU } from "../public/datos.js";

const con = (item) => ({ horarios: {}, menu: [{ categoria: "X", items: [item] }] });

test("la carta actual es válida y se descartan campos desconocidos", () => {
  assert.equal(validarCarta({ horarios: LOCAL.horarios, menu: MENU }).menu.length, MENU.length);
  assert.deepEqual(validarCarta(con({ nombre: " A\n b ", precio: 5, otro: 1 })).menu[0].items[0], { nombre: "A b", detalle: "", precio: 5, foto: null, agotado: false });
});
test("rechaza datos inválidos", () => {
  for (const i of [{ nombre: "" }, { nombre: "A", precio: -1 }, { nombre: "A", precio: 1.5 }, { nombre: "A", precio: "5" }, { nombre: "A", foto: "../x" }, { nombre: "A".repeat(81) }, null]) {
    assert.throws(() => validarCarta(con(i)));
  }
  assert.throws(() => validarCarta({ horarios: { 1: [["25:00", "10:00"]] }, menu: [] }));
  assert.throws(() => validarCarta(null));
});
test("reconoce fotos por su contenido", () => {
  assert.equal(tipoDeImagen(new Uint8Array([0xff, 0xd8, 0xff, 0])), "image/jpeg");
  assert.equal(tipoDeImagen(new TextEncoder().encode("<svg onload=alert(1)>")), null);
});
