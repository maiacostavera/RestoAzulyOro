import { createRemoteJWKSet, jwtVerify } from "jose";

let claves, claveDe;
// Cloudflare Access ya filtra quién entra. Acá se comprueba de nuevo la firma,
// así nadie puede llegar al panel salteándose Access. Si falta configurar, no entra nadie.
export async function quienEs(request, env, juego) {
  if (!env.ACCESS_EQUIPO || !env.ACCESS_AUD) return { estado: 503 };
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return { estado: 403 };
  const equipo = env.ACCESS_EQUIPO.replace(/\/+$/, "");
  if (!juego && claveDe !== equipo) {
    claves = createRemoteJWKSet(new URL(`${equipo}/cdn-cgi/access/certs`));
    claveDe = equipo;
  }
  try {
    const { payload } = await jwtVerify(token, juego ?? claves, { issuer: equipo, audience: env.ACCESS_AUD, algorithms: ["RS256"], requiredClaims: ["exp"] });
    return typeof payload.email === "string" && payload.email ? { correo: payload.email } : { estado: 403 };
  } catch {
    return { estado: 403 };
  }
}
