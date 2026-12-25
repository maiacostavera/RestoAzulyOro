import { DurableObject } from "cloudflare:workers";
import { fotosDe } from "../../compartido/carta.js";
import { LOCAL, MENU } from "../../public/datos.js";
import { validarCarta } from "../../compartido/carta.js";

const VERSIONES = 50;
const DIA = 86_400_000;

// Base de datos SQL. Cada guardado es una versión nueva: así se puede volver atrás.
export class Base extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => {
      this.sql.exec("CREATE TABLE IF NOT EXISTS versiones (id INTEGER PRIMARY KEY AUTOINCREMENT, creada INTEGER NOT NULL, autor TEXT NOT NULL, datos TEXT NOT NULL)");
      this.sql.exec("CREATE TABLE IF NOT EXISTS fotos (id TEXT PRIMARY KEY, creada INTEGER NOT NULL, tipo TEXT NOT NULL, datos BLOB NOT NULL)");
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

  // Conserva las últimas versiones y borra fotos que ninguna de ellas usa (con un día de gracia).
  limpiar() {
    this.sql.exec("DELETE FROM versiones WHERE id NOT IN (SELECT id FROM versiones ORDER BY id DESC LIMIT ?)", VERSIONES);
    const usadas = new Set(this.sql.exec("SELECT datos FROM versiones").toArray().flatMap((v) => fotosDe(JSON.parse(v.datos))));
    for (const { id } of this.sql.exec("SELECT id FROM fotos WHERE creada < ?", Date.now() - DIA).toArray()) {
      if (!usadas.has(id)) this.sql.exec("DELETE FROM fotos WHERE id = ?", id);
    }
  }
}
