const $ = (id) => document.getElementById(id);
const aBytes = (t) => Uint8Array.from(atob(t.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
const aTexto = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

async function enviar(ruta, datos) {
  let r;
  try { r = await fetch(ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) }); } catch { throw new Error("No hay conexión. Probá de nuevo."); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "Algo falló. Probá de nuevo.");
  return d;
}
async function intentar(accion) {
  $("error").hidden = true;
  document.querySelectorAll("button").forEach((b) => { b.disabled = true; });
  try { await accion(); location.replace("/"); return; } catch (e) {
    $("error").textContent = e.name === "NotAllowedError" ? "Se canceló o se acabó el tiempo. Probá de nuevo." : e.name === "InvalidStateError" ? "Este celular ya está registrado. Tocá Entrar." : e.name === "NotSupportedError" ? "Activá un PIN de bloqueo en tu celular y probá de nuevo." : e.message;
    $("error").hidden = false;
  }
  document.querySelectorAll("button").forEach((b) => { b.disabled = false; });
}

$("entrar").addEventListener("click", () => intentar(async () => {
  const o = await enviar("/acceso/opciones-entrar", {});
  const c = await navigator.credentials.get({ publicKey: { ...o, challenge: aBytes(o.challenge), allowCredentials: [] } });
  await enviar("/acceso/entrar", {
    id: c.id, rawId: c.id, type: c.type, clientExtensionResults: {},
    response: { clientDataJSON: aTexto(c.response.clientDataJSON), authenticatorData: aTexto(c.response.authenticatorData), signature: aTexto(c.response.signature), userHandle: c.response.userHandle ? aTexto(c.response.userHandle) : undefined },
  });
}));
$("registro").addEventListener("submit", (ev) => {
  ev.preventDefault();
  intentar(async () => {
    const o = await enviar("/acceso/opciones-registrar", { codigo: $("codigo").value });
    const c = await navigator.credentials.create({ publicKey: { ...o, challenge: aBytes(o.challenge), user: { ...o.user, id: aBytes(o.user.id) }, excludeCredentials: [] } });
    await enviar("/acceso/registrar", {
      id: c.id, rawId: c.id, type: c.type, clientExtensionResults: {},
      response: { clientDataJSON: aTexto(c.response.clientDataJSON), attestationObject: aTexto(c.response.attestationObject) },
    });
  });
});

if (location.hash.length > 1) {
  $("codigo").value = decodeURIComponent(location.hash.slice(1));
  history.replaceState(null, "", "/entrar");
}
if (!window.PublicKeyCredential) {
  $("error").textContent = "Este navegador no permite ingresar con PIN. Abrí el enlace en Chrome o Safari.";
  $("error").hidden = false;
}
