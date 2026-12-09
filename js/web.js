/* Pablo Martín · IAestudios — comportamiento de la página.
   Sin dependencias. Si este archivo no carga, todo sigue funcionando
   con enlaces normales y el contenido se ve completo. */
(function () {
  "use strict";

  var WHATSAPP = "34657534264"; // Número con prefijo 34, sin espacios ni «+»
  var reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var punteroFino = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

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

  /* ---------- Aparición al hacer scroll (una sola vez) ---------- */
  var observables = document.querySelectorAll(".revela, .pasos, .retrato, .trabajo");
  function marcarVisto(el) {
    el.classList.add("visto");
    if (!el.classList.contains("revela")) return;
    // Al terminar la entrada, el elemento recupera sus transiciones propias (hover, pulsación)
    var i = parseFloat(getComputedStyle(el).getPropertyValue("--i")) || 0;
    setTimeout(function () { el.classList.remove("revela"); }, 760 + i * 60);
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (en.isIntersecting) { marcarVisto(en.target); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    observables.forEach(function (el) { io.observe(el); });
  } else {
    observables.forEach(marcarVisto);
  }

  /* ---------- Portada: tres ejemplos, antes y después ---------- */
  var demo = document.querySelector(".demo");
  // Ámbito propio: los nombres (mostrar, parar…) no chocan con los carruseles
  if (demo) (function () {
    var casos = [].slice.call(demo.querySelectorAll(".caso"));
    var pestanas = [].slice.call(demo.querySelectorAll(".demo-pestana"));
    var escena = demo.querySelector(".demo-escena");
    var actual = 0, tocado = false, relojes = [], animNum = null;

    var cuenta = function (caso) { return caso.querySelector("[data-cuenta]"); };
    var escribir = function (el, v) { el.textContent = Math.round(v) + (el.getAttribute("data-sufijo") || ""); };

    var contar = function (caso, haciaDespues) {
      var el = cuenta(caso); if (!el) return;
      var a = +el.getAttribute("data-antes"), b = +el.getAttribute("data-despues");
      var desde = haciaDespues ? a : b, hasta = haciaDespues ? b : a;
      if (animNum) cancelAnimationFrame(animNum);
      if (reducido) { escribir(el, hasta); return; }
      var t0 = performance.now(), dur = 700;
      var paso = function (t) {
        var p = Math.min(1, (t - t0) / dur);
        var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; // entrada y salida suaves
        escribir(el, desde + (hasta - desde) * e);
        if (p < 1) animNum = requestAnimationFrame(paso);
      };
      animNum = requestAnimationFrame(paso);
    };

    var poner = function (caso, estado) {
      if (caso.getAttribute("data-estado") === estado) return;
      caso.setAttribute("data-estado", estado);
      caso.querySelectorAll("[data-ver]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-ver") === estado));
      });
      contar(caso, estado === "despues");
    };

    var mostrar = function (i, foco) {
      actual = i;
      casos.forEach(function (c, j) {
        var si = j === i;
        c.classList.toggle("activo", si);
        if (si) { c.removeAttribute("aria-hidden"); c.inert = false; }
        else { c.setAttribute("aria-hidden", "true"); c.inert = true; }
        // Al volver a un ejemplo, empieza otra vez en «antes»
        if (si && c.getAttribute("data-estado") !== "antes") {
          c.setAttribute("data-estado", "antes");
          c.querySelectorAll("[data-ver]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-ver") === "antes")); });
          var el = cuenta(c); if (el) escribir(el, +el.getAttribute("data-antes"));
        }
      });
      pestanas.forEach(function (p, j) {
        p.setAttribute("aria-selected", String(j === i));
        p.tabIndex = j === i ? 0 : -1;
      });
      if (foco) pestanas[i].focus();
    };

    var parar = function () {
      tocado = true;
      relojes.forEach(clearTimeout); relojes = [];
      demo.classList.remove("corriendo");
    };

    casos.forEach(function (c) {
      c.querySelectorAll("[data-ver]").forEach(function (b) {
        b.addEventListener("click", function () { parar(); poner(c, b.getAttribute("data-ver")); });
      });
    });

    pestanas.forEach(function (p, i) {
      p.addEventListener("click", function () { parar(); mostrar(i); });
      p.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault(); parar();
        mostrar((i + d + pestanas.length) % pestanas.length, true);
      });
    });

    // Recorrido automático, una sola vez: antes → después en cada ejemplo.
    // Se para en cuanto alguien toca la demo o deja de verse.
    var visible = function () {
      var r = demo.getBoundingClientRect();
      return r.top < window.innerHeight && r.bottom > 0 && !document.hidden;
    };
    var arrancarBarra = function (ms) {
      demo.style.setProperty("--dur", ms + "ms");
      demo.classList.remove("corriendo");
      void demo.offsetWidth; // reinicia la animación de la barra
      demo.classList.add("corriendo");
    };
    var en = function (ms, fn) { relojes.push(setTimeout(function () { if (tocado) return; if (!visible()) { parar(); return; } fn(); }, ms)); };

    if (!reducido && casos.length) {
      var ANTES = 1700, DESPUES = 2900, t = 0;
      casos.forEach(function (c, i) {
        en(t, function () { if (i) mostrar(i); arrancarBarra(ANTES + DESPUES); });
        en(t + ANTES, function () { poner(c, "despues"); });
        t += ANTES + DESPUES;
      });
      en(t, function () { demo.classList.remove("corriendo"); });
      demo.addEventListener("pointerdown", parar);
    }

    // Inclinación leve siguiendo al puntero (solo ratón, decorativa)
    if (punteroFino && !reducido && escena) {
      demo.addEventListener("pointermove", function (e) {
        var r = demo.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        escena.style.transform = "rotateY(" + (x * 7).toFixed(2) + "deg) rotateX(" + (-y * 6).toFixed(2) + "deg)";
      });
      demo.addEventListener("pointerleave", function () { escena.style.transform = ""; });
    }
  })();

  /* ---------- Trabajos: el flujo de vídeos solo se mueve cuando se ve ---------- */
  document.querySelectorAll("svg.flujo").forEach(function (svg) {
    if (!svg.pauseAnimations) return;
    svg.pauseAnimations();
    if (reducido || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) svg.unpauseAnimations(); else svg.pauseAnimations(); });
    }, { threshold: 0.3 }).observe(svg);
  });

  /* ---------- Trabajos: luz que sigue al puntero ---------- */
  if (punteroFino) {
    document.querySelectorAll(".trabajo").forEach(function (t) {
      t.addEventListener("pointermove", function (e) {
        var r = t.getBoundingClientRect();
        t.style.setProperty("--mx", (e.clientX - r.left) + "px");
        t.style.setProperty("--my", (e.clientY - r.top) + "px");
      });
    });
  }

  /* ---------- Servicios: carrusel tipo reel ---------- */
  var carrusel = null;
  var reel = document.querySelector(".reel");
  if (reel) {
    var pista = reel.querySelector(".reel-pista");
    var items = Array.prototype.slice.call(pista.querySelectorAll(".reel-item"));
    var barras = Array.prototype.slice.call(reel.querySelectorAll(".reel-barra"));
    var flechas = reel.querySelectorAll(".reel-flecha");
    var actual = 0;
    var navegando = null;
    var autoplay = !reducido;

    var maxScroll = function () { return pista.scrollWidth - pista.clientWidth; };
    var marcar = function (i) {
      actual = i;
      barras.forEach(function (b, n) {
        b.classList.toggle("pasada", n < i);
        b.classList.remove("activa");
        b.removeAttribute("aria-current");
      });
      void barras[i].offsetWidth; // reinicia el relleno de la barra
      barras[i].classList.add("activa");
      barras[i].setAttribute("aria-current", "true");
      reel.classList.toggle("al-final", pista.scrollLeft >= maxScroll() - 4 || i === items.length - 1);
    };
    var ir = function (i) {
      i = (i + items.length) % items.length;
      clearTimeout(navegando);
      navegando = setTimeout(function () { navegando = null; }, 700);
      pista.scrollTo({ left: Math.min(items[i].offsetLeft - items[0].offsetLeft, maxScroll()), behavior: reducido ? "auto" : "smooth" });
      marcar(i);
    };
    // Si la persona toca el carrusel, deja de pasar solo
    var parar = function () {
      if (!autoplay) return;
      autoplay = false;
      reel.classList.remove("corriendo", "pausado");
      marcar(actual);
    };

    pista.addEventListener("scroll", function () {
      if (navegando) return;
      var x = pista.scrollLeft, mejor = 0, dist = Infinity;
      items.forEach(function (it, n) {
        var d = Math.abs(it.offsetLeft - items[0].offsetLeft - x);
        if (d < dist) { dist = d; mejor = n; }
      });
      if (x >= maxScroll() - 4) mejor = items.length - 1;
      if (mejor !== actual) marcar(mejor);
      else reel.classList.toggle("al-final", x >= maxScroll() - 4);
    }, { passive: true });

    barras.forEach(function (b, n) { b.addEventListener("click", function () { parar(); ir(n); }); });
    flechas.forEach(function (f) {
      f.addEventListener("click", function () { parar(); ir(actual + Number(f.getAttribute("data-dir"))); });
    });
    ["pointerdown", "wheel", "keydown"].forEach(function (ev) { pista.addEventListener(ev, parar, { passive: true }); });

    // Paso automático: cuando la barra activa se llena, pasa al siguiente
    reel.addEventListener("animationend", function (e) {
      if (autoplay && e.target === barras[actual]) ir(actual + 1);
    });
    var pausar = function (si) { reel.classList.toggle("pausado", si); };
    reel.addEventListener("pointerenter", function () { pausar(true); });
    reel.addEventListener("pointerleave", function () { pausar(false); });
    reel.addEventListener("focusin", function () { pausar(true); });
    reel.addEventListener("focusout", function () { pausar(false); });
    if (autoplay && "IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        if (!autoplay) return;
        reel.classList.add("corriendo");
        pausar(!en[0].isIntersecting);
      }, { threshold: 0.5 }).observe(reel);
    }
    document.addEventListener("visibilitychange", function () { if (autoplay) pausar(document.hidden); });

    marcar(0);
    carrusel = {
      mostrar: function (id) {
        var n = items.findIndex(function (it) { return it.id === id; });
        if (n < 0) return;
        parar();
        ir(n);
      }
    };
  }

  /* ---------- Plataforma para mayores: mini reel de capturas ---------- */
  document.querySelectorAll(".mini-reel").forEach(function (mr) {
    var diapos = Array.prototype.slice.call(mr.querySelectorAll(".mr-diapo"));
    var pestanas = Array.prototype.slice.call(mr.querySelectorAll(".mr-pestanas button"));
    var pastilla = mr.querySelector(".mr-pastilla");
    var escenario = mr.querySelector(".mr-escenario");
    var texto = mr.querySelector(".mr-texto");
    var contador = mr.querySelector(".mr-contador");
    var barra = mr.querySelector(".mr-progreso i");
    var actual = 0;
    var auto = !reducido;
    var cambioTexto = null;

    var moverPastilla = function (b) {
      pastilla.style.width = b.offsetWidth + "px";
      pastilla.style.transform = "translateX(" + b.offsetLeft + "px)";
    };
    var mostrar = function (i) {
      i = (i + diapos.length) % diapos.length;
      if (i === actual && diapos[i].classList.contains("activa")) return reiniciar();
      diapos[actual].classList.remove("activa");
      diapos[i].classList.add("activa");
      actual = i;
      var grupo = diapos[i].getAttribute("data-grupo");
      pestanas.forEach(function (b) {
        var si = b.getAttribute("data-grupo") === grupo;
        b.setAttribute("aria-pressed", String(si));
        if (si) moverPastilla(b);
      });
      contador.textContent = (i + 1) + " / " + diapos.length;
      // El pie cambia con un fundido corto, a la vez que la imagen
      clearTimeout(cambioTexto);
      texto.classList.add("cambia");
      cambioTexto = setTimeout(function () {
        texto.textContent = diapos[i].getAttribute("data-pie");
        texto.classList.remove("cambia");
      }, 180);
      reiniciar();
    };
    var reiniciar = function () {
      barra.style.animation = "none";
      void barra.offsetWidth;
      barra.style.animation = "";
    };
    // Cualquier gesto de la persona detiene el paso automático
    var parar = function () {
      if (!auto) return;
      auto = false;
      mr.classList.remove("corriendo", "pausado");
    };

    barra.addEventListener("animationend", function () { if (auto) mostrar(actual + 1); });
    pestanas.forEach(function (b) {
      b.addEventListener("click", function () {
        parar();
        var g = b.getAttribute("data-grupo");
        mostrar(diapos.findIndex(function (d) { return d.getAttribute("data-grupo") === g; }));
      });
    });
    mr.querySelectorAll(".mr-flecha").forEach(function (f) {
      f.addEventListener("click", function () { parar(); mostrar(actual + Number(f.getAttribute("data-dir"))); });
    });
    escenario.addEventListener("click", function () { parar(); mostrar(actual + 1); });
    escenario.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault(); parar(); mostrar(actual + (e.key === "ArrowRight" ? 1 : -1));
      }
    });

    var pausar = function (si) { mr.classList.toggle("pausado", si); };
    mr.addEventListener("pointerenter", function () { pausar(true); });
    mr.addEventListener("pointerleave", function () { pausar(false); });
    mr.addEventListener("focusin", function () { pausar(true); });
    mr.addEventListener("focusout", function () { pausar(false); });
    document.addEventListener("visibilitychange", function () { if (auto) pausar(document.hidden); });
    if (auto && "IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        if (!auto) return;
        mr.classList.add("corriendo");
        pausar(!en[0].isIntersecting);
      }, { threshold: 0.6 }).observe(escenario);
    }

    moverPastilla(pestanas[0]);
    if (document.fonts) document.fonts.ready.then(function () { moverPastilla(pestanas.find(function (b) { return b.getAttribute("aria-pressed") === "true"; })); });
    window.addEventListener("resize", function () {
      var activa = pestanas.find(function (b) { return b.getAttribute("aria-pressed") === "true"; });
      if (activa) moverPastilla(activa);
    });
  });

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
        var texto = (p.querySelector(".txt") || p).textContent.trim().replace(/[«»]/g, "");
        p.setAttribute("aria-pressed", "true");
        rNombre.textContent = servicio.querySelector("h3").textContent;
        rLlevas.textContent = servicio.querySelector("[data-llevas]").textContent;
        rVer.setAttribute("href", "#" + servicio.id);
        rWa.setAttribute("href", enlaceWhatsApp("Hola, Pablo. Me pasa esto: " + texto + ". ¿Lo hablamos?"));

        // La respuesta se abre justo debajo de la opción elegida
        p.parentElement.appendChild(respuesta);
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

    // «Ver cómo lo hago»: resalta el servicio al llegar
    rVer.addEventListener("click", function (e) {
      var destino = document.querySelector(rVer.getAttribute("href"));
      if (!destino) return;
      if (carrusel) {
        // Baja a Servicios y deja el carrusel en ese servicio
        e.preventDefault();
        document.getElementById("servicios").scrollIntoView({ behavior: reducido ? "auto" : "smooth" });
        carrusel.mostrar(destino.id);
      }
      var tarjeta = destino.querySelector(".servicio") || destino;
      tarjeta.classList.add("marcado");
      setTimeout(function () { tarjeta.classList.remove("marcado"); }, 2200);
    });
  }

  /* ---------- Año del pie ---------- */
  var anio = document.querySelector("[data-anio]");
  if (anio) anio.textContent = new Date().getFullYear();
})();
