import { $, avisar, boton, crear, enviar, hoy, pedir, pesos } from "./util.js";
import { abrirPedidos, abrirVentas, contarPedidos } from "./ventas.js";

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const SEMANA = [1, 2, 3, 4, 5, 6, 0];
let version, carta, original;
const cambiado = () => JSON.stringify(carta) !== original;

// El borrador sobrevive a una recarga o a que venza el ingreso.
function revisar() {
  $("barra").hidden = !cambiado();
  if (cambiado()) sessionStorage.setItem("borrador", JSON.stringify({ version, carta }));
  else sessionStorage.removeItem("borrador");
}
function recibir(d) {
  version = d.version; carta = d.carta; original = JSON.stringify(carta);
  dibujar();
}
function mover(lista, i, paso) {
  if (!lista[i + paso]) return;
  [lista[i], lista[i + paso]] = [lista[i + paso], lista[i]];
  dibujar();
}

let elegida = 0, ordenando = false;
const CAMARA = "M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z";
function icono(d) {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); p.setAttribute("d", d);
  svg.append(p);
  return svg;
}

function leerPrecio(escrito) {
  if (!escrito) return { precio: null };
  const limpio = escrito.replace(/^\$\s*/, "");
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(limpio)) return { error: "Escribí el precio solo con números, sin centavos. Por ejemplo: 10.000" };
  const precio = Number(limpio.replaceAll(".", ""));
  return precio === 0 || precio > 10_000_000 ? { error: "Revisá el precio." } : { precio };
}

function tarjeta(c, p, j) {
  const li = crear("li", p.agotado ? "sin-stock" : "");
  // Tocar la foto abre directamente la cámara o la galería.
  const foto = crear("label", "foto"), archivo = crear("input");
  archivo.type = "file"; archivo.accept = "image/jpeg,image/png,image/webp";
  archivo.setAttribute("aria-label", `${p.foto ? "Cambiar" : "Agregar"} foto de ${p.nombre}`);
  foto.append(archivo);
  if (p.foto) { const img = crear("img"); img.src = `/foto/${p.foto}`; img.alt = ""; img.loading = "lazy"; foto.append(img, crear("span", "cambiar", "Cambiar")); }
  else foto.append(icono(CAMARA), crear("span", "", "Agregar foto"));
  archivo.addEventListener("change", async () => {
    if (!archivo.files[0]) return;
    foto.classList.add("subiendo");
    try { p.foto = await subir(await achicar(archivo.files[0])); dibujar(); avisar("Foto lista. Tocá Publicar cambios para que se vea."); } catch (e) { foto.classList.remove("subiendo"); archivo.value = ""; avisar(e.message, true); }
  });
  const datos = crear("div", "datos"), pie = crear("div", "fila");
  if (ordenando) {
    const sube = boton("↑", () => mover(c.items, j, -1), "", `Subir ${p.nombre}`), baja = boton("↓", () => mover(c.items, j, 1), "", `Bajar ${p.nombre}`);
    sube.disabled = j === 0; baja.disabled = j === c.items.length - 1;
    pie.append(sube, baja);
  } else {
    const stock = crear("label", "stock"), llave = crear("input");
    llave.type = "checkbox"; llave.setAttribute("role", "switch"); llave.checked = !p.agotado; llave.setAttribute("aria-label", `Hay stock de ${p.nombre}`);
    const texto = crear("span", "", p.agotado ? "Sin stock" : "Hay stock");
    llave.addEventListener("change", () => { p.agotado = !llave.checked; texto.textContent = p.agotado ? "Sin stock" : "Hay stock"; li.classList.toggle("sin-stock", p.agotado); revisar(); });
    stock.append(llave, texto);
    pie.append(stock, boton("Editar", () => editar(c, p), "", `Editar ${p.nombre}`));
  }
  datos.append(crear("strong", "", p.nombre), boton(pesos(p.precio), () => cambiarPrecio(p), "precio tocable", `Cambiar precio de ${p.nombre}, ahora ${pesos(p.precio)}`), pie);
  li.append(foto, datos);
  return li;
}

