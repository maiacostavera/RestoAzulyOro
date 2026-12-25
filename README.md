# Azul & Oro Restobar

Menú con pedidos por WhatsApp y panel privado para administrarlo. Dos proyectos de Cloudflare en este repositorio:

| | Sitio público (`restoazulyoro`) | Panel (`restoazulyoro-admin`) |
|---|---|---|
| Código | `public/`, `src/` | `admin/`, `compartido/` |
| Deploy | `npx wrangler deploy` | `npx wrangler deploy -c admin/wrangler.jsonc` |
| Permisos | Solo lectura de la carta | Edita la carta; exige Cloudflare Access |

- La base de datos (SQL, en un Durable Object) vive en el panel. El sitio público la lee por un canal interno.
- Quién entra se define en Cloudflare Access, no en el código. Sin `ACCESS_EQUIPO` y `ACCESS_AUD` no entra nadie.
- WhatsApp, dirección e Instagram: `public/datos.js`. Ahí está también la copia de respaldo del menú.
- Tests: `npm test`
