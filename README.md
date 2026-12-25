# Azul y Oro Restobar

Menú estático con pedidos por WhatsApp. Sin base de datos, dependencias de producción ni claves.

- **Datos, horarios y precios:** `public/datos.js` (el resumen de la portada está en `public/index.html`)
- **Probar en local:** `npm run dev`
- **Tests:** `npm test`
- **Publicar:** `npm run deploy` (pide iniciar sesión en Cloudflare), o conectar este repositorio en Cloudflare Workers con el comando de deploy `npx wrangler deploy`
- **Cabeceras de seguridad:** `public/_headers`
