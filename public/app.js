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
  $("ahora").textContent = hasta ? "Abierto ahora" : cerrado ? "Hoy cerrado" : "Cerrado ahora";
  $("ahora").classList.toggle("abierto", Boolean(hasta));
  $("ahora").hidden = false;
  const fila = (titulo, texto, clase) => {
    const tr = crear("tr", clase), th = crear("th", "", titulo);
    th.scope = "row";
    tr.append(th, crear("td", "", texto));
    $("horarios").tBodies[0].append(tr);
  };
  $("resumen").textContent = cerrado ? "" : `Hoy: ${(horarios[ahora.dia] ?? []).map(([a, c]) => `${a} a ${c}`).join(" y ") || "cerrado"}`;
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
const controles = []; // el "+" de cada plato, que muestra cuántos hay en el pedido
function cambiar(item, categoria, delta) {
  const cantidad = (pedido.get(item)?.cantidad ?? 0) + delta;
  if (cantidad > 0) pedido.set(item, { nombre: item.nombre, precio: item.precio, categoria, cantidad });
  else pedido.delete(item);
  pintar();
}
// Código corto para que el local reconozca el pedido en el chat.
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const nuevaFicha = () => ({ clave: crypto.randomUUID(), codigo: [...crypto.getRandomValues(new Uint8Array(4))].map((n) => LETRAS[n % 32]).join(""), enviada: 0 });
let ficha = nuevaFicha();
// Avisa al panel qué se pidió (sin nombre ni aclaraciones). Si falla, el pedido por WhatsApp sigue igual.
function registrarPedido() {
  ficha.enviada ||= Date.now();
  const items = [...pedido.values()].map(({ categoria, nombre, cantidad }) => ({ categoria, nombre, cantidad }));
  fetch("/api/pedido", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clave: ficha.clave, codigo: ficha.codigo, items }) }).catch(() => {});
}
function actualizarEnlace() { $("enviar").href = linkWhatsApp(LOCAL.whatsapp, mensaje([...pedido.values()], $("nota").value, ficha.codigo)); }
function pintar() {
  const lineas = [...pedido.values()];
  const unidades = lineas.reduce((s, l) => s + l.cantidad, 0);
  if (ficha.enviada && (!unidades || Date.now() - ficha.enviada > 30 * 60_000)) ficha = nuevaFicha();
  controles.forEach((dibujar) => dibujar());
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

const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
const aparecer = new IntersectionObserver((vistos) => vistos.forEach((v) => {
  if (v.isIntersecting) { v.target.classList.add("visto"); aparecer.unobserve(v.target); }
}), { rootMargin: "0px 0px -6% 0px" });
// Marca en la barra la categoría que se está viendo.
const enPantalla = new IntersectionObserver((vistos) => vistos.forEach((v) => {
  if (!v.isIntersecting) return;
  for (const a of $("categorias").children) {
    const es = a.hash === `#${v.target.id}`;
    if (es) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    if (es) $("categorias").scrollTo({ left: a.offsetLeft - 40, behavior: quieto ? "auto" : "smooth" });
  }
}), { rootMargin: "-20% 0px -70% 0px" });

function controlDe(item, categoria) {
  const caja = crear("div", "control");
  const boton = (signo, delta, accion) => {
    const b = crear("button", "paso", signo);
    b.type = "button"; b.setAttribute("aria-label", `${accion} ${item.nombre}`);
    b.addEventListener("click", () => cambiar(item, categoria, delta));
    return b;
  };
  const menos = boton("−", -1, "Sacar"), cuenta = crear("span", "cuenta"), mas = boton("+", 1, "Agregar");
  cuenta.setAttribute("role", "status");
  caja.append(menos, cuenta, mas);
  const dibujar = () => {
    const n = pedido.get(item)?.cantidad ?? 0;
    if (!n && document.activeElement === menos) mas.focus();
    menos.hidden = !n; cuenta.textContent = n || "";
    caja.classList.toggle("activo", n > 0);
  };
  controles.push(dibujar); dibujar();
  return caja;
}
function abrirFicha(item) {
  $("f-foto").src = `/foto/${item.foto}`; $("f-foto").alt = item.nombre;
  $("f-nombre").textContent = item.nombre; $("f-detalle").textContent = item.detalle ?? "";
  $("f-precio").textContent = item.precio ? pesos(item.precio) : "Consultar";
  $("ficha").showModal();
}

function pintarMenu(menu) {
  const visibles = menu.filter((c) => c.items.length);
  visibles.forEach(({ categoria, items }, i) => {
    const grupo = crear("section", "grupo"), lista = crear("ul", "lista");
    grupo.id = `cat-${i}`;
    for (const item of items) {
      const li = crear("li", item.agotado ? "plato sin" : "plato"), datos = crear("div", "cuerpo"), pie = crear("div", "fondo");
      if (item.foto) {
        const b = crear("button", "ver-foto"), img = crear("img");
        b.type = "button"; b.setAttribute("aria-label", `Ver foto de ${item.nombre}`);
        img.src = `/foto/${item.foto}`; img.alt = ""; img.loading = "lazy"; img.width = 300; img.height = 300;
        b.append(img); b.addEventListener("click", () => abrirFicha(item));
        li.classList.add("con-foto"); li.append(b);
      }
      datos.append(crear("h4", "nombre", item.nombre));
      if (item.detalle) datos.append(crear("p", "detalle", item.detalle));
      pie.append(crear("span", "precio", item.precio ? pesos(item.precio) : "Consultar"));
      if (item.agotado) pie.append(crear("span", "agotado", "Sin stock por ahora"));
      else if (item.precio && LOCAL.whatsapp) pie.append(controlDe(item, categoria));
      datos.append(pie); li.append(datos);
      li.addEventListener("pointermove", (e) => {
        const r = li.getBoundingClientRect();
        li.style.setProperty("--x", `${e.clientX - r.left}px`);
        li.style.setProperty("--y", `${e.clientY - r.top}px`);
      });
      if (!quieto) { li.classList.add("aparece"); aparecer.observe(li); }
      lista.append(li);
    }
    grupo.append(crear("h3", "", categoria), lista);
    $("platos").append(grupo);
    const a = crear("a", "", categoria); a.href = `#cat-${i}`;
    $("categorias").append(a);
    enPantalla.observe(grupo);
  });
  $("categorias").hidden = !visibles.length;
  $("sin-menu").hidden = Boolean(visibles.length);
  // Dos mitades iguales para que la cinta gire sin cortes.
  for (let k = 0; k < 2; k++) {
    const mitad = crear("div");
    for (let v = 0; v < 3; v++) for (const c of visibles) mitad.append(crear("span", "", c.categoria));
    $("cinta").append(mitad);
  }
}

$("f-cerrar").addEventListener("click", () => $("ficha").close());
$("ficha").addEventListener("click", (e) => { if (e.target === $("ficha")) $("ficha").close(); });
$("ver-pedido").addEventListener("click", () => $("pedido").showModal());
$("cerrar").addEventListener("click", () => $("pedido").close());
$("nota").addEventListener("input", actualizarEnlace);
$("enviar").addEventListener("click", registrarPedido);

// La carta sale de la base de datos. Si no responde, se usa la copia de datos.js y se avisa.
let carta = { horarios: LOCAL.horarios, cerradoEl: "", menu: MENU };
try {
  const r = await fetch("/api/carta", { signal: AbortSignal.timeout(5000) });
  if (r.ok) carta = await r.json();
  else if (r.status !== 404) throw new Error(r.status);
} catch { $("desactualizada").hidden = false; }
pintarHorarios(carta.horarios, carta.cerradoEl);
pintarMenu(carta.menu);