function dibujar() {
  elegida = Math.max(0, Math.min(elegida, carta.menu.length - 1));
  const c = carta.menu[elegida];
  $("categorias").replaceChildren(...carta.menu.map((x, i) => {
    const b = boton(x.categoria || "Sin nombre", () => { elegida = i; ordenando = false; dibujar(); });
    if (i === elegida) b.setAttribute("aria-current", "true");
    return b;
  }), boton("Nueva categoría", () => editarCategoria(null), "nueva"));
  const activa = $("categorias").querySelector("[aria-current]");
  if (activa) $("categorias").scrollLeft = activa.offsetLeft - 60;
  $("t-categoria").textContent = c ? c.categoria || "Sin nombre" : "Tu carta está vacía";
  $("ordenar").hidden = !c || c.items.length < 2; $("editar-categoria").hidden = $("agregar").hidden = !c;
  $("ordenar").textContent = ordenando ? "Terminar" : "Ordenar"; $("ordenar").setAttribute("aria-pressed", ordenando);
  $("productos").replaceChildren(...(c?.items.length ? c.items.map((p, j) => tarjeta(c, p, j)) : [crear("li", "vacio", c ? "Todavía no hay productos acá. Agregá el primero." : "Creá una categoría para empezar.")]));
  $("cerrado").checked = carta.cerradoEl === hoy();
  $("horarios").replaceChildren(...SEMANA.map((d) => {
    const caja = crear("div", "dia"), t = carta.horarios[d], campos = [];
    caja.append(crear("strong", "", DIAS[d]));
    for (const k of [0, 1]) {
      const fila = crear("div", "turno"), par = [0, 1].map((x) => {
        const c = crear("input"); c.type = "time"; c.value = t[k]?.[x] ?? "";
        c.setAttribute("aria-label", `${DIAS[d]}, turno ${k + 1}, ${x ? "cierra" : "abre"}`);
        c.addEventListener("input", () => { carta.horarios[d] = campos.map((p) => p.map((y) => y.value)).filter(([a, z]) => a || z); revisar(); });
        return c;
      });
      campos.push(par);
      fila.append(crear("span", "", `Turno ${k + 1}`), par[0], crear("span", "", "–"), par[1]);
      caja.append(fila);
    }
    return caja;
  }));
  revisar();
}

document.querySelectorAll("#pestanas button").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll("#pestanas button").forEach((x) => {
    if (x === b) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current");
    $(`v-${x.dataset.vista}`).hidden = x !== b;
  });
  scrollTo(0, 0);
  if (b.dataset.vista === "pedidos") abrirPedidos();
  if (b.dataset.vista === "ventas") abrirVentas();
}));
$("ordenar").addEventListener("click", () => { ordenando = !ordenando; dibujar(); });
$("agregar").addEventListener("click", () => editar(carta.menu[elegida], null));
$("editar-categoria").addEventListener("click", () => editarCategoria(carta.menu[elegida]));

// Editor de categoría
let cat;
function editarCategoria(c) {
  cat = c;
  $("t-editor-categoria").textContent = c ? "Editar categoría" : "Nueva categoría";
  $("c-nombre").value = c?.categoria ?? "";
  $("c-mover").hidden = $("c-borrar").hidden = !c;
  $("c-antes").disabled = elegida === 0; $("c-despues").disabled = elegida === carta.menu.length - 1;
  $("editor-categoria").showModal();
}
$("f-categoria").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const nombre = $("c-nombre").value.trim();
  if (!nombre) return;
  if (cat) cat.categoria = nombre; else elegida = carta.menu.push({ categoria: nombre, items: [] }) - 1;
  $("editor-categoria").close(); dibujar();
});
for (const [id, paso] of [["c-antes", -1], ["c-despues", 1]]) $(id).addEventListener("click", () => {
  const i = elegida; elegida += paso; mover(carta.menu, i, paso);
  $("c-antes").disabled = elegida === 0; $("c-despues").disabled = elegida === carta.menu.length - 1;
});
$("c-cancelar").addEventListener("click", () => $("editor-categoria").close());
$("c-borrar").addEventListener("click", () => {
  const n = cat.items.length;
  if (!confirm(`¿Borrar ${cat.categoria || "esta categoría"}${n ? ` y sus ${n} productos` : ""}?`)) return;
  carta.menu.splice(carta.menu.indexOf(cat), 1);
  $("editor-categoria").close(); dibujar();
});

// Editor de producto
let actual, fotoNueva, previa;
function mostrarFoto(url) {
  $("e-foto").hidden = !url; $("e-sin-foto").hidden = Boolean(url); $("e-quitar").hidden = !url;
  if (url) $("e-foto").src = url; else $("e-foto").removeAttribute("src");
}
function soltar() { if (previa) URL.revokeObjectURL(previa); previa = null; }
function editar(categoria, producto) {
  actual = { categoria, producto, foto: producto?.foto ?? null };
  fotoNueva = null;
  $("t-editor").textContent = producto ? "Editar producto" : "Producto nuevo";
  $("e-nombre").value = producto?.nombre ?? "";
  $("e-detalle").value = producto?.detalle ?? "";
  $("e-precio").value = producto?.precio ? producto.precio.toLocaleString("es-AR") : "";
  $("e-categoria").replaceChildren(...carta.menu.map((c, i) => { const o = crear("option", "", c.categoria); o.value = i; o.selected = c === categoria; return o; }));
  $("e-borrar").hidden = !producto;
  $("e-archivo").value = ""; $("e-error").hidden = true;
  mostrarFoto(actual.foto && `/foto/${actual.foto}`);
  $("editor").showModal();
}
function errorEditor(t) { $("e-error").textContent = t; $("e-error").hidden = false; $("e-error").scrollIntoView({ block: "nearest" }); }

