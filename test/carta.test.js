import test from "node:test";
import assert from "node:assert/strict";
import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet } from "jose";
import { validarCarta, tipoDeImagen } from "../compartido/carta.js";
import { quienEs } from "../admin/src/acceso.js";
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
test("solo entra quien trae un pase válido de Access", async () => {
  const env = { ACCESS_EQUIPO: "https://equipo.test", ACCESS_AUD: "aud1" };
  const bueno = await generateKeyPair("RS256"), malo = await generateKeyPair("RS256");
  const juego = createLocalJWKSet({ keys: [{ ...(await exportJWK(bueno.publicKey)), kid: "k", alg: "RS256" }] });
  const pase = (o = {}) => new SignJWT(o.datos ?? { email: "a@b.c" }).setProtectedHeader({ alg: "RS256", kid: "k" })
    .setIssuer(o.iss ?? env.ACCESS_EQUIPO).setAudience(o.aud ?? "aud1").setExpirationTime(o.exp ?? "1h").sign((o.par ?? bueno).privateKey);
  const probar = async (t, e = env) => quienEs(new Request("https://x", { headers: t ? { "Cf-Access-Jwt-Assertion": t } : {} }), e, juego);
  assert.deepEqual(await probar(await pase()), { correo: "a@b.c" });
  for (const t of [null, "basura", await pase({ par: malo }), await pase({ aud: "otra" }), await pase({ iss: "https://otro.test" }), await pase({ exp: 1000 }), await pase({ datos: {} })]) {
    assert.deepEqual(await probar(t), { estado: 403 });
  }
  assert.deepEqual(await probar(await pase(), {}), { estado: 503 });
});
