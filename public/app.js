import { LOCAL, MENU } from "./datos.js";
import { nombreDia, pesos, ahoraEn, fechaEn, abiertoHasta, total, mensaje, linkWhatsApp } from "./logica.js";

const $ = (id) => document.getElementById(id);
// Todo se escribe como texto (nunca como HTML).
function crear(tag, clase, texto) {
  const el = document.createElement(tag);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

document.querySelectorAll("[data-instagram]").forEach((a) => { a.href = LOCAL.instagram; });
document.querySelectorAll("[data-contacto]").forEach((a) => {
  if (LOCAL.whatsapp) a.href = linkWhatsApp(LOCAL.whatsapp, "Hola Azul & Oro, quiero hacer un pedido.");
  else { a.href = LOCAL.instagram; a.textContent = "Escribinos por Instagram"; }
});

if (LOCAL.direccion) {
  const q = encodeURIComponent(LOCAL.direccion);
  $("direccion").textContent = LOCAL.direccion;
  $("llegar").href = `https://www.google.com/maps/dir/?api=1&destination=${q}`;
  $("llegar").hidden = false;
  const marco = crear("iframe");
  marco.title = `Mapa: ${LOCAL.direccion}`;
  marco.loading = "lazy";
  marco.referrerPolicy = "strict-origin-when-cross-origin";
  marco.src = `https://www.google.com/maps?q=${q}&output=embed`;
  $("mapa").append(marco);
  $("mapa").hidden = false;
} else $("direccion").textContent = "Pedinos la dirección por mensaje.";

function pintarHorarios(horarios, cerradoEl) {
  const ahora = ahoraEn(LOCAL.zonaHoraria);
  const cerrado = cerradoEl === fechaEn(LOCAL.zonaHoraria);
  const hasta = cerrado ? null : abiertoHasta(horarios, ahora);
  $("estado").textContent = hasta ? `Abierto ahora, hasta las ${hasta}` : cerrado ? "Hoy está cerrado" : "Cerrado en este momento";
  $("estado").classList.toggle("abierto", Boolean(hasta));
  $("estado").hidden = false;
  const fila = (titulo, texto, clase) => {
    const tr = crear("tr", clase), th = crear("th", "", titulo);
    th.scope = "row";
    tr.append(th, crear("td", "", texto));
    $("horarios").tBodies[0].append(tr);
  };
  $("resumen").textContent = cerrado ? "Hoy cerrado" : `Hoy: ${(horarios[ahora.dia] ?? []).map(([a, c]) => `${a} a ${c}`).join(" y ") || "cerrado"}`;
  const semana = [1, 2, 3, 4, 5, 6, 0].map((d) => [d, horarios[d] ?? []]);
  if (semana.every(([, t]) => JSON.stringify(t) === JSON.stringify(semana[0][1]))) {
    // Mismo horario siempre: alcanza con mostrar los turnos.
    for (const [a, c] of semana[0][1]) fila(a < "17:00" ? "Mediodía" : "Noche", `${a} a ${c}`, "");
  } else {
    for (const [d, t] of semana) fila(nombreDia(d), t.map(([a, c]) => `${a} a ${c}`).join(" y ") || "Cerrado", d === ahora.dia ? "hoy" : "");
  }
  $("horarios").hidden = false;
  $("sin-horarios").hidden = true;
}

const pedido = new Map();
function cambiar(item, categoria, delta) {
  const cantidad = (pedido.get(item)?.cantidad ?? 0) + delta;
  if (cantidad > 0) pedido.set(item, { nombre: item.nombre, precio: item.precio, categoria, cantidad });
  else pedido.delete(item);
  pintar();
}
function actualizarEnlace() { $("enviar").href = linkWhatsApp(LOCAL.whatsapp, mensaje([...pedido.values()], $("nota").value)); }
function pintar() {
  const lineas = [...pedido.values()];
  const unidades = lineas.reduce((s, l) => s + l.cantidad, 0);
  $("ver-pedido").hidden = !unidades;
  $("ver-pedido").textContent = `Ver pedido (${unidades}) · ${pesos(total(lineas))}`;
  $("total").textContent = pesos(total(lineas));
  $("lineas").replaceChildren(...[...pedido].map(([item, l]) => {
    const li = crear("li"), cant = crear("span", "cantidad");
    const boton = (signo, delta, accion) => {
      const b = crear("button", "paso", signo);
      b.type = "button";
      b.setAttribute("aria-label", `${accion} ${l.nombre}`);
      b.addEventListener("click", () => {
        cambiar(item, l.categoria, delta);
        // La lista se redibuja: devolver el foco al mismo control.
        ([...$("lineas").querySelectorAll("button")].find((x) => x.getAttribute("aria-label") === `${accion} ${l.nombre}`) ?? $("cerrar")).focus();
      });
      return b;
    };
    cant.append(boton("−", -1, "Quitar"), crear("span", "", l.cantidad), boton("+", 1, "Sumar"));
    li.append(crear("span", "", l.nombre), cant, crear("strong", "", pesos(l.precio * l.cantidad)));
    return li;
  }));
  actualizarEnlace();
  if (!unidades && $("pedido").open) $("pedido").close();
}

function pintarMenu(menu) { menu.forEach(({ categoria, items }, i) => {
  if (!items.length) return;
  const grupo = crear("section", "grupo"), lista = crear("ul", "lista");
  grupo.id = `cat-${i}`;
  for (const item of items) {
    const li = crear("li", "plato");
    if (item.foto) {
      const img = crear("img", "foto");
      img.src = `/foto/${item.foto}`; img.alt = ""; img.loading = "lazy"; img.width = 88; img.height = 88;
      li.classList.add("con-foto");
      li.append(img);
    }
    li.append(crear("span", "nombre", item.nombre), crear("span", "precio", item.precio ? pesos(item.precio) : "Consultar"));
    if (item.detalle) li.append(crear("p", "detalle", item.detalle));
    if (item.agotado) li.append(crear("p", "agotado", "Sin stock por ahora"));
    else if (item.precio && LOCAL.whatsapp) {
      const b = crear("button", "sumar", "Agregar");
      b.type = "button";
      b.setAttribute("aria-label", `Agregar ${item.nombre}`);
      b.addEventListener("click", () => cambiar(item, categoria, 1));
      li.append(b);
    }
    li.addEventListener("pointermove", (e) => {
      const r = li.getBoundingClientRect();
      li.style.setProperty("--x", `${e.clientX - r.left}px`);
      li.style.setProperty("--y", `${e.clientY - r.top}px`);
    });
    lista.append(li);
  }
  grupo.append(crear("h3", "", categoria), lista);
  $("platos").append(grupo);
  const a = crear("a", "", categoria); a.href = `#cat-${i}`;
  $("categorias").append(a);
});
$("categorias").hidden = !menu.length;
$("sin-menu").hidden = Boolean(menu.length);
}

$("ver-pedido").addEventListener("click", () => $("pedido").showModal());
$("cerrar").addEventListener("click", () => $("pedido").close());
$("nota").addEventListener("input", actualizarEnlace);

// La carta sale de la base de datos. Si no responde, se usa la copia de datos.js y se avisa.
let carta = { horarios: LOCAL.horarios, cerradoEl: "", menu: MENU };
try {
  const r = await fetch("/api/carta", { signal: AbortSignal.timeout(5000) });
  if (r.ok) carta = await r.json();
  else if (r.status !== 404) throw new Error(r.status);
} catch { $("desactualizada").hidden = false; }
pintarHorarios(carta.horarios, carta.cerradoEl);
pintarMenu(carta.menu);