// Achica la foto en el teléfono. De paso se pierde la ubicación que guardan las cámaras.
async function achicar(archivo) {
  let mapa = await createImageBitmap(archivo).catch(() => null);
  if (!mapa) {
    const img = new Image(), url = URL.createObjectURL(archivo);
    img.src = url;
    mapa = await img.decode().then(() => img, () => null);
    URL.revokeObjectURL(url);
  }
  if (!mapa) throw new Error("No se pudo leer esa foto. Probá con otra o con una captura.");
  const lienzo = document.createElement("canvas"), sacar = (tipo, q) => new Promise((ok) => lienzo.toBlob(ok, tipo, q));
  for (const lado of [1000, 700]) {
    const e = Math.min(1, lado / Math.max(mapa.width, mapa.height));
    lienzo.width = Math.max(1, Math.round(mapa.width * e)); lienzo.height = Math.max(1, Math.round(mapa.height * e));
    const g = lienzo.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, lienzo.width, lienzo.height);
    g.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
    let blob = await sacar("image/webp", 0.8);
    if (blob?.type !== "image/webp") blob = await sacar("image/jpeg", 0.8); // Safari
    if (blob && blob.size < 650_000) return blob;
  }
  throw new Error("La foto es muy pesada. Probá con otra.");
}
const subir = async (blob) => (await pedir("/api/fotos", { method: "POST", body: blob })).id;
$("e-archivo").addEventListener("change", async () => {
  const f = $("e-archivo").files[0];
  if (!f) return;
  $("e-error").hidden = true; $("e-listo").disabled = true;
  try { fotoNueva = await achicar(f); soltar(); previa = URL.createObjectURL(fotoNueva); mostrarFoto(previa); } catch (e) { errorEditor(e.message); }
  $("e-listo").disabled = false; $("e-archivo").value = "";
});
$("e-quitar").addEventListener("click", () => { fotoNueva = null; actual.foto = null; soltar(); mostrarFoto(null); });
$("e-cancelar").addEventListener("click", () => $("editor").close());
$("editor").addEventListener("close", soltar);
$("e-borrar").addEventListener("click", () => {
  if (!confirm(`¿Borrar ${actual.producto.nombre}?`)) return;
  actual.categoria.items.splice(actual.categoria.items.indexOf(actual.producto), 1);
  $("editor").close(); dibujar();
});
$("formulario").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const nombre = $("e-nombre").value.trim(), escrito = $("e-precio").value.trim();
  // Se aceptan "10000", "10.000" y "$ 10.000". Cualquier otra cosa se avisa, no se adivina.
  if (!nombre) return errorEditor("Falta el nombre.");
  const { precio, error } = leerPrecio(escrito);
  if (error) return errorEditor(error);
  $("e-listo").disabled = true;
  try {
    if (fotoNueva) { actual.foto = await subir(fotoNueva); fotoNueva = null; }
    const datos = { nombre, detalle: $("e-detalle").value.trim(), precio, foto: actual.foto, agotado: actual.producto?.agotado ?? false };
    const destino = carta.menu[$("e-categoria").value];
    if (actual.producto) {
      Object.assign(actual.producto, datos);
      if (destino !== actual.categoria) { actual.categoria.items.splice(actual.categoria.items.indexOf(actual.producto), 1); destino.items.push(actual.producto); }
    } else destino.items.push(datos);
    $("editor").close(); dibujar();
  } catch (e) { errorEditor(e.message); }
  $("e-listo").disabled = false;
});

$("cerrado").addEventListener("change", () => { carta.cerradoEl = $("cerrado").checked ? hoy() : ""; revisar(); });
$("copiar").addEventListener("click", () => { for (const d of SEMANA) carta.horarios[d] = structuredClone(carta.horarios[1]); dibujar(); });
$("descartar").addEventListener("click", () => { if (confirm("¿Descartar los cambios sin publicar?")) { carta = JSON.parse(original); dibujar(); } });
async function publicar() {
  $("publicar").disabled = true;
  carta.menu = carta.menu.filter((c) => c.categoria.trim() || c.items.length);
  const enviada = JSON.stringify(carta);
  try {
    const d = await enviar("/api/carta", "PUT", { version, carta });
    if (JSON.stringify(carta) === enviada) recibir(d);
    else { version = d.version; original = JSON.stringify(d.carta); revisar(); }
    avisar("Listo, ya está publicado.");
  } catch (e) { avisar(e.message, true); }
  $("publicar").disabled = false;
}
$("publicar").addEventListener("click", publicar);

