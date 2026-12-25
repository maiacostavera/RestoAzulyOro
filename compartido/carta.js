// Reglas de la carta. El servidor valida con esto todo lo que llega del panel.
export const LIMITES = { categorias: 30, items: 100, nombre: 80, detalle: 240, precio: 10_000_000 };
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export const ID_FOTO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class CartaInvalida extends Error {}
const exigir = (ok, texto) => { if (!ok) throw new CartaInvalida(texto); };
const lista = (v, max, que) => { exigir(Array.isArray(v) && v.length <= max, `Hay demasiadas ${que} o el formato no es válido.`); return v; };
function texto(v, max, que, obligatorio) {
  exigir(v == null || typeof v === "string", `Revisá ${que}.`);
  const t = (v ?? "").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
  exigir(t || !obligatorio, `Falta ${que}.`);
  exigir(t.length <= max, `${que[0].toUpperCase()}${que.slice(1)} es muy largo (máximo ${max} letras).`);
  return t;
}

// Devuelve una copia limpia, solo con los campos conocidos, o lanza CartaInvalida.
export function validarCarta(d) {
  exigir(d && typeof d === "object" && d.horarios && typeof d.horarios === "object", "La carta no tiene el formato esperado.");
  const horarios = {};
  for (let dia = 0; dia < 7; dia++) {
    horarios[dia] = lista(d.horarios[dia] ?? [], 3, "franjas horarias").map((t) => {
      exigir(Array.isArray(t) && t.length === 2 && HORA.test(t[0]) && HORA.test(t[1]) && t[0] !== t[1], "Revisá los horarios: falta completar alguno.");
      return [t[0], t[1]];
    });
  }
  const cerradoEl = d.cerradoEl ?? "";
  exigir(cerradoEl === "" || (typeof cerradoEl === "string" && /^\d{4}-\d{2}-\d{2}$/.test(cerradoEl)), "La fecha de cierre no es válida.");
  const menu = lista(d.menu, LIMITES.categorias, "categorías").map((c) => ({
    categoria: texto(c?.categoria, LIMITES.nombre, "el nombre de la categoría", true),
    items: lista(c.items, LIMITES.items, "productos").map((i) => {
      const nombre = texto(i?.nombre, LIMITES.nombre, "el nombre del producto", true);
      const precio = i.precio ?? null, foto = i.foto ?? null;
      exigir(precio === null || (Number.isInteger(precio) && precio > 0 && precio <= LIMITES.precio), `Revisá el precio de ${nombre}.`);
      exigir(foto === null || (typeof foto === "string" && ID_FOTO.test(foto)), `Revisá la foto de ${nombre}.`);
      return { nombre, detalle: texto(i.detalle, LIMITES.detalle, "el detalle", false), precio, foto, agotado: i.agotado === true };
    }),
  }));
  return { horarios, cerradoEl, menu };
}

export const limpiarNombre = (v) => texto(v, 40, "el nombre", true);
export const fotosDe = (carta) => carta.menu.flatMap((c) => c.items.map((i) => i.foto).filter(Boolean));

// El tipo se decide por el contenido real del archivo, no por lo que diga quien lo sube.
export function tipoDeImagen(b) {
  const en = (desde, ...bytes) => bytes.every((x, i) => b[desde + i] === x);
  if (en(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (en(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (en(0, 0x52, 0x49, 0x46, 0x46) && en(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return null;
}
