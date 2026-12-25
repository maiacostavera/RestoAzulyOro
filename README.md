# Azul & Oro Restobar

Menú con pedidos por WhatsApp y panel privado para administrarlo. Dos proyectos de Cloudflare en este repositorio:

| | Sitio público (`restoazulyoro`) | Panel (`restoazulyoro-admin`) |
|---|---|---|
| Código | `public/`, `src/` | `admin/`, `compartido/` |
| Deploy | `npx wrangler deploy` | `npx wrangler deploy -c admin/wrangler.jsonc` |
| Permisos | Lee la carta y avisa pedidos | Edita la carta; exige ingresar con llave de acceso |

- La base de datos (SQL, en un Durable Object) vive en el panel. El sitio público la lee por un canal interno.
- Se entra con el PIN o la huella del celular (passkey). Cada dispositivo se registra con un código de un solo uso.
- El primer código es el secreto `CODIGO_INICIAL` (16 letras o más), cargado en Cloudflare en `restoazulyoro-admin`. Si se pierden todos los accesos, se cambia por otro valor y vuelve a servir una vez.
- El resto de las personas entra con una invitación creada desde el panel.
- WhatsApp, dirección e Instagram: `public/datos.js`. Ahí está también la copia de respaldo del menú.
- Tests: `npm test`
