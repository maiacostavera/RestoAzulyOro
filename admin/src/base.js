import { DurableObject } from "cloudflare:workers";
import { fotosDe } from "../../compartido/carta.js";
import { LOCAL, MENU } from "../../public/datos.js";
import { validarCarta } from "../../compartido/carta.js";

const VERSIONES = 50;
const DIA = 86_400_000;
const HORA = 3_600_000;
const mal = (error, estado = 400) => ({ error, estado });

// Base de datos SQL. Cada guardado es una versión nueva: así se puede volver atrás.
export class Base extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => {
      this.sql.exec("CREATE TABLE IF NOT EXISTS versiones (id INTEGER PRIMARY KEY AUTOINCREMENT, creada INTEGER NOT NULL, autor TEXT NOT NULL, datos TEXT NOT NULL)");
      this.sql.exec("CREATE TABLE IF NOT EXISTS fotos (id TEXT PRIMARY KEY, creada INTEGER NOT NULL, tipo TEXT NOT NULL, datos BLOB NOT NULL)");
      this.sql.exec("CREATE TABLE IF NOT EXISTS llaves (id TEXT PRIMARY KEY, nombre TEXT NOT NULL, publica BLOB NOT NULL, contador INTEGER NOT NULL, creada INTEGER NOT NULL, usada INTEGER NOT NULL)");
      this.sql.exec("CREATE TABLE IF NOT EXISTS sesiones (huella TEXT PRIMARY KEY, llave TEXT NOT NULL, vence INTEGER NOT NULL)");
      this.sql.exec("CREATE TABLE IF NOT EXISTS codigos (huella TEXT PRIMARY KEY, nombre TEXT NOT NULL, vence INTEGER NOT NULL)");
      this.sql.exec("CREATE TABLE IF NOT EXISTS codigos_usados (huella TEXT PRIMARY KEY)");
      this.sql.exec("CREATE TABLE IF NOT EXISTS retos (reto TEXT PRIMARY KEY, tipo TEXT NOT NULL, codigo TEXT, vence INTEGER NOT NULL)");
      this.sql.exec("CREATE TABLE IF NOT EXISTS fallos (cuando INTEGER NOT NULL)");
      if (!this.ultima()) this.insertar(validarCarta({ horarios: LOCAL.horarios, menu: MENU }), "carga inicial");
    });
  }
  ultima() { return this.sql.exec("SELECT id, datos FROM versiones ORDER BY id DESC LIMIT 1").toArray()[0]; }
  insertar(carta, autor) { this.sql.exec("INSERT INTO versiones (creada, autor, datos) VALUES (?, ?, ?)", Date.now(), autor, JSON.stringify(carta)); }

  leer() { const v = this.ultima(); return { version: v.id, carta: JSON.parse(v.datos) }; }

  guardar(version, carta, autor) {
    return this.ctx.storage.transactionSync(() => {
      if (this.ultima().id !== version) return { estado: 409, error: "Alguien guardó otros cambios mientras editabas. Recargá para ver la última versión." };
      for (const id of new Set(fotosDe(carta))) {
        if (!this.sql.exec("SELECT 1 FROM fotos WHERE id = ?", id).toArray().length) return { estado: 400, error: "Una de las fotos ya no existe. Volvé a subirla." };
      }
      this.insertar(carta, autor);
      this.limpiar();
      return this.leer();
    });
  }

  historial() { return this.sql.exec("SELECT id, creada, autor FROM versiones ORDER BY id DESC").toArray(); }

  restaurar(id, version, autor) {
    const v = this.sql.exec("SELECT datos FROM versiones WHERE id = ?", id).toArray()[0];
    return v ? this.guardar(version, JSON.parse(v.datos), autor) : { estado: 404, error: "Esa versión ya no está guardada." };
  }

  subirFoto(tipo, datos) {
    const { n } = this.sql.exec("SELECT COUNT(*) AS n FROM fotos").one();
    if (n >= 1500) return { estado: 400, error: "Se llegó al máximo de fotos guardadas." };
    const id = crypto.randomUUID();
    this.sql.exec("INSERT INTO fotos (id, creada, tipo, datos) VALUES (?, ?, ?, ?)", id, Date.now(), tipo, datos);
    return { id };
  }
  foto(id) { return this.sql.exec("SELECT tipo, datos FROM fotos WHERE id = ?", id).toArray()[0] ?? null; }

  // ---- Ingreso. Sesiones y códigos se guardan solo como huella (SHA-256). ----
  uno(consulta, ...v) { return this.sql.exec(consulta, ...v).toArray()[0] ?? null; }

  sesion(huella) {
    return this.uno("SELECT l.id, l.nombre FROM sesiones s JOIN llaves l ON l.id = s.llave WHERE s.huella = ? AND s.vence > ?", huella, Date.now());
  }
  cerrarSesion(huella) { this.sql.exec("DELETE FROM sesiones WHERE huella = ?", huella); }

  guardarReto(reto, tipo, codigo) {
    this.sql.exec("DELETE FROM retos WHERE vence < ?", Date.now());
    this.sql.exec("DELETE FROM retos WHERE rowid NOT IN (SELECT rowid FROM retos ORDER BY rowid DESC LIMIT 500)");
    this.sql.exec("INSERT INTO retos (reto, tipo, codigo, vence) VALUES (?, ?, ?, ?)", reto, tipo, codigo, Date.now() + 5 * 60_000);
  }
  // Cada reto sirve una vez: se borra al usarlo.
  tomarReto(reto, tipo) { return this.uno("DELETE FROM retos WHERE reto = ? AND tipo = ? AND vence > ? RETURNING codigo", reto, tipo, Date.now()); }

  nombreDelCodigo(huella, inicial) {
    if (huella === inicial && !this.uno("SELECT 1 FROM codigos_usados WHERE huella = ?", huella)) return "Administración";
    return this.uno("SELECT nombre FROM codigos WHERE huella = ? AND vence > ?", huella, Date.now())?.nombre;
  }
  revisarCodigo(huella, inicial) {
    const desde = Date.now() - HORA;
    this.sql.exec("DELETE FROM fallos WHERE cuando < ?", desde);
    if (this.uno("SELECT COUNT(*) AS n FROM fallos").n >= 20) return mal("Hubo muchos intentos fallidos. Esperá una hora.", 429);
    const nombre = this.nombreDelCodigo(huella, inicial);
    if (nombre) return { nombre };
    if (this.uno("SELECT 1 FROM codigos_usados WHERE huella = ?", huella)) return mal("Ese código ya se usó. Si registraste este celular, tocá Entrar.", 403);
    this.sql.exec("INSERT INTO fallos (cuando) VALUES (?)", Date.now());
    return { ...mal("El código no es válido o venció.", 403), motivo: "no coincide" };
  }
  registrar(codigo, inicial, llave, sesion, vence) {
    return this.ctx.storage.transactionSync(() => {
      const nombre = this.nombreDelCodigo(codigo, inicial);
      if (!nombre) return mal("El código no es válido, ya se usó o venció.", 403);
      if (this.llave(llave.id)) return mal("Ese dispositivo ya está registrado.");
      if (this.uno("SELECT COUNT(*) AS n FROM llaves").n >= 10) return mal("Hay demasiados dispositivos registrados.");
      this.sql.exec("DELETE FROM codigos WHERE huella = ?", codigo);
      this.sql.exec("INSERT OR IGNORE INTO codigos_usados (huella) VALUES (?)", codigo);
      this.sql.exec("INSERT INTO llaves (id, nombre, publica, contador, creada, usada) VALUES (?, ?, ?, ?, ?, ?)", llave.id, nombre, llave.publica, llave.contador, Date.now(), Date.now());
      return this.abrirSesion(sesion, vence, llave.id, llave.contador);
    });
  }
  llave(id) { return this.uno("SELECT id, publica, contador FROM llaves WHERE id = ?", id); }
  abrirSesion(huella, vence, llave, contador) {
    if (!this.llave(llave)) return mal("Este dispositivo no tiene acceso al panel.", 403);
    this.sql.exec("DELETE FROM sesiones WHERE vence < ?", Date.now());
    this.sql.exec("UPDATE llaves SET contador = ?, usada = ? WHERE id = ?", contador, Date.now(), llave);
    this.sql.exec("INSERT INTO sesiones (huella, llave, vence) VALUES (?, ?, ?)", huella, llave, vence);
    return { ok: true };
  }
  accesos() { return this.sql.exec("SELECT id, nombre, creada, usada FROM llaves ORDER BY creada").toArray(); }
  invitar(huella, nombre) {
    this.sql.exec("DELETE FROM codigos WHERE vence < ?", Date.now());
    if (this.uno("SELECT COUNT(*) AS n FROM codigos").n >= 10) return mal("Hay muchas invitaciones sin usar. Vencen solas en un día.");
    this.sql.exec("INSERT INTO codigos (huella, nombre, vence) VALUES (?, ?, ?)", huella, nombre, Date.now() + DIA);
    return { ok: true };
  }
  quitarAcceso(id, propio) {
    if (id === propio) return mal("No podés quitarte el acceso a vos.");
    this.sql.exec("DELETE FROM sesiones WHERE llave = ?", id);
    this.sql.exec("DELETE FROM llaves WHERE id = ?", id);
    return { ok: true };
  }

  // Conserva las últimas versiones y borra fotos que ninguna de ellas usa (con un día de gracia).
  limpiar() {
    this.sql.exec("DELETE FROM versiones WHERE id NOT IN (SELECT id FROM versiones ORDER BY id DESC LIMIT ?)", VERSIONES);
    const usadas = new Set(this.sql.exec("SELECT datos FROM versiones").toArray().flatMap((v) => fotosDe(JSON.parse(v.datos))));
    for (const { id } of this.sql.exec("SELECT id FROM fotos WHERE creada < ?", Date.now() - DIA).toArray()) {
      if (!usadas.has(id)) this.sql.exec("DELETE FROM fotos WHERE id = ?", id);
    }
  }
}
