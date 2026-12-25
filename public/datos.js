// WhatsApp, dirección e Instagram se cambian acá.
// Los horarios y el menú se cambian desde el panel: estos son la carga inicial
// y la copia de respaldo por si la base de datos no responde.

// Cada turno es [abre, cierra]; puede cruzar la medianoche. Día cerrado: [].
const TODOS = [["10:00", "15:00"], ["19:00", "00:00"]];

export const LOCAL = {
  whatsapp: "5491139580868", // solo números: 54 9 + área + número
  direccion: "Pilcomayo 1020, La Boca, Buenos Aires",
  instagram: "https://www.instagram.com/azulyoro_restobar/",
  zonaHoraria: "America/Argentina/Buenos_Aires",
  // 0 = domingo ... 6 = sábado
  horarios: { 0: TODOS, 1: TODOS, 2: TODOS, 3: TODOS, 4: TODOS, 5: TODOS, 6: TODOS },
};

// Sin "precio" se muestra "Consultar" y no se puede agregar al pedido.
export const MENU = [
  { categoria: "Comidas", items: [
    { nombre: "Super pancho", detalle: "Clásico pancho con pan y salchicha.", precio: 2500 },
    { nombre: "Cono de papas", detalle: "Papas fritas crocantes y doradas.", precio: 5000 },
  ] },
  { categoria: "Hamburguesas", items: [
    { nombre: "Hamburguesa completa", detalle: "Lechuga, tomate y cheddar.", precio: 10000 },
    { nombre: "Hamburguesa con papas", detalle: "Hamburguesa acompañada de papas fritas.", precio: 14000 },
  ] },
  { categoria: "Empanadas", items: [
    { nombre: "Empanada de jamón y queso", detalle: "Precio por unidad.", precio: 2000 },
    { nombre: "Empanada de pollo", detalle: "Precio por unidad.", precio: 2000 },
    { nombre: "Empanada de carne", detalle: "Precio por unidad.", precio: 2000 },
  ] },
  { categoria: "Sándwiches de milanesa", items: [
    { nombre: "Milanesa de pollo", detalle: "Con huevo, lechuga y tomate.", precio: 9000 },
    { nombre: "Milanesa de pollo con papas", precio: 13000 },
    { nombre: "Milanesa de carne", detalle: "Con huevo, lechuga y tomate.", precio: 10000 },
    { nombre: "Milanesa de carne con papas", precio: 14000 },
  ] },
  { categoria: "Tragos", items: [
    { nombre: "Caipiroska", detalle: "Refrescante trago clásico con vodka, lima y azúcar.", precio: 10000 },
    { nombre: "Campari", detalle: "Clásico trago Campari, ideal para disfrutar.", precio: 10000 },
    { nombre: "Gancia batido", detalle: "Delicioso Gancia batido, bien frío.", precio: 10000 },
    { nombre: "Fernet", detalle: "Clásico Fernet, un infaltable.", precio: 10000 },
    { nombre: "Daiquiri", detalle: "Refrescante trago frutal, ideal para disfrutar.", precio: 10000 },
  ] },
  { categoria: "Cervezas", items: [
    { nombre: "Brahma, Gold, Andes, Pampa y más" },
  ] },
];
