// ============================================================
//  CONFIGURA AQUÍ la URL de tu Apps Script (la que te da Google
//  al desplegar el código de apps-script.gs como aplicación web).
//  Ejemplo: "https://script.google.com/macros/s/AKfyc.../exec"
// ============================================================
const URL_APPS_SCRIPT = "https://script.google.com/macros/s/AKfycbwasJW-sq7WGFoVlsiumERCuY6vg5MOQbLYMbHqcac3GQFBMnNvKu6bFk1Ro7ESnepF/exec";
// ============================================================
//  HORA DE APERTURA de las reservas (hora de Venezuela, -04:00).
//  Ejemplo: "2026-12-06T19:00:00-04:00" = 6 de diciembre, 7:00 p. m.
//  Déjala VACÍA ("") si quieres las reservas abiertas desde ya.
//  Pon la MISMA fecha en apps-script.gs, en FECHA_APERTURA.
// ============================================================
const APERTURA_ISO = "2026-12-05T16:00:00-04:00";
// ============================================================
// ============================================================

async function consultarCupos() {
  const resp = await fetch(URL_APPS_SCRIPT + "?accion=cupos");
  const datos = await resp.json();
  return datos.restantes;
}

async function enviarDatos(payload) {
  await fetch(URL_APPS_SCRIPT, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
}

// ---------- Página de reserva ----------
const btnReservar = document.getElementById("btn-reservar");
if (btnReservar) {
  const form = document.getElementById("form-reserva");
  const numCupos = document.getElementById("cupos-num");
  const bloqueAgotado = document.getElementById("agotado");

  const bloqueApertura = document.getElementById("apertura");
  const aperturaFecha = document.getElementById("apertura-fecha");
  const cuentaRegresiva = document.getElementById("cuenta-regresiva");
  const fechaApertura = APERTURA_ISO ? new Date(APERTURA_ISO) : null;
  let reservasAbiertas = !fechaApertura;

  function formatoFecha(f) {
    return f.toLocaleString("es-VE", {
      timeZone: "America/Caracas",
      weekday: "long", day: "numeric", month: "long",
      hour: "numeric", minute: "2-digit", hour12: true
    });
  }

  function actualizarApertura() {
    if (!fechaApertura) return true;
    const ahora = new Date();
    if (ahora >= fechaApertura) {
      if (!reservasAbiertas) {
        reservasAbiertas = true;
        bloqueApertura.classList.add("oculto");
        btnReservar.disabled = false;
        btnReservar.textContent = "Reservar mi prueba";
      }
      return true;
    }
    reservasAbiertas = false;
    aperturaFecha.textContent = formatoFecha(fechaApertura);
    bloqueApertura.classList.remove("oculto");
    btnReservar.disabled = true;
    btnReservar.textContent = "Aún no abre";
    form.classList.add("oculto");
    const falta = fechaApertura - ahora;
    const d = Math.floor(falta / 86400000);
    const h = Math.floor((falta % 86400000) / 3600000);
    const m = Math.floor((falta % 3600000) / 60000);
    const s = Math.floor((falta % 60000) / 1000);
    const cdH = document.getElementById("cd-h");
    const cdM = document.getElementById("cd-m");
    const cdS = document.getElementById("cd-s");
    if (cdH) cdH.textContent = String(h + d * 24).padStart(2, "0");
    if (cdM) cdM.textContent = String(m).padStart(2, "0");
    if (cdS) cdS.textContent = String(s).padStart(2, "0");
    cuentaRegresiva.textContent = d > 0 ? "Faltan " + d + (d === 1 ? " día" : " días") : "";
    return false;
  }

  if (fechaApertura) {
    actualizarApertura();
    setInterval(actualizarApertura, 1000);
  }

  function mostrarAgotado() {
    // Sin cupos: el botón de reserva se ELIMINA, se ocultan el
    // contador, la lista de la prueba y la apertura, y queda solo
    // el mensaje bonito de agradecimiento.
    if (btnReservar) btnReservar.remove();
    form.classList.add("oculto");
    const cuposBox = document.getElementById("cupos-box");
    if (cuposBox) cuposBox.classList.add("oculto");
    const incluye = document.getElementById("incluye");
    if (incluye) incluye.classList.add("oculto");
    if (bloqueApertura) bloqueApertura.classList.add("oculto");
    bloqueAgotado.classList.remove("oculto");
    bloqueAgotado.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // Al cargar, preguntar cuántos cupos quedan de verdad
  consultarCupos()
    .then((restantes) => {
      if (restantes <= 0) mostrarAgotado();
      else numCupos.textContent = restantes;
    })
    .catch(() => { /* si falla la consulta, se deja el 8 inicial */ });

  btnReservar.addEventListener("click", () => {
    if (!actualizarApertura()) return;
    form.classList.remove("oculto");
    btnReservar.classList.add("oculto");
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombre = document.getElementById("nombre").value.trim();
    const telefono = document.getElementById("telefono").value.trim();
    const direccion = document.getElementById("direccion").value.trim();
    const correo = document.getElementById("correo").value.trim();
    const error = document.getElementById("error");
    const correoOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);

    if (!nombre || !telefono || !direccion || !correoOk) {
      error.textContent = "Revisa los campos: falta algo o hay un dato incompleto.";
      error.classList.remove("oculto");
      return;
    }
    error.classList.add("oculto");

    if (!actualizarApertura()) {
      error.textContent = "Las reservas todavía no abren. Espera la hora de apertura. ⏰";
      error.classList.remove("oculto");
      return;
    }
    const boton = form.querySelector("button[type=submit]");
    boton.disabled = true;
    boton.textContent = "Enviando…";
    try {
      // Revisar cupos justo antes de enviar, por si se llenaron
      const restantes = await consultarCupos();
      if (restantes <= 0) { mostrarAgotado(); return; }

      await enviarDatos({
        tipo: "reserva",
        nombre: nombre,
        telefono: telefono,
        direccion: direccion,
        correo: correo
      });

      // Confirmar contra el contador real
      const despues = await consultarCupos().catch(() => null);
      form.classList.add("oculto");
      if (despues !== null && despues < restantes) numCupos.textContent = despues;
      if (despues !== null && despues <= 0 && despues >= restantes) {
        mostrarAgotado();
        return;
      }
      const gracias = document.getElementById("gracias");
      gracias.classList.remove("oculto");
      gracias.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      boton.disabled = false;
      boton.textContent = "Confirmar reserva";
      error.textContent = "No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.";
      error.classList.remove("oculto");
    }
  });
}

// ---------- Página de feedback ----------
const formFeedback = document.getElementById("form-feedback");
if (formFeedback) {
  formFeedback.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pan = document.getElementById("f-pan").value;
    const ponche = document.getElementById("f-ponche").value;
    const gusto = document.getElementById("f-gusto").value.trim();
    const mejora = document.getElementById("f-mejora").value.trim();
    const compra = document.getElementById("f-compra").value;
    const error = document.getElementById("f-error");

    if (!pan || !ponche || !compra) {
      error.textContent = "Revisa los campos: falta algo por responder.";
      error.classList.remove("oculto");
      return;
    }
    error.classList.add("oculto");

    const boton = formFeedback.querySelector("button[type=submit]");
    boton.disabled = true;
    boton.textContent = "Enviando…";
    try {
      await enviarDatos({
        tipo: "feedback",
        pan: pan,
        ponche: ponche,
        gusto: gusto,
        mejora: mejora,
        compra: compra
      });
      formFeedback.classList.add("oculto");
      const gracias = document.getElementById("f-gracias");
      gracias.classList.remove("oculto");
      gracias.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      boton.disabled = false;
      boton.textContent = "Enviar mi opinión";
      error.textContent = "No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.";
      error.classList.remove("oculto");
    }
  });
}