// Cambio rápido de precio. Si no hay otros cambios pendientes, se publica en el momento.
let conPrecio;
function cambiarPrecio(p) {
  conPrecio = p;
  $("p-nombre").textContent = p.nombre;
  $("p-precio").value = p.precio ? p.precio.toLocaleString("es-AR") : "";
  $("p-error").hidden = true;
  $("p-ayuda").textContent = cambiado() ? "Tenés otros cambios sin publicar: este se suma y se publican todos juntos." : "Los clientes lo ven apenas abren o recargan la página.";
  $("p-guardar").textContent = cambiado() ? "Guardar" : "Publicar precio";
  $("cambio-precio").showModal();
  $("p-precio").select();
}
$("p-cancelar").addEventListener("click", () => $("cambio-precio").close());
$("f-precio").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const { precio, error } = leerPrecio($("p-precio").value.trim());
  if (error) { $("p-error").textContent = error; $("p-error").hidden = false; return; }
  $("cambio-precio").close();
  if (precio === conPrecio.precio) return;
  const directo = !cambiado();
  conPrecio.precio = precio;
  dibujar();
  if (directo) await publicar(); else avisar("Precio guardado. Tocá Publicar cambios para que se vea.");
});
$("ver-historial").addEventListener("click", async () => {
  if (cambiado()) return avisar("Primero publicá o descartá los cambios que tenés.", true);
  try {
    const f = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "medium", timeStyle: "short" });
    $("versiones").replaceChildren(...(await pedir("/api/historial")).map((v) => {
      const li = crear("li"), s = crear("span", "", f.format(v.creada));
      s.append(crear("small", "", v.autor));
      li.append(s, v.id === version ? crear("strong", "", "Publicada") : boton("Volver a esta", async () => {
        if (!confirm("¿Publicar esta versión?")) return;
        $("historial").close();
        try { recibir(await enviar("/api/restaurar", "POST", { id: v.id, version })); avisar("Listo, volviste a esa versión."); } catch (e) { avisar(e.message, true); }
      }));
      return li;
    }));
    $("historial").showModal();
  } catch (e) { avisar(e.message, true); }
});
$("h-cerrar").addEventListener("click", () => $("historial").close());
$("salir").addEventListener("click", async () => {
  if (cambiado() && !confirm("Tenés cambios sin publicar. ¿Salir igual?")) return;
  try { await enviar("/api/salir", "POST", {}); sessionStorage.clear(); original = JSON.stringify(carta); location.replace("/entrar"); } catch (e) { avisar(e.message, true); }
});

async function listarAccesos() {
  const f = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "medium" });
  $("lista-accesos").replaceChildren(...(await pedir("/api/accesos")).map((a) => {
    const li = crear("li"), s = crear("span", "", a.nombre);
    s.append(crear("small", "", `Último ingreso: ${f.format(a.usada)}`));
    li.append(s, a.propio ? crear("strong", "", "Sos vos") : boton("Quitar", async () => {
      if (!confirm(`¿Quitarle el acceso a ${a.nombre}?`)) return;
      try { await enviar("/api/quitar-acceso", "POST", { id: a.id }); await listarAccesos(); } catch (e) { alert(e.message); }
    }, "peligro", `Quitar acceso a ${a.nombre}`));
    return li;
  }));
}
$("ver-accesos").addEventListener("click", async () => {
  $("invitacion").hidden = true;
  try { await listarAccesos(); $("accesos").showModal(); } catch (e) { avisar(e.message, true); }
});
$("a-cerrar").addEventListener("click", () => $("accesos").close());
$("invitar").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const nombre = $("i-nombre").value.trim();
  try {
    const { codigo } = await enviar("/api/invitar", "POST", { nombre });
    // El código va después del # para que no quede en ningún registro del servidor.
    $("i-enlace").value = `${location.origin}/entrar#${codigo}`;
    $("i-quien").textContent = nombre;
    $("invitacion").hidden = false; $("i-nombre").value = "";
  } catch (e) { alert(e.message); }
});
$("i-copiar").addEventListener("click", async () => {
  $("i-enlace").select();
  try { await navigator.clipboard.writeText($("i-enlace").value); $("i-copiar").textContent = "Copiado"; setTimeout(() => { $("i-copiar").textContent = "Copiar enlace"; }, 2000); } catch { /* queda seleccionado para copiar a mano */ }
});
addEventListener("beforeunload", (e) => { if (carta && cambiado()) e.preventDefault(); });

try {
  const d = await pedir("/api/carta");
  $("quien").textContent = d.nombre;
  const b = JSON.parse(sessionStorage.getItem("borrador") ?? "null");
  recibir(d);
  if (b?.version === version) { carta = b.carta; dibujar(); avisar("Recuperamos los cambios que no habías publicado."); }
  $("cargando").hidden = true; $("panel").hidden = false;
  contarPedidos();
} catch (e) { $("cargando").textContent = e.message; }
