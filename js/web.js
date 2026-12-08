/* Pablo Martín · IAestudios — comportamiento de la página.
   Sin dependencias. Si este archivo no carga, todo sigue funcionando
   con enlaces normales. */
(function () {
  "use strict";

  var WHATSAPP = "34657534264"; // Número con prefijo 34, sin espacios ni «+»

  function enlaceWhatsApp(texto) {
    return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(texto);
  }

  /* ---------- Menú del móvil ---------- */
  var botonMenu = document.querySelector(".boton-menu");
  var menu = document.getElementById("menu");
  if (botonMenu && menu) {
    var cerrar = function () {
      menu.classList.remove("abierto");
      botonMenu.setAttribute("aria-expanded", "false");
    };
    botonMenu.addEventListener("click", function () {
      var abierto = menu.classList.toggle("abierto");
      botonMenu.setAttribute("aria-expanded", String(abierto));
      if (abierto) { var primero = menu.querySelector("a"); if (primero) primero.focus(); }
    });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) cerrar(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("abierto")) { cerrar(); botonMenu.focus(); }
    });
    window.matchMedia("(min-width: 861px)").addEventListener("change", cerrar);
  }

  /* ---------- «¿Qué te pasa?»: elegir un problema ---------- */
  var problemas = document.querySelectorAll(".problema");
  var respuesta = document.getElementById("respuesta");
  if (problemas.length && respuesta) {
    var rNombre = respuesta.querySelector("[data-r-nombre]");
    var rLlevas = respuesta.querySelector("[data-r-llevas]");
    var rVer = respuesta.querySelector("[data-r-ver]");
    var rWa = respuesta.querySelector("[data-r-wa]");

    problemas.forEach(function (p) {
      p.setAttribute("role", "button");
      p.setAttribute("aria-pressed", "false");
      p.setAttribute("aria-controls", "respuesta");

      p.addEventListener("click", function (e) {
        e.preventDefault();
        var yaElegido = p.getAttribute("aria-pressed") === "true";
        problemas.forEach(function (q) { q.setAttribute("aria-pressed", "false"); });
        if (yaElegido) { respuesta.hidden = true; return; }

        var servicio = document.querySelector(p.getAttribute("href"));
        if (!servicio) return;
        p.setAttribute("aria-pressed", "true");
        rNombre.textContent = servicio.querySelector("h3").textContent;
        rLlevas.textContent = servicio.querySelector("[data-llevas]").textContent;
        rVer.setAttribute("href", "#" + servicio.id);
        rWa.setAttribute("href", enlaceWhatsApp("Hola, Pablo. Me pasa esto: " + p.textContent.trim().replace(/[«»]/g, "") + ". ¿Lo hablamos?"));

        respuesta.hidden = false;
        respuesta.classList.remove("nueva");
        void respuesta.offsetWidth; // reinicia la entrada suave
        respuesta.classList.add("nueva");
      });

      // Tecla espacio, como en un botón
      p.addEventListener("keydown", function (e) {
        if (e.key === " ") { e.preventDefault(); p.click(); }
      });
    });
  }

  /* ---------- Año del pie ---------- */
  var anio = document.querySelector("[data-anio]");
  if (anio) anio.textContent = new Date().getFullYear();
})();
