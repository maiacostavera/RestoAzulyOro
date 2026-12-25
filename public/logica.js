const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const nombreDia = (d) => DIAS[d];
export const pesos = (n) => "$" + n.toLocaleString("es-AR");
const minutos = (hora) => { const [h, m] = hora.split(":").map(Number); return h * 60 + m; };

export function ahoraEn(zona, fecha = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: zona, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(fecha).map((x) => [x.type, x.value]));
  return { dia: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday), min: Number(p.hour) * 60 + Number(p.minute) };
}

export const fechaEn = (zona, fecha = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" }).format(fecha);

// Devuelve la hora de cierre si está abierto, o null. Contempla turnos que pasan la medianoche.
export function abiertoHasta(horarios, { dia, min }) {
  for (const [a, c] of horarios[dia] ?? []) {
    const abre = minutos(a), cierra = minutos(c);
    if (min >= abre && (cierra <= abre || min < cierra)) return c;
  }
  for (const [a, c] of horarios[(dia + 6) % 7] ?? []) {
    if (minutos(c) <= minutos(a) && min < minutos(c)) return c;
  }
  return null;
}

export const total = (lineas) => lineas.reduce((s, l) => s + l.precio * l.cantidad, 0);

export function mensaje(lineas, nota, codigo) {
  const filas = lineas.map((l) => `• ${l.cantidad} x ${l.nombre} (${l.categoria}): ${pesos(l.precio * l.cantidad)}`);
  return [`Hola Azul & Oro, quiero hacer este pedido${codigo ? ` (${codigo})` : ""}:`, "", ...filas, "", `Total: ${pesos(total(lineas))}`,
    ...(nota.trim() ? ["", nota.trim()] : [])].join("\n");
}

export const linkWhatsApp = (numero, texto) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
