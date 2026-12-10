/* Asistente de la web: burbuja de chat que habla con un Worker de Cloudflare.
   Las preguntas frecuentes se responden aquí mismo, con textos fijos y sin gastar IA.
   La conversación solo vive en esta pestaña: no se guarda en el navegador. */
(function () {
  "use strict";
  var guion = document.currentScript;
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var ENDPOINT = local ? "http://localhost:8787/chat" : (guion && guion.dataset.endpoint);
  if (!ENDPOINT) return;
  var BASE = ENDPOINT.replace(/\/chat$/, "");

  var TEL = "34657534264";
  var WA = "https://wa.me/" + TEL + "?text=" + encodeURIComponent("Hola, Pablo. Te escribo desde tu web: ");
  var SALUDO_DIAGNOSTICO = "Hola, Pablo. Vengo del asistente de tu web y me interesa el diagnóstico gratis de 30 minutos. ";
  function enlaceDiagnostico(resumen) {
    return "https://wa.me/" + TEL + "?text=" + encodeURIComponent(SALUDO_DIAGNOSTICO + (resumen || "Me dedico a: "));
  }
  var MARCA_CIERRE = "[[DIAGNOSTICO]]";

  var BIENVENIDA =
    "Hola 👋 Cuéntame con tus palabras qué tarea te quita más tiempo en tu negocio (facturas, Google, mensajes, papeleo...).\n" +
    "Estoy aquí para ayudarte a ordenar ideas y ver si una herramienta te puede ahorrar trabajo. ¿Por dónde empezamos?";

  /* ---------- Respuestas fijas (mismos textos que en el prompt del Worker) ---------- */
  var CIERRE = {
    id: "quiero_diagnostico",
    pregunta: "Quiero el diagnóstico gratis",
    cierre: true,
    respuesta:
      "¡Buena idea! El siguiente paso es el **diagnóstico gratis de 30 minutos** con Pablo:\n" +
      "• **Le enseñas cómo trabajas**, con tus palabras y sin tecnicismos.\n" +
      "• **Te dice qué 2 cosas cambiaría él** para ahorrarte trabajo.\n" +
      "• **Sin compromiso:** si luego seguís adelante, antes de empezar te dice por escrito qué hará y cuánto cuesta.\n" +
      "Pulsa el botón de abajo para escribirle por WhatsApp. El mensaje ya va empezado: revísalo, completa a qué te dedicas y qué tarea te quita más tiempo, y envíalo. Lo lee y te contesta él."
  };

  var FRECUENTES = [
    {
      id: "que_haces",
      pregunta: "¿Qué haces exactamente?",
      respuesta:
        "Te ayudo a quitar trabajo repetitivo y poner orden en tu día a día. En resumen, puedo echarte una mano con cinco cosas:\n" +
        "• **Google y web:** que te encuentren fácil y con tus datos bien puestos.\n" +
        "• **Gestión documental:** pasar facturas o albaranes a tu hoja de cálculo sin teclear.\n" +
        "• **Tareas repetitivas:** automatizar procesos que haces siempre igual.\n" +
        "• **Prototipos:** convertir una idea tuya en algo que puedas probar en pocos días.\n" +
        "• **Formación:** enseñarte a usar la IA con tus propios casos y sin tecnicismos.\n" +
        "¿Alguno de estos puntos te suena a lo que necesitas ahora mismo?"
    },
    {
      id: "facturas",
      pregunta: "Paso horas con facturas",
      respuesta:
        "Eso tiene arreglo. Los datos de tus facturas o albaranes se pueden extraer solos, aunque te lleguen en foto o en PDF, y pasar directos a tu hoja de cálculo:\n" +
        "• **Proveedor, fecha e importe**, cada uno en su columna.\n" +
        "• **Sin teclear** nada a mano.\n" +
        "• **Primero un prototipo** con tus propios documentos, que corregís juntos hasta que encaje con tu forma de trabajar.\n" +
        "¿Cómo te llegan ahora las facturas: en papel, en foto o por correo?"
    },
    {
      id: "google",
      pregunta: "No me encuentran en Google",
      respuesta:
        "Es más habitual de lo que parece, y muchas veces son detalles: un horario sin poner, el teléfono que no aparece, el pin del mapa en otra calle o un enlace roto. Lo que se hace es esto:\n" +
        "• **Revisión** de tu ficha de Google, el mapa, tu web y tus datos de contacto.\n" +
        "• **Lista de fallos** ordenada por importancia.\n" +
        "• **Todo puesto al día** y, si hace falta, una web o una carta sencillas que carguen rápido en el móvil.\n" +
        "Eso sí: no se prometen puestos en Google ni más clientes; lo que se asegura es que tus datos estén bien.\n" +
        "¿Tienes ya ficha de Google o habría que crearla?"
    },
    {
      id: "precio",
      pregunta: "¿Cuánto cuesta?",
      respuesta:
        "Depende de lo que necesites, por eso no hay precios en la web. Contarle tu problema a Pablo no cuesta nada, y el diagnóstico de 30 minutos es gratis. Si seguís adelante, antes de empezar te dice por escrito qué va a hacer y cuánto cuesta.\n" +
        "¿Qué tarea te gustaría quitarte de encima primero?"
    },
    {
      id: "datos",
      pregunta: "¿Qué pasa con mis datos?",
      respuesta:
        "Se usa solo la información que hace falta para tu encargo y no se publica nada tuyo sin tu permiso. Si conviene usar una herramienta de IA con tus datos, Pablo te dice antes cuál y lo decidís juntos.\n" +
        "Por eso, en este chat no hace falta que escribas datos personales. ¿Te preocupa algo en concreto?"
    },
    {
      id: "informatica",
      pregunta: "¿Necesito saber informática?",
      respuesta:
        "No. La idea es que la herramienta se adapte a ti, no al revés. Te lo explican con tus casos y con tus palabras, y te quedas con guías sencillas para no depender de nadie.\n" +
        "¿Qué herramientas usas ahora en tu día a día: papel, Excel, WhatsApp...?"
    },
    {
      id: "diagnostico",
      pregunta: "¿Cómo es el diagnóstico gratis?",
      respuesta: CIERRE.respuesta,
      cierre: true
    }
  ];
  var INICIALES = 3; // sugerencias que se ven al abrir

  var historial = [];
  var usadas = {};
  var ocupado = false;
  var contadoAbrir = false;

  // Contadores anónimos: solo el nombre del evento, nunca texto de la conversación.
  function evento(nombre) {
    try {
      fetch(BASE + "/evento", {
        method: "POST", keepalive: true,
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ e: nombre })
      }).catch(function () {});
    } catch (e) { /* nada */ }
  }

  function el(tag, clase, texto) {
    var n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  }

  var lanzador = el("button", "chat-lanzador");
  lanzador.type = "button";
  lanzador.setAttribute("aria-expanded", "false");
  lanzador.setAttribute("aria-controls", "chat-panel");
  lanzador.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z"/></svg><span>Pregúntame</span>';

  var panel = el("section", "chat-panel");
  panel.id = "chat-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Asistente de IAestudios");
  panel.hidden = true;

  var cab = el("header", "chat-cab");
  var titulo = el("div", "chat-titulo");
  titulo.appendChild(el("strong", "", "Asistente de IAestudios"));
  titulo.appendChild(el("small", "", "Responde con IA · Puede cometer errores"));
  var cerrar = el("button", "chat-cerrar");
  cerrar.type = "button";
  cerrar.setAttribute("aria-label", "Cerrar el chat");
  cerrar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  cab.appendChild(titulo);
  cab.appendChild(cerrar);

  var lista = el("div", "chat-lista");
  lista.setAttribute("role", "log");
  lista.setAttribute("aria-live", "polite");

  var chips = el("div", "chat-chips");

  var form = el("form", "chat-form");
  var campo = el("textarea", "chat-campo");
  campo.rows = 1;
  campo.maxLength = 600;
  campo.placeholder = "Escribe tu pregunta…";
  campo.setAttribute("aria-label", "Tu pregunta");
  var mandar = el("button", "chat-enviar");
  mandar.type = "submit";
  mandar.setAttribute("aria-label", "Enviar");
  mandar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  form.appendChild(campo);
  form.appendChild(mandar);

  var pie = el("p", "chat-pie");
  pie.appendChild(document.createTextNode("No escribas datos personales. "));
  var aWa = el("a", "", "Escribir a Pablo por WhatsApp");
  aWa.href = WA; aWa.target = "_blank"; aWa.rel = "noopener";
  aWa.addEventListener("click", function () { evento("clic_whatsapp_pie"); });
  pie.appendChild(aWa);

  panel.appendChild(cab);
  panel.appendChild(lista);
  panel.appendChild(chips);
  panel.appendChild(form);
  panel.appendChild(pie);
  document.body.appendChild(panel);
  document.body.appendChild(lanzador);

  burbuja("assistant", BIENVENIDA);
  pintarChips();

  // Texto del bot: solo admite **negrita**; todo lo demás va como texto (sin HTML).
  function pintar(nodo, texto) {
    nodo.textContent = "";
    String(texto).replace(/\r/g, "").split(/\*\*(.+?)\*\*/g).forEach(function (trozo, i) {
      if (!trozo) return;
      if (i % 2) nodo.appendChild(el("strong", "", trozo));
      else nodo.appendChild(document.createTextNode(trozo.replace(/^\s*[-*]\s+/gm, "• ")));
    });
  }

  function burbuja(rol, texto, extra) {
    var b = el("div", "chat-msg " + (rol === "user" ? "es-tuyo" : "es-bot") + (extra ? " " + extra : ""));
    if (rol === "user") b.textContent = texto; else pintar(b, texto);
    lista.appendChild(b);
    lista.scrollTop = lista.scrollHeight;
    return b;
  }

  // Botón final: abre WhatsApp con el saludo y, si la persona contó algo, un resumen que puede revisar.
  function botonDiagnostico() {
    evento("cierre");
    var a = el("a", "chat-cta");
    a.href = enlaceDiagnostico(""); a.target = "_blank"; a.rel = "noopener";
    a.addEventListener("click", function () { evento("clic_whatsapp"); });
    var preguntasFijas = FRECUENTES.map(function (f) { return f.pregunta; }).concat(CIERRE.pregunta);
    var contoAlgo = historial.some(function (m) { return m.role === "user" && preguntasFijas.indexOf(m.content) === -1; });
    if (contoAlgo) {
      fetch(BASE + "/resumen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensajes: historial.slice(-12) })
      })
        .then(function (r) { return r.json(); })
        .then(function (d) { if (d && d.resumen) a.href = enlaceDiagnostico(d.resumen); })
        .catch(function () {});
    }
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z"/></svg>';
    a.appendChild(document.createTextNode("Pedir diagnóstico por WhatsApp"));
    lista.appendChild(a);
    lista.scrollTop = lista.scrollHeight;
  }

  // Sugerencias: las frecuentes que aún no se han usado y, tras la primera respuesta, el cierre.
  function pintarChips() {
    chips.textContent = "";
    var opciones = [];
    if (historial.length && !usadas[CIERRE.pregunta]) opciones.push(CIERRE);
    FRECUENTES.forEach(function (f) {
      if (!usadas[f.pregunta] && !(f.cierre && usadas[CIERRE.pregunta])) opciones.push(f);
    });
    opciones.slice(0, INICIALES).forEach(function (f) {
      var b = el("button", "chat-chip", f.pregunta);
      b.type = "button";
      b.addEventListener("click", function () { responderFija(f); });
      chips.appendChild(b);
    });
    chips.hidden = !chips.childNodes.length;
  }

  function responderFija(f) {
    if (ocupado) return;
    usadas[f.pregunta] = true;
    evento("rapida_" + f.id);
    if (f.cierre) usadas[CIERRE.pregunta] = usadas["¿Cómo es el diagnóstico gratis?"] = true;
    burbuja("user", f.pregunta);
    burbuja("assistant", f.respuesta);
    historial.push({ role: "user", content: f.pregunta }, { role: "assistant", content: f.respuesta });
    if (f.cierre) botonDiagnostico();
    pintarChips();
  }

  // En el móvil, el teclado tapa la parte de abajo de la pantalla. La ventana se coloca
  // siempre en el hueco visible (visualViewport) para que el campo de texto quede a la vista.
  var movil = window.matchMedia("(max-width: 520px)");
  var tactil = window.matchMedia("(pointer: coarse)").matches;
  var vv = window.visualViewport;
  function encajar() {
    if (panel.hidden || !vv || !movil.matches) {
      panel.style.height = ""; panel.style.bottom = "";
      return;
    }
    var margen = 12;
    var debajo = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    panel.style.bottom = (debajo + margen) + "px";
    panel.style.height = Math.min(vv.height - margen * 2, 560) + "px";
    lista.scrollTop = lista.scrollHeight;
  }
  if (vv) {
    vv.addEventListener("resize", encajar);
    vv.addEventListener("scroll", encajar);
  }
  campo.addEventListener("focus", function () { setTimeout(encajar, 300); });

  function abrir() {
    if (!contadoAbrir) { contadoAbrir = true; evento("abrir"); }
    panel.hidden = false;
    encajar();
    requestAnimationFrame(function () { panel.classList.add("abierto"); });
    lanzador.setAttribute("aria-expanded", "true");
    lanzador.classList.add("oculto");
    // En pantallas táctiles no se abre el teclado solo: primero se lee la bienvenida.
    if (!tactil) campo.focus({ preventScroll: true });
  }
  function cerrarPanel() {
    panel.classList.remove("abierto");
    lanzador.setAttribute("aria-expanded", "false");
    lanzador.classList.remove("oculto");
    setTimeout(function () { if (!panel.classList.contains("abierto")) { panel.hidden = true; encajar(); } }, 200);
    if (!tactil) lanzador.focus({ preventScroll: true });
  }

  lanzador.addEventListener("click", abrir);
  cerrar.addEventListener("click", cerrarPanel);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) cerrarPanel();
  });
  campo.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });
  campo.addEventListener("input", function () {
    campo.style.height = "auto";
    campo.style.height = Math.min(campo.scrollHeight, 120) + "px";
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    enviar(campo.value);
  });

  function enviar(texto) {
    texto = (texto || "").trim();
    if (!texto || ocupado) return;
    ocupado = true;
    chips.hidden = true;
    campo.value = "";
    campo.style.height = "";
    burbuja("user", texto);
    historial.push({ role: "user", content: texto });
    var espera = burbuja("assistant", "Escribiendo…", "esperando");

    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensajes: historial.slice(-8) })
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) {
        var resp = d && d.respuesta ? d.respuesta : "Ahora mismo no puedo contestar. Escríbele a Pablo por WhatsApp.";
        var conCierre = resp.indexOf(MARCA_CIERRE) !== -1;
        resp = resp.split(MARCA_CIERRE).join("").trim();
        pintar(espera, resp);
        espera.classList.remove("esperando");
        historial.push({ role: "assistant", content: resp });
        if (conCierre) {
          usadas[CIERRE.pregunta] = usadas["¿Cómo es el diagnóstico gratis?"] = true;
          botonDiagnostico();
        }
      })
      .catch(function () {
        espera.textContent = "No he podido conectar. Escríbele a Pablo por WhatsApp y te contesta él.";
        espera.classList.remove("esperando");
        historial.pop();
      })
      .then(function () {
        ocupado = false;
        pintarChips();
        lista.scrollTop = lista.scrollHeight;
      });
  }
})();
