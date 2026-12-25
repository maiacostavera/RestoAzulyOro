// ÚNICO ARCHIVO A EDITAR para cambiar datos, horarios, platos y precios.
// Lo que quede vacío no se inventa: la página lo oculta o avisa que falta.
export const LOCAL = {
  logo: "",        // ej: "/img/logo.jpg"
  whatsapp: "",    // solo números con código de país, ej: "54911XXXXXXXX"
  direccion: "",   // ej: "Calle 123, Localidad, Provincia"
  instagram: "https://www.instagram.com/azulyoro_restobar/",
  zonaHoraria: "America/Argentina/Buenos_Aires",
  // 0 = domingo ... 6 = sábado. Cada turno es [abre, cierra]; puede cruzar la medianoche.
  // ej: { 5: [["12:00", "15:30"], ["20:00", "01:00"]] }. Día cerrado: [].
  horarios: {},
};

// ej: { categoria: "Pizzas", items: [{ nombre: "Muzzarella", detalle: "", precio: 1000 }] }
export const MENU = [];
