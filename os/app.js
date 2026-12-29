/* JMH · OS — app para iPhone y iPad.
   No contiene direcciones ni claves: cada dispositivo se activa una vez con su código, que queda
   guardado solo en ese dispositivo. */
(function () {
  "use strict";
  var VERSION = "1.9";
  // El código de activación nunca debe viajar ni escribirse en una página sin cifrar
  if (location.protocol === "http:" && !/^(localhost|127\.)/.test(location.hostname)) { location.replace("https:" + location.href.slice(5)); return; }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var cuerpo = $("#cuerpo"), tabs = $("#tabs"), aviso = $("#aviso");

  // ── Almacenamiento local ────────────────────────────────────────────────
  var K = "jmhos.", codigoDado = "";
  function lee(k, d) { try { var v = localStorage.getItem(K + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function guarda(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function borra(k) { try { localStorage.removeItem(K + k); } catch (e) { /* nada */ } }
  function fechasArchivo() {
    var o = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k.indexOf(K + "arch.") === 0) o.push(k.slice((K + "arch.").length));
      }
    } catch (e) { /* nada */ }
    return o.sort().reverse();
  }

  var cfg = lee("cfg", null), hoyEd = lee("ed", null), recibido = lee("rec", 0), leidas = lee("leidas", {});
  var archEd = null, cargando = false, fallo = "";
  // Lecturas: lista y marcas en localStorage; los textos, en la caché del dispositivo (se leen sin conexión)
  var lec = lee("lec", []), lecCola = lee("lecq", {}), lecPos = lee("lecpos", {}), lecTxt = {}, lecHecho = {}, lecBaja = {}, lecFallo = "", lecAct = "", lecPintada = "", lecErr = {}, favCola = lee("lecfq", {}), lecVista = "pend", lecIA = lee("ia", false), resCurso = {}, resFallo = {}, cita = null;
  // Ideas resaltadas: id → {l lectura, t texto, p [[bloque, inicio, fin]…], u último cambio, x quitada}
  var subs = lee("subs", {}), subPend = lee("subp", {}), subRev = lee("subr", ""), subSel = null, subSalta = "", subDesde = "", subFallo = "", subXls = lee("subx", ""), pintaDespues = false;
  // Modo Kindle: tinta electrónica, sin animaciones y con botones para pasar página. Se activa con #kindle (el lanzador) o al reconocer el navegador.
  var mk = /^#kindle(?:=(.*))?$/.exec(location.hash);
  if (mk) { guarda("kindle", 1); try { codigoDado = decodeURIComponent(mk[1] || ""); } catch (e) { /* enlace mal copiado */ } history.replaceState(null, "", location.pathname + location.search); }
  if (/[?&]kindle\b/.test(location.search)) guarda("kindle", 1);
  var KINDLE = !!lee("kindle", 0) || /Kindle|X11; (?:U; )?Linux (?:armv7l|aarch64)/.test(navigator.userAgent), elige = null;
  if (KINDLE) {
    document.documentElement.classList.add("kindle");
    (function () { // navegadores antiguos: sin separación automática entre elementos en fila
      var d = document.createElement("div"); d.style.cssText = "display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden"; d.appendChild(document.createElement("i")); d.appendChild(document.createElement("i"));
      document.body.appendChild(d); if (d.scrollHeight !== 1) document.documentElement.classList.add("sin-gap"); document.body.removeChild(d);
    })();
  }
  aplicaTam(lee("tam", 1));

  // ── Utilidades ──────────────────────────────────────────────────────────
  function esc(s) { return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function dos(n) { return (n < 10 ? "0" : "") + n; }
  function num(i) { return dos(i + 1); }
  function hhmm(d) { return dos(d.getHours()) + ":" + dos(d.getMinutes()); }
  function iso(d) { return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate()); }
  function una(n, s, p) { return n + " " + (n === 1 ? s : p); }
  function ed() { return archEd || hoyEd || {}; }
  function historias(e) { return ((e.noticias || {}).historias) || []; }
  function fichas(e) { return ((e.registro || {}).matriz) || []; }
  function dias(e) { return ((e.agenda || {}).dias) || []; }
  function idHist(e, h) { return ((e.noticias || {}).fecha || e.fecha) + "|" + h.titulo; }
  var MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  var DIA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  function fechaLarga(f) { var p = f.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2], 12); return DIA[d.getDay()] + " " + d.getDate() + " de " + MES[d.getMonth()]; }
  function saludo() {
    var h = new Date().getHours(), n = String((hoyEd || {}).saludo || "").split(",")[1];
    return (h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches") + (n ? "," + n : "");
  }
  function aplicaTam(z) { document.documentElement.style.setProperty("--z", z); }

  var IC = {
    inicio: '<path d="M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8"/>',
    noticias: '<path d="M4 5h13v14H5.5A1.5 1.5 0 0 1 4 17.500zM17 9h3v8.500a1.500 1.500 0 0 1-3 0M7 9h7M7 12.500h7M7 16h4"/>',
    registro: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5z"/>',
    agenda: '<path d="M4 6h16v14H4zM4 10.500h16M8 3.500V7M16 3.500V7"/>',
    tablero: '<path d="M4 6.500l1.500 1.500L8 5M4 13l1.500 1.500L8 11.500M4 19.500 5.500 21 8 18M11.500 6.500H20M11.500 13H20M11.500 19.500H20"/>',
    ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    recarga: '<path d="M20 5v5h-5M4 19v-5h5M19 10a7.500 7.500 0 0 0-13.500-2M5 14a7.500 7.500 0 0 0 13.500 2"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    marcador: '<path d="M14.500 4.500 19.500 9.500 11 18H6v-5zM4 21h16"/>',
    volver: '<path d="M14.500 5 8 12l6.500 7"/>', sigue: '<path d="m9.500 5 6.500 7-6.500 7"/>',
    comparte: '<path d="M12 15V3.500M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>',
    baja: '<path d="M12 5v14M6.500 13.500 12 19l5.500-5.500"/>',
    circulo: '<circle cx="12" cy="12" r="8.500"/>', hecho: '<circle cx="12" cy="12" r="8.500"/><path d="m8.200 12.300 2.600 2.600 5-5.600"/>',
    estrella: '<path d="m12 3.800 2.550 5.170 5.700.83-4.120 4.020.97 5.680L12 16.820 6.900 19.500l.97-5.680L3.750 9.800l5.700-.83z"/>',
    lecturas: '<path d="M12 7v13M12 7c-1.500-1.500-4-2.300-8.500-2.300V17.700c4.500 0 7 .8 8.500 2.300 1.500-1.500 4-2.300 8.500-2.300V4.700C16 4.700 13.500 5.500 12 7z"/>', fuera: '<path d="M8 16 17 7M9.500 7H17v7.500"/>'
  };
  function ico(n, t) { t = t || 22; return '<svg viewBox="0 0 24 24" width="' + t + '" height="' + t + '" aria-hidden="true">' + IC[n] + "</svg>"; }

  function toast(txt, accion, fn) {
    aviso.innerHTML = "<span>" + esc(txt) + "</span>" + (accion ? "<button>" + esc(accion) + "</button>" : "<i></i>");
    if (accion) $("button", aviso).onclick = function () { aviso.className = ""; fn(); };
    aviso.className = "ver";
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { aviso.className = ""; }, accion ? 7000 : 3500);
  }

  // ── Conexión con el puente ──────────────────────────────────────────────
  // Código de activación: https://script.google.com/macros/s/…/exec?key=…
  function leeCodigo(t) {
    try {
      var u = new URL(String(t).replace(/\s+/g, "")), k = u.searchParams.get("key");
      if (u.protocol === "https:" && u.hostname === "script.google.com" && /^\/macros\/s\/[\w-]+\/exec$/.test(u.pathname) && k) return { u: u.origin + u.pathname, k: k };
    } catch (e) { /* no es una dirección */ }
    return null;
  }
  function pide(c, params, ms) {
    var u = new URL(c.u);
    u.searchParams.set("key", c.k);
    Object.keys(params).forEach(function (p) { u.searchParams.set(p, params[p]); });
    var ab = new AbortController(), t = setTimeout(function () { ab.abort(); }, ms || 40000);
    return fetch(u.href, { credentials: "omit", cache: "no-store", signal: ab.signal })
      .then(function (r) { if (!r.ok) throw new Error("El servidor respondió " + r.status + "."); return r.json(); })
      .then(function (j) { if (j && j.error) throw new Error(j.error); return j; })
      .catch(function (e) {
        if (e.name === "AbortError") throw new Error("Google tardó demasiado en responder.");
        if (e instanceof TypeError) throw new Error("Sin conexión a internet.");
        throw e;
      })
      .finally(function () { clearTimeout(t); });
  }
  function trae(c) {
    return pide(c, { action: "device" }).then(function (j) {
      if (!j || !j.fecha) throw new Error("La respuesta no contiene una edición.");
      return j;
    });
  }
  function recibe(j) {
    hoyEd = j; recibido = Date.now(); fallo = "";
    guarda("ed", j); guarda("rec", recibido);
    // Archivo: una edición por fecha de texto, hasta 45 días
    if (historias(j).length || fichas(j).length) {
      var f = j.fecha_texto || j.fecha, slim = { fecha: f, noticias: j.noticias, registro: j.registro };
      var ok = guarda("arch." + f, slim), fs = fechasArchivo();
      while (fs.length > 45 || (!ok && fs.length > 1)) { borra("arch." + fs.pop()); if (!ok) ok = guarda("arch." + f, slim); }
    }
  }
  // Qué trajo la consulta frente a lo que ya estaba en pantalla
  function novedad(a, b) {
    var n = !!historias(b).length && JSON.stringify((a || {}).noticias) !== JSON.stringify(b.noticias);
    var r = !!fichas(b).length && JSON.stringify((a || {}).registro) !== JSON.stringify(b.registro);
    if (!n && !r && (b.avisos || []).length) return b.avisos.indexOf("origen") >= 0 ? "Agenda y tareas al día. Drive no respondió." : "Hay material nuevo que no pude leer.";
    return n && r ? "Noticias y Registro Oficial actualizados" : n ? "Noticias actualizadas" : r ? "Registro Oficial actualizado" : "Sin publicaciones nuevas. Agenda y tareas al día.";
  }
  var pedido = false;   // el usuario tocó el botón, aunque ya hubiera una consulta en curso
  function sincroniza(manual) {
    if (!cfg) return;
    if (manual) { pedido = true; if (archEd) { archEd = null; pinta(true); } }
    if (cargando) return;
    cargando = true; marcaCarga();
    var antes = hoyEd, nl = traeLecturas(); enviaIdeas();
    trae(cfg).then(function (j) {
      recibe(j);
      return nl.then(function (n) {
        var t = novedad(antes, j), l = n > 0 ? una(n, "lectura nueva", "lecturas nuevas") : "";
        if (pedido) toast(!l ? t : /^Sin public/.test(t) ? cap(l) : t + " · " + l);
      });
    }, function (e) {
      fallo = e.message;
      if (pedido) toast(e.message);
    }).then(function () { cargando = pedido = false; pinta(true); });
  }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  // ── Lecturas ────────────────────────────────────────────────────────────
  var CAJA = "jmh-lecturas";
  function urlTxt(x) { return new URL("_lectura/" + x.id + "/" + x.m, location.href.split("#")[0]).href; }
  function conCaja(fn) { try { return window.caches ? caches.open(CAJA).then(fn).catch(function () { return null; }) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } }
  // Marcas: leída y favorita. Se aplican al instante y viajan al puente cuando hay conexión.
  var MARCA = { leida: { q: lecCola, k: "lecq", si: "leida", no: "pendiente" }, fav: { q: favCola, k: "lecfq", si: "favorita", no: "nofavorita" } };
  function tiene(x, t) { return x.id in MARCA[t].q ? MARCA[t].q[x.id] : !!x[t]; }
  function esLeida(x) { return tiene(x, "leida"); }
  function esFav(x) { return tiene(x, "fav"); }
  function porId(id) { return lec.filter(function (x) { return x.id === id; })[0]; }
  function meta(x) { return x.meta || {}; }
  function tituloL(x) { return meta(x).titulo || x.nombre; }
  // Agrupadas por revista y edición (la más reciente primero); dentro, por su número
  function gruposL(xs) {
    var g = {};
    xs.forEach(function (x) { var k = [meta(x).medio, meta(x).edicion].filter(Boolean).join("|"); (g[k] = g[k] || { k: k, c: 0, xs: [] }).xs.push(x); g[k].c = Math.max(g[k].c, x.c || 0); });
    return Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.c - a.c; }).map(function (a) {
      a.xs.sort(function (p, q) { return (+meta(p).n || 999) - (+meta(q).n || 999) || (p.c || 0) - (q.c || 0) || tituloL(p).localeCompare(tituloL(q)); }); return a;
    });
  }
  function enOrden(xs) { return gruposL(xs).reduce(function (a, g) { return a.concat(g.xs); }, []); }
  // «fuera»: favorita cuyo documento ya no está en Drive; vive solo en este dispositivo
  function pendientes() { return enOrden(lec.filter(function (x) { return !esLeida(x) && !x.fuera; })); }
  function favoritas() { return enOrden(lec.filter(esFav)); }
  function leidasL() { return enOrden(lec.filter(function (x) { return esLeida(x) && !x.fuera; })); }
  function enVista() { return lecVista === "fav" ? favoritas() : lecVista === "leidas" ? leidasL() : pendientes(); }
  function idTxt(url) { var m = /_lectura\/([^/]+)\/([^/?#]+)$/.exec(url); return m ? m[1] : ""; }
  function guardaL() { guarda("lec", lec); }
  /** Actualiza la lista; devuelve cuántas lecturas pendientes son nuevas. Nunca falla: deja el motivo en lecFallo. */
  function traeLecturas() {
    var t0 = 0;
    return enviaCola().then(function () { t0 = Date.now(); return pide(cfg, { action: "lecturas" }); }).then(function (j) {
      if (!j || !Array.isArray(j.lecturas)) throw new Error("El puente todavía no incluye las lecturas.");
      var antes = {}, nuevas = 0;
      lec.forEach(function (x) { antes[x.id] = x; });
      lec = j.lecturas.map(function (x) {
        var a = antes[x.id];
        ["leida", "fav"].forEach(function (t) { var h = lecHecho[t + x.id]; if (h && h.t > t0) x[t] = h.v; });
        if (a) { x.meta = a.meta; x.ok = a.ok && a.m === x.m; }
        if (!a && !esLeida(x)) nuevas++;
        delete antes[x.id];
        return x;
      });
      // Las favoritas que salieron de la carpeta de Drive se conservan aquí
      Object.keys(antes).forEach(function (id) {
        var a = antes[id], h = lecHecho["fav" + id];
        if (Array.isArray(j.favoritas)) a.fav = h && h.t > t0 ? h.v : j.favoritas.indexOf(id) >= 0 ? a.fav || "1" : "";
        if (a.meta && esFav(a)) { a.fuera = true; lec.push(a); }
      });
      lecIA = !!j.ia; guarda("ia", lecIA);
      lecFallo = ""; guardaL();
      Object.keys(lecPos).forEach(function (id) { if (!porId(id)) delete lecPos[id]; });
      conCaja(function (c) { return c.keys().then(function (ks) { 
        // Se limpia lo que ya no hace falta. Una favorita conserva su copia hasta tener guardada la versión nueva.
        ks.forEach(function (q) {
          var x = porId(idTxt(q.url));
          if (!x || (urlTxt(x) !== q.url && (!esFav(x) || ks.some(function (z) { return z.url === urlTxt(x); })))) c.delete(q);
        });
      }); });
      bajaTextos();
      return nuevas;
    }).catch(function (e) { lecFallo = e.message; return 0; });
  }
  function aCaja(x, j) { return conCaja(function (c) { return c.put(urlTxt(x), new Response(JSON.stringify(j), { headers: { "Content-Type": "application/json" } })).then(function () { return true; }); }); }
  /** Resumen de tres ideas. Se genera una sola vez y queda guardado junto al texto, también sin conexión. */
  function suave() { return KINDLE || matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"; }
  function quitaCita() {
    document.querySelectorAll("article .marca").forEach(function (e) { e.classList.remove("marca"); });
    document.querySelectorAll("article mark").forEach(function (m) { var p = m.parentNode; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize(); });
  }
  /** Marca la frase exacta dentro de su párrafo. Compara sin mayúsculas, comillas ni espacios dobles, igual que el puente. */
  function muestraCita(mueve) {
    quitaCita();
    var el = cita && cita.id === lecAct && document.getElementById("b" + cita.b); if (!el) return;
    var ns = [], txt = "", w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, BORRA = /[«»“”"'‘’…]/;
    while ((n = w.nextNode())) for (var i = 0; i < n.data.length; i++) {
      var c = n.data[i].toLowerCase(); if (BORRA.test(c)) continue;
      if (/\s/.test(c)) { if (/ $/.test(txt)) continue; c = " "; }
      for (var u = 0; u < c.length; u++) { txt += c[u]; ns.push([n, i]); }
    }
    var f = cita.f.toLowerCase().replace(/[«»“”"'‘’…]/g, "").replace(/\s+/g, " ").replace(/^[ .,;:]+|[ .,;:]+$/g, ""), k = f ? txt.indexOf(f) : -1, ms = [];
    el.classList.add("marca");
    if (k >= 0) {
      // Un trozo por nodo de texto, para no romper negritas ni cursivas
      var por = []; for (var z = k; z < k + f.length; z++) { var p = por[por.length - 1]; if (p && p[0] === ns[z][0]) p[2] = ns[z][1]; else por.push([ns[z][0], ns[z][1], ns[z][1]]); }
      por.reverse().forEach(function (t) { var g = document.createRange(), m = document.createElement("mark"); g.setStart(t[0], t[1]); g.setEnd(t[0], t[2] + 1); g.surroundContents(m); ms.unshift(m); });
    }
    if (mueve) (ms[0] || el).scrollIntoView({ behavior: suave(), block: ms[0] ? "center" : "start" });
  }
  function pideResumen(x) {
    var j = lecTxt[x.id]; if (!j || resCurso[x.id]) return;
    resCurso[x.id] = true; delete resFallo[x.id];
    pide(cfg, { action: "resumen", id: x.id }, 100000).then(function (k) {
      if (!k || !k.resumen || k.resumen.v !== 2) throw new Error("El resumen llegó incompleto.");
      if (k.resumen.m === x.m) { j.resumen = k.resumen; return aCaja(x, j); }
      throw new Error("El documento cambió en Drive. Sincroniza y vuelve a intentarlo.");
    }).catch(function (e) { resFallo[x.id] = e.message; }).then(function () { delete resCurso[x.id]; if (lecAct === x.id) pinta(true); });
    pinta(true);
  }
  /** Texto de una lectura: de la memoria, del dispositivo o del puente. */
  function texto(x) {
    if (lecTxt[x.id] && lecTxt[x.id].m === x.m && (x.ok || !esFav(x))) return Promise.resolve(lecTxt[x.id]);
    if (lecBaja[x.id]) return lecBaja[x.id];
    delete lecErr[x.id];
    return lecBaja[x.id] = conCaja(function (c) { return c.match(urlTxt(x)); }).then(function (r) { return r ? r.json() : null; }).then(function (j) {
      if (j) { x.ok = true; return j; }
      return pide(cfg, { action: "lectura", id: x.id }).then(function (j) {
        if (!j || !Array.isArray(j.bloques)) throw new Error("La lectura llegó incompleta.");
        x.m = j.m || x.m;
        return aCaja(x, j).then(function (ok) { x.ok = ok === true; return j; });
      }, function (e) {
        // Sin la versión nueva, sirve la copia anterior que siga en el dispositivo
        return conCaja(function (c) { return c.keys().then(function (ks) { var q = ks.filter(function (z) { return idTxt(z.url) === x.id; })[0]; return q ? c.match(q) : null; }); })
          .then(function (r) { if (!r) throw e; return r.json(); });
      });
    }).then(function (j) {
      j.m = x.m; lecTxt[x.id] = j;
      var y = porId(x.id);
      if (y) { y.m = x.m; y.ok = x.ok; y.meta = { titulo: j.titulo, autor: j.autor, bajada: j.bajada, medio: j.medio, edicion: j.edicion, n: j.n, dia: j.dia, tema: j.tema, min: Math.max(1, Math.round(j.palabras / 220)) }; guardaL(); }
      delete lecBaja[x.id]; return j;
    }).catch(function (e) { delete lecBaja[x.id]; lecErr[x.id] = e.message; throw e; });
  }
  /** Deja en el dispositivo todas las favoritas y las pendientes, de tres en tres. */
  function bajaTextos() {
    var cola = favoritas().concat(pendientes().filter(function (x) { return !esFav(x); })).filter(function (x) { return x.legible && !(lecTxt[x.id] && lecTxt[x.id].m === x.m && x.ok); });
    function sigue() { var x = cola.shift(); if (!x) return; return texto(x).then(function () { if (!lecAct || ancha()) pinta(true); }, function () { /* se reintenta al abrirla o al sincronizar */ }).then(sigue); }
    sigue(); sigue(); sigue();
  }
  /** Envía las marcas hechas sin conexión. Las que no salgan quedan en cola. */
  function enviaCola() {
    var todo = [];
    Object.keys(MARCA).forEach(function (t) {
      var M = MARCA[t];
      Object.keys(M.q).forEach(function (id) {
        var v = M.q[id];
        todo.push(pide(cfg, { action: v ? M.si : M.no, id: id }).then(function (j) {
          if (!j || j.ok !== true) return;
          var x = porId(id), f = v ? new Date().toISOString() : "";
          lecHecho[t + id] = { v: f, t: Date.now() };
          if (x) { x[t] = f; guardaL(); }
          if (M.q[id] === v) { delete M.q[id]; guarda(M.k, M.q); }
        }).catch(function () { /* queda en cola */ }));
      });
    });
    return Promise.all(todo);
  }
  function marcaL(id, v, callado) {
    var x = porId(id), r = ruta(); if (!x) return;
    lecCola[id] = v; guarda("lecq", lecCola);
    if (v) { delete lecPos[id]; guarda("lecpos", lecPos); }
    if (r.s === "lecturas" && r.id === id && v && lecVista === "pend") ir("lecturas", true); else pinta(true);
    if (!callado) toast((v ? "Leída: " : "Vuelve a pendientes: ") + tituloL(x), "Deshacer", function () { marcaL(id, !v, true); });
    enviaCola();
  }
  function marcaFav(id, v, callado) {
    var x = porId(id); if (!x) return;
    favCola[id] = v; guarda("lecfq", favCola);
    if (v) {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { /* nada */ });
      if (!callado) toast(x.ok ? "En favoritas. Queda guardada en este dispositivo." : "En favoritas. Descargándola en este dispositivo…");
      if (!x.ok) { delete lecTxt[id]; texto(x).then(function () { if (!x.ok) toast("No hay espacio para guardarla en este dispositivo."); pinta(true); }, function () { pinta(true); }); }
    } else if (!callado) toast(x.fuera ? "Quitada. Ya no está en Drive: se borrará de este dispositivo." : "Quitada de favoritas", "Deshacer", function () { marcaFav(id, true, true); });
    pinta(true);
    enviaCola();
  }

  // ── Ideas resaltadas ────────────────────────────────────────────────────
  function guardaSubs() {
    // Lo resaltado pesa más que el archivo de noticias: si falta espacio, se libera la edición más antigua
    while (!(guarda("subs", subs) && guarda("subp", subPend))) {
      var fs = fechasArchivo(); if (fs.length < 2) { toast("No hay espacio para guardar más ideas en este dispositivo."); return; }
      borra("arch." + fs.pop());
    }
  }
  function ideas(l) { return Object.keys(subs).map(function (k) { return subs[k]; }).filter(function (i) { return !i.x && (!l || i.l === l); }); }
  function ideasPorLectura(l) { return porLectura_(ideas(l)); }
  function datosIdea(i) { var x = porId(i.l), m = x && x.meta || {}; return { ti: x ? tituloL(x) : i.ti, au: m.autor || i.au, me: m.medio || i.me, ed: m.edicion || i.ed, te: m.tema || i.te }; }
  function filaNota(i) { var d = datosIdea(i); return { t: i.t, ti: d.ti, au: d.au, me: d.me, ed: d.ed, te: d.te, s: i.s, ot: i.ot, pg: i.pg, ur: i.ur, f: i.f }; }
  /** Título original y páginas, de la nota inicial o de la sección «Referencia del original». */
  function referencia(j) {
    var n = (j.notas || []).filter(function (x) { return /^Original en /.test(x); })[0], t = "", q;
    if (n) { q = n.split(" · ").slice(1); return { ot: q.slice(0, -1).join(" · ") || q[0] || "", pg: q.length > 1 ? q[q.length - 1].replace(/\.$/, "") : "" }; }
    (j.bloques || []).forEach(function (b, i) { if (b[0] === "e" && /^referencia/i.test(b[1]) && j.bloques[i + 1]) t = [].concat(j.bloques[i + 1][1]).map(function (z) { return typeof z === "string" ? z : z[0]; }).join(""); });
    t = t.split(/\s*Traducción no oficial/)[0];
    q = /^(.*?)\s*(P[áa]gs?\..*)$/.exec(t); if (!q) return { ot: "", pg: "" };
    return { ot: q[1].replace(/^.*?\d{4}\.\s*/, "").split(" · ")[0].replace(/\.$/, ""), pg: q[2].replace(/\.$/, "") };
  }
  function cambiaIdea(i) { subs[i.id] = i; subPend[i.id] = 1; guardaSubs(); clearTimeout(cambiaIdea.t); cambiaIdea.t = setTimeout(enviaIdeas, 1200); }
  function quitaIdea(id) { var a = subs[id]; if (!a || a.x) return null; cambiaIdea({ id: id, u: Math.max(Date.now(), a.u + 1), x: 1 }); return a; }
  function reponIdea(a) { var b = {}; Object.keys(a).forEach(function (k) { b[k] = a[k]; }); b.u = Math.max(Date.now(), ((subs[a.id] || a).u || 0) + 1); cambiaIdea(b); }
  /** Envía los cambios y recibe los de los otros dispositivos. Lo que no salga queda pendiente. */
  function enviaIdeas() {
    if (!cfg) return Promise.resolve();
    if (enviaIdeas.en) return enviaIdeas.en.then(function () { return Object.keys(subPend).length ? enviaIdeas() : null; });
    var ops = Object.keys(subPend).slice(0, 200).map(function (id) { return subs[id]; }).filter(Boolean), ab = new AbortController(), t = setTimeout(function () { ab.abort(); }, 40000), c = cfg;
    // text/plain evita la consulta previa del navegador, que Apps Script no admite. La clave viaja en el cuerpo.
    return enviaIdeas.en = fetch(c.u, { method: "POST", credentials: "omit", cache: "no-store", signal: ab.signal, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ key: c.k, action: "resaltados", rev: subRev, ops: ops }) })
      .then(function (q) { return q.json(); }).then(function (j) {
        if (!j || !j.ok) throw new Error(j && j.error || "Respuesta no válida.");
        if (cfg !== c) return;
        ops.forEach(function (o) { if (subs[o.id] === o) delete subPend[o.id]; });
        if (j.items) {
          var hay = {};
          j.items.forEach(function (i) { hay[i.id] = 1; var a = subs[i.id]; if (!a || i.u > a.u || (i.u === a.u && !subPend[i.id])) { subs[i.id] = i; delete subPend[i.id]; } });
          // Si el archivo de Drive se perdió, este dispositivo lo repone
          Object.keys(subs).forEach(function (id) { if (!hay[id]) { if (subs[id].x) { delete subs[id]; delete subPend[id]; } else subPend[id] = 1; } });
        }
        subRev = j.rev || ""; guarda("subr", subRev); if (/^https:\/\/[\w.-]+\.google\.com\//.test(j.excel || "")) { subXls = j.excel; guarda("subx", subXls); } subFallo = ""; guardaSubs();
        if (j.items && ["lecturas", "resaltados"].indexOf(ruta().s) >= 0) pinta(true);
      }).catch(function (e) { subFallo = e.message; }).then(function () { clearTimeout(t); enviaIdeas.en = null; });
  }

  // Posiciones: [bloque, inicio, fin] sobre el texto visible de cada párrafo.
  // Los párrafos del documento van de 0 en adelante; el título y la explicación de cada idea del resumen, en negativo (−6 a −1).
  function pasajes(ia) { return document.querySelectorAll(ia === undefined ? "article.lectura > [id^=b], #ideas [id^=b]" : ia ? "#ideas [id^=b]" : "article.lectura > [id^=b]"); }
  function deResumen(i) { return !!i.p[0] && i.p[0][0] < 0; }
  /** Fuente de lo resaltado en el resumen: deja claro que lo escribió Claude y avisa si lleva una cifra sin comprobar. */
  function fuenteResumen(p, t) {
    var k = resumenDe(lecTxt[lecAct]), ns = []; if (!k) return "Resumen de Claude";
    p.forEach(function (z) { var n = k.ideas.length + Math.floor(z[0] / 2); if (ns.indexOf(n) < 0) ns.push(n); });
    var du = ns.reduce(function (a, n) { return a.concat((k.ideas[n] || {}).d || []); }, []).filter(function (c, i, a) { return a.indexOf(c) === i && new RegExp("(^|[^\\d.,]|[^\\d][.,])" + c.replace(/[.,]/g, "\\$&") + "(?![.,]?\\d)").test(t); });
    ns = ns.map(function (n) { return n + 1; });
    return "Resumen de Claude · " + (ns.length > 1 ? "Ideas " + ns.slice(0, -1).join(", ") + " y " + ns[ns.length - 1] : "Idea " + ns[0]) + (du.length ? " · Cifra sin comprobar: " + du.join(", ") : "");
  }
  function nodosTexto(el) { var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, o = [], a = 0; while ((n = w.nextNode())) { o.push([n, a, a + n.data.length]); a += n.data.length; } return o; }
  function haySel() { var g = window.getSelection && getSelection(); return !!g && !g.isCollapsed && g.rangeCount > 0 && !!$("article.lectura") && $("article.lectura").contains(g.getRangeAt(0).commonAncestorContainer.nodeType === 1 ? g.getRangeAt(0).commonAncestorContainer : g.getRangeAt(0).commonAncestorContainer.parentNode); }
  function leeSel() {
    if (!haySel()) return null;
    var g = getSelection().getRangeAt(0), out = [], L = /[\p{L}\p{N}]/u;
    pasajes().forEach(function (el) {
      if (!g.intersectsNode(el)) return;
      var ns = nodosTexto(el), tx = el.textContent, a = 0, b = tx.length;
      function pos(nodo, off) {
        var q = document.createRange(); q.selectNodeContents(el);
        try { q.setEnd(nodo, off); } catch (e) { return 0; }
        return q.toString().length;
      }
      if (el.contains(g.startContainer)) a = pos(g.startContainer, g.startOffset);
      if (el.contains(g.endContainer)) b = pos(g.endContainer, g.endOffset);
      while (a < b && /\s/.test(tx[a])) a++;
      while (b > a && /\s/.test(tx[b - 1])) b--;
      if (b <= a || !ns.length) return;
      // Palabras completas
      while (a > 0 && L.test(tx[a]) && L.test(tx[a - 1])) a--;
      while (b < tx.length && L.test(tx[b - 1]) && L.test(tx[b])) b++;
      out.push([+el.id.slice(1), a, b]);
    });
    return out.length && lecAct ? { l: lecAct, p: out } : null;
  }
  function textoDe(p) { return p.map(function (z) { var e = document.getElementById("b" + z[0]); return e ? e.textContent.slice(z[1], z[2]).trim() : ""; }).filter(Boolean).join("\n"); }
  function toca(a, b) { return a.some(function (x) { return b.some(function (y) { return x[0] === y[0] && x[1] <= y[2] && y[1] <= x[2]; }); }); }
  function une(a, b) {
    var m = {}; a.concat(b).forEach(function (z) { var o = m[z[0]]; if (!o) m[z[0]] = z.slice(); else { o[1] = Math.min(o[1], z[1]); o[2] = Math.max(o[2], z[2]); } });
    return Object.keys(m).map(Number).sort(function (x, y) { return x - y; }).map(function (k) { return m[k]; });
  }
  function resalta() {
    var s = subSel, x = s && porId(s.l); if (!x || s.l !== lecAct) return;
    var m = meta(x), rf = referencia(lecTxt[s.l] || {}), hechas = [], q = [];
    // El texto es del autor y el resumen lo escribió Claude: si la selección cruza ambos, se guardan como dos ideas
    [s.p.filter(function (z) { return z[0] < 0; }), s.p.filter(function (z) { return z[0] >= 0; })].forEach(function (p) {
      if (!p.length) return;
      var antes = [], ia = p[0][0] < 0, sec = "";
      // Si toca otra idea ya resaltada, se unen en una sola
      for (var otra = true; otra;) { otra = false; ideas(s.l).forEach(function (i) { if (antes.indexOf(i) < 0 && toca(p, i.p)) { p = une(p, i.p); antes.push(i); otra = true; } }); }
      var t = textoDe(p), hoy = Date.now(); if (!t) return;
      if (ia) sec = fuenteResumen(p, t);
      else for (var k = p[0][0]; k >= 0; k--) { var h = document.getElementById("b" + k); if (h && /^H[23]$/.test(h.tagName)) { sec = h.textContent.trim(); if (h.tagName === "H3") sec = /^artículo$/i.test(sec) ? "" : cap(sec.toLowerCase()); break; } }
      q = q.concat(antes.map(function (i) { return quitaIdea(i.id); }).filter(Boolean));
      var n = { id: "r" + hoy.toString(36) + "-" + Math.random().toString(36).slice(2, 8), u: hoy, f: hoy, l: s.l, t: t, p: p, s: sec, ti: tituloL(x), au: m.autor || "", me: m.medio || "", ed: m.edicion || "", te: m.tema || "", ur: x.url || "", ot: rf.ot, pg: rf.pg };
      cambiaIdea(n); hechas.push(n);
    });
    if (!hechas.length) return;
    cierraSel(true);
    toast(hechas.length > 1 ? "Dos resaltados: uno del resumen y otro del texto" : q.length ? "Ideas unidas en un solo resaltado" : "Idea resaltada", "Deshacer", function () { hechas.forEach(function (n) { quitaIdea(n.id); }); q.forEach(reponIdea); pinta(true); });
  }
  var barraSel = document.createElement("button");
  barraSel.id = "resalta"; barraSel.innerHTML = ico("marcador", 20) + "<span>Resaltar</span>"; document.body.appendChild(barraSel);
  // En iPhone, tocar el botón puede soltar la selección antes del clic: se conserva la que había al tocar
  var selToque = null;
  barraSel.addEventListener("pointerdown", function (e) { selToque = subSel; e.preventDefault(); });
  barraSel.addEventListener("click", function (e) { e.stopPropagation(); subSel = subSel || selToque; selToque = null; resalta(); });
  function cierraSel(suelta) {
    if (suelta && window.getSelection) getSelection().removeAllRanges();
    subSel = null; elige = null; barraSel.className = ""; pintaDespues = false; pinta(true);
  }
  // ── Kindle ──────────────────────────────────────────────────────────────
  /** Resaltar con dos toques: primera y última palabra. Entre ambos se puede pasar de página. */
  function palabraEn(x, y) {
    var g = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null, n = g && g.startContainer, a, b, L = /[^\s]/;
    if (!n || n.nodeType !== 3) return null;
    a = b = Math.min(g.startOffset, n.data.length - 1);
    if (a < 0) return null;
    if (!L.test(n.data[a]) && a > 0) a = b = a - 1;
    if (!L.test(n.data[a])) return null;
    while (a > 0 && L.test(n.data[a - 1])) a--;
    while (b < n.data.length && L.test(n.data[b])) b++;
    return { n: n, a: a, b: b };
  }
  function tocaPalabra(ev) {
    var z = ev.target.closest("article.lectura [id^=b]"); if (!z || ev.target.closest("button")) return false;
    var p = palabraEn(ev.clientX, ev.clientY); if (!p) return true;
    var o = elige.n && document.contains(elige.n) ? elige : p, g = document.createRange(), q = document.createRange();
    if (o === p) elige = p;
    q.setStart(o.n, o.a);
    if (q.comparePoint(p.n, p.a) >= 0) { g.setStart(o.n, o.a); g.setEnd(p.n, p.b); } else { g.setStart(p.n, p.a); g.setEnd(o.n, o.b); }
    var s = getSelection(); s.removeAllRanges(); s.addRange(g);
    if (o === p) toast("Ahora toca la última palabra"); else aviso.className = "";
    return true;
  }
  if (KINDLE) {
    var pag = document.createElement("div"); pag.id = "pag"; pag.innerHTML = '<button data-p="-1">Subir</button><span></span><button data-p="1">Bajar</button>';
    document.body.appendChild(pag);
    var cuentaPag = function () {
      var h = document.scrollingElement, b = document.querySelector(".barra"), paso = Math.max(120, innerHeight - (cfg ? 104 : 46) - (b ? b.offsetHeight : 0) - 34);
      var tot = Math.max(1, Math.ceil((h.scrollHeight - innerHeight) / paso) + 1), ac = h.scrollTop + innerHeight >= h.scrollHeight - 4 ? tot : Math.min(tot, Math.floor(h.scrollTop / paso + 0.5) + 1);
      $("span", pag).textContent = ac + " de " + tot; pag.children[0].disabled = h.scrollTop < 4; pag.children[2].disabled = ac === tot; return paso;
    };
    pag.addEventListener("click", function (e) { e.stopPropagation(); var b = e.target.closest("button"); if (b) { scrollTo(0, document.scrollingElement.scrollTop + b.dataset.p * cuentaPag()); cuentaPag(); } });
    var relojPag; addEventListener("scroll", function () { clearTimeout(relojPag); relojPag = setTimeout(cuentaPag, 120); });
    addEventListener("resize", cuentaPag);
    new MutationObserver(function () { clearTimeout(relojPag); relojPag = setTimeout(cuentaPag, 60); }).observe(cuerpo, { childList: true });
  }
  var relojSel;
  document.addEventListener("selectionchange", function () {
    clearTimeout(relojSel);
    relojSel = setTimeout(function () {
      var s = leeSel();
      if (s) { subSel = s; aviso.className = ""; barraSel.className = "ver"; }
      else if (subSel) { subSel = null; barraSel.className = ""; if (pintaDespues) { pintaDespues = false; pinta(true); } }
    }, 180);
  });
  /** Dibuja los resaltados de la lectura abierta. Si el documento cambió, busca de nuevo el texto. */
  function dibujaIdeas() {
    ideas(lecAct).forEach(function (i) {
      var p = i.p; if (textoDe(p) !== i.t) p = i.t.split("\n").map(function (t) {
        var r = null; pasajes(deResumen(i)).forEach(function (e) { var k = r ? -1 : e.textContent.indexOf(t); if (k >= 0) r = [+e.id.slice(1), k, k + t.length]; }); return r;
      }).filter(Boolean);
      p.forEach(function (z) {
        var el = document.getElementById("b" + z[0]); if (!el) return;
        nodosTexto(el).filter(function (n) { return n[1] < z[2] && n[2] > z[1] && n[0].data.trim(); }).reverse().forEach(function (n) {
          var g = document.createRange(), sp = document.createElement("span"); sp.className = "sub"; sp.dataset.idea = i.id;
          g.setStart(n[0], Math.max(0, z[1] - n[1])); g.setEnd(n[0], Math.min(n[0].data.length, z[2] - n[1])); g.surroundContents(sp);
        });
      });
    });
  }

  // ── Excel ───────────────────────────────────────────────────────────────
  /** Comprime sin compresión (método 0): suficiente para textos y sin depender de bibliotecas. */
  function zip(arch) {
    var T = [], en = new TextEncoder(), ps = [], cen = [], off = 0, d = new Date(), i, k, c;
    for (i = 0; i < 256; i++) { c = i; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[i] = c >>> 0; }
    var hora = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, dia = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
    function n(v, t) { var o = []; while (t--) { o.push(v & 255); v >>>= 8; } return o; }
    arch.forEach(function (a) {
      var nb = en.encode(a[0]), b = en.encode(a[1]), crc = 0xFFFFFFFF; for (var j = 0; j < b.length; j++) crc = T[(crc ^ b[j]) & 255] ^ (crc >>> 8); crc = (crc ^ 0xFFFFFFFF) >>> 0;
      var com = [].concat(n(20, 2), n(0x800, 2), n(0, 2), n(hora, 2), n(dia, 2), n(crc, 4), n(b.length, 4), n(b.length, 4), n(nb.length, 2), n(0, 2));
      ps.push(new Uint8Array([].concat(n(0x04034b50, 4), com)), nb, b);
      cen.push(new Uint8Array([].concat(n(0x02014b50, 4), n(20, 2), com, n(0, 2), n(0, 2), n(0, 2), n(0, 4), n(off, 4))), nb);
      off += 30 + nb.length + b.length;
    });
    var tc = cen.reduce(function (s, x) { return s + x.length; }, 0);
    return ps.concat(cen, [new Uint8Array([].concat(n(0x06054b50, 4), n(0, 2), n(0, 2), n(arch.length, 2), n(arch.length, 2), n(tc, 4), n(off, 4), n(0, 2)))]);
  }
  /** Partes de un .xlsx con una fila por idea. El mismo código corre en la app y en el puente.
   *  filas: [{t idea, ti lectura, au autoría, me publicación, ed edición, te tema, s sección, ot título original, pg páginas, ur enlace, f fecha en ms}] */
  function hojaNotas_(filas) {
    function esc(t) { return String(t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006/", CT = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
    var cols = [["N.º", 8], ["Idea resaltada", 78], ["Lectura", 36], ["Autoría", 30], ["Publicación", 25], ["Edición", 25], ["Tema", 26], ["Sección del texto", 32], ["Título original", 36], ["Páginas", 26], ["Documento", 18], ["Resaltada el", 18]];
    var CL = "ABCDEFGHIJKL", U = CL[cols.length - 1], ss = [], ix = {}, tot = 0, out = [], ligas = [], urls = [];
    function tx(t) { tot++; if (!(("k" + t) in ix)) { ix["k" + t] = ss.length; ss.push(t); } return ix["k" + t]; }
    function c(i, f, v, st) { v = String(v || "").slice(0, 32000); return v === "" ? '<c r="' + CL[i] + f + '" s="' + st + '"/>' : '<c r="' + CL[i] + f + '" s="' + st + '" t="s"><v>' + tx(v) + "</v></c>"; }
    out.push('<row r="1" ht="24" customHeight="1">' + cols.map(function (q, i) { return c(i, 1, q[0], 1); }).join("") + "</row>");
    filas.forEach(function (d, k) {
      var f = k + 2, dt = new Date(d.f), num = Math.round(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 864e5) + 25569, u = /^https:\/\/[\w.-]+\.google\.com\/[^\s"<>]*$/.test(d.ur || "") ? d.ur : "";
      function ln(t, w) { return String(t || "").split("\n").reduce(function (s, z) { return s + Math.max(1, Math.ceil(z.length / w)); }, 0); }
      // Alto estimado para que cada idea se lea completa sin ajustar la fila
      var alto = Math.max(ln(d.t, 80), ln(d.ti, 33), ln(d.au, 28), ln(d.s, 29), ln(d.ot, 33), ln(d.pg, 24), ln(d.te, 24));
      if (u) { var j = urls.indexOf(u); if (j < 0) { j = urls.length; urls.push(u); } ligas.push('<hyperlink ref="K' + f + '" r:id="rId' + (j + 1) + '" tooltip="Abrir el documento en Drive"/>'); }
      out.push('<row r="' + f + '" ht="' + Math.min(409, alto * 15.75 + 7) + '" customHeight="1"><c r="A' + f + '" s="4"><v>' + (k + 1) + "</v></c>" + c(1, f, d.t, 2) + [d.ti, d.au, d.me, d.ed, d.te, d.s, d.ot, d.pg].map(function (v, i) { return c(i + 2, f, v, 3); }).join("") + c(10, f, u ? "Abrir en Drive" : "", 6) + '<c r="L' + f + '" s="5"><v>' + num + "</v></c></row>");
    });
    var n = filas.length + 1, ref = "A1:" + U + n;
    function xf(fu, re, bo, nf, h, w) { return '<xf numFmtId="' + nf + '" fontId="' + fu + '" fillId="' + re + '" borderId="' + bo + '" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="' + h + '" vertical="' + (re ? "center" : "top") + '"' + (w ? ' wrapText="1"' : "") + "/></xf>"; }
    function fu(nm, z, co, b, s) { return "<font>" + (b ? "<b/>" : "") + (s ? "<u/>" : "") + '<sz val="' + z + '"/><color rgb="FF' + co + '"/><name val="' + nm + '"/></font>'; }
    var partes = [
      ["[Content_Types].xml", H + '<Types xmlns="' + P + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + CT + 'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + CT + 'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="' + CT + 'styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="' + CT + 'sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'],
      ["_rels/.rels", H + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="' + P + 'relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'],
      ["docProps/core.xml", H + '<cp:coreProperties xmlns:cp="' + P + 'metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Ideas resaltadas</dc:title><dc:creator>JMH · OS</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + new Date().toISOString().slice(0, 19) + "Z</dcterms:created></cp:coreProperties>"],
      ["xl/workbook.xml", H + '<workbook xmlns="' + M + '" xmlns:r="' + R + '"><sheets><sheet name="Ideas resaltadas" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'Ideas resaltadas\'!$A$1:$' + U + "$" + n + '</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">\'Ideas resaltadas\'!$1:$1</definedName></definedNames></workbook>'],
      ["xl/_rels/workbook.xml.rels", H + '<Relationships xmlns="' + P + 'relationships"><Relationship Id="rId1" Type="' + R + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + R + '/styles" Target="styles.xml"/><Relationship Id="rId3" Type="' + R + '/sharedStrings" Target="sharedStrings.xml"/></Relationships>'],
      ["xl/styles.xml", H + '<styleSheet xmlns="' + M + '"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="5">' + fu("Jost", 11, "0A0A0A") + fu("Courier New", 10, "FFFFFF", 1) + fu("Jost", 11, "59626D") + fu("Courier New", 10, "1D3FB5", 1) + fu("Jost", 11, "1D3FB5", 0, 1) + '</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0A0A0A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFD2D2CB"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' + xf(1, 2, 0, 0, "left") + xf(0, 0, 1, 0, "left", 1) + xf(2, 0, 1, 0, "left", 1) + xf(3, 0, 1, 0, "center") + xf(2, 0, 1, 164, "left") + xf(4, 0, 1, 0, "left") + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
      ["xl/worksheets/sheet1.xml", H + '<worksheet xmlns="' + M + '" xmlns:r="' + R + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="' + ref + '"/><sheetViews><sheetView showGridLines="0" tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' + cols.map(function (q, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + q[1] + '" customWidth="1"/>'; }).join("") + "</cols><sheetData>" + out.join("") + '</sheetData><autoFilter ref="' + ref + '"/>' + (ligas.length ? "<hyperlinks>" + ligas.join("") + "</hyperlinks>" : "") + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>'],
      ["xl/sharedStrings.xml", H + '<sst xmlns="' + M + '" count="' + tot + '" uniqueCount="' + ss.length + '">' + ss.map(function (t) { return '<si><t xml:space="preserve">' + esc(t) + "</t></si>"; }).join("") + "</sst>"]
    ];
    if (urls.length) partes.push(["xl/worksheets/_rels/sheet1.xml.rels", H + '<Relationships xmlns="' + P + 'relationships">' + urls.map(function (u, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/hyperlink" Target="' + esc(u) + '" TargetMode="External"/>'; }).join("") + "</Relationships>"]);
    return partes;
  }
  /** Por lectura (la resaltada más recientemente primero) y, dentro, en el orden del texto. */
  function porLectura_(xs) {
    var g = {};
    xs.forEach(function (i) { (g[i.l] = g[i.l] || { l: i.l, u: 0, xs: [] }).xs.push(i); g[i.l].u = Math.max(g[i.l].u, i.f); });
    return Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.u - a.u; }).map(function (a) {
      a.xs.sort(function (p, q) { return (p.p[0] || [1e9])[0] - (q.p[0] || [1e9])[0] || (p.p[0] || [0, 0])[1] - (q.p[0] || [0, 0])[1]; }); return a;
    });
  }
  function exporta(l) {
    var g = ideasPorLectura(l); if (!g.length) return;
    var TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", nom = "Ideas resaltadas" + (l ? " - " + datosIdea(g[0].xs[0]).ti.normalize("NFC").replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 60) : "") + " " + iso(new Date()) + ".xlsx";
    var b = new Blob(zip(hojaNotas_(g.reduce(function (a, k) { return a.concat(k.xs.map(filaNota)); }, []))), { type: TIPO }), a = null;
    try { a = new File([b], nom, { type: TIPO }); } catch (e) { /* navegador antiguo */ }
    if (a && navigator.canShare && matchMedia("(pointer:coarse)").matches && navigator.canShare({ files: [a] })) return navigator.share({ files: [a] }).catch(function (e) { if (e.name !== "AbortError") baja(b, nom); });
    baja(b, nom);
  }
  function baja(b, nom) { var u = URL.createObjectURL(b), k = document.createElement("a"); k.href = u; k.download = nom; document.body.appendChild(k); k.click(); k.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }

  function marcaCarga() { document.querySelectorAll("[data-a=sync]").forEach(function (b) { b.classList.toggle("gira", cargando); }); }

  function completa(id) {
    var g = ((hoyEd.tareas || {}).grupos) || [], copia = JSON.stringify(hoyEd), titulo = "";
    if (!navigator.onLine) return toast("Necesitas conexión para completar tareas.");
    g.forEach(function (x) { x.items = x.items.filter(function (t) { if (t.id === id) { titulo = t.titulo; return false; } return true; }); });
    hoyEd.tareas.grupos = g.filter(function (x) { return x.items.length; });
    pinta(true);
    var p = id.split("|");
    function deshaz() { hoyEd = JSON.parse(copia); pinta(true); }
    pide(cfg, { action: "complete", list: p[0], id: p[1] }).then(function () {
      toast("Completada: " + titulo, "Deshacer", function () {
        pide(cfg, { action: "reopen", list: p[0], id: p[1] }).then(function () { deshaz(); sincroniza(); toast("La tarea vuelve a estar abierta"); },
          function (e) { toast("No se pudo deshacer. " + e.message); });
      });
      setTimeout(function () { sincroniza(); }, 7500);
    }, function (e) { deshaz(); toast("No se completó. " + e.message); });
  }

  // ── Piezas ──────────────────────────────────────────────────────────────
  /** Solo se ve en el iPad, donde el menú se oculta al abrir una sección. */
  function botonMenu() { return '<button class="ico men" data-a="menu" aria-controls="tabs" aria-expanded="' + menuAb + '" aria-label="Menú">' + ico("menu", 24) + "</button>"; }
  function cab(kick, tit, sub) {
    return '<header><div class="cab">' + botonMenu() + '<span class="et gris">' + esc(kick) + '</span><span class="acc">' +
      '<button class="ico' + (cargando ? " gira" : "") + '" data-a="sync" aria-label="Actualizar">' + ico("recarga") + "</button>" +
      '<button class="ico aj" data-ir="ajustes" aria-label="Ajustes">' + ico("ajustes") + "</button></span></div>" +
      "<h1>" + esc(tit) + '</h1><div class="regla"></div>' + (sub || "") + "</header>";
  }
  function banda() {
    var e = ed(), o = "";
    if (archEd) o = "Estás leyendo la edición del " + esc(fechaLarga(archEd.fecha).toLowerCase()) + '.<button data-a="hoy">Volver a hoy</button>';
    else if (fallo) o = esc(fallo) + " Muestro la última edición guardada" + (recibido ? ", de las " + hhmm(new Date(recibido)) + (iso(new Date(recibido)) !== iso(new Date()) ? " del " + fechaLarga(iso(new Date(recibido))).toLowerCase() : "") : "") + '.<button data-a="sync">Reintentar</button>';
    else if (e.fecha_texto) o = "Todavía no se publica la edición de hoy. Las noticias son del " + esc(fechaLarga(e.fecha_texto).toLowerCase()) + ".";
    var av = (!archEd && !fallo && e.avisos) || [], sin = [av.indexOf("noticias") >= 0 && "las noticias", av.indexOf("registro") >= 0 && "el Registro Oficial"].filter(Boolean).join(" y ");
    if (sin) o = "Ya se publicó material de hoy, pero no pude leer " + sin + ". Puede tener un formato nuevo.";
    else if (av.indexOf("origen") >= 0) o = "Google Drive no respondió. Muestro lo último guardado.";
    return o ? '<div class="banda">' + o + "</div>" : "";
  }
  function campos(cs) { return (cs || []).map(function (c) { return '<p class="cp"><b>' + esc(c.k) + ":</b> " + esc(c.v) + "</p>"; }).join(""); }
  function caja(k, t) { return t ? '<div class="caja"><span class="et azul">' + esc(k) + "</span><p>" + esc(t) + "</p></div>" : ""; }
  function fila(ir, n, t, m, clase, act) {
    return '<button class="fila ' + (clase || "") + '" data-ir="' + ir + '"' + (act ? ' aria-current="true"' : "") + '>' + (n ? '<span class="n">' + n + "</span>" : "") +
      '<span class="x"><span class="tt">' + esc(t) + "</span>" + (m ? '<span class="mt">' + esc(m) + "</span>" : "") + '</span><span class="ch">' + ico("sigue", 18) + "</span></button>";
  }
  function evento(e, pasado) {
    return '<div class="fila ev' + (pasado ? " pasado" : "") + '"><span class="hora">' + esc(e.hora) + '</span><span class="x"><span class="tt">' + esc(e.titulo) + '</span><span class="mt">' +
      esc([e.lugar, e.hora === "Día" ? "Todo el día" : e.dur].filter(Boolean).join(" · ")) + "</span></span></div>";
  }
  function pasadoYa(e) {   // «07:00» + «1 h 30 min» → ¿terminó?
    var m = /^(\d\d):(\d\d)$/.exec(e.hora); if (!m) return false;
    var h = /(\d+) h/.exec(e.dur || ""), n = /(\d+) min/.exec(e.dur || ""), a = new Date();
    return a.getHours() * 60 + a.getMinutes() >= +m[1] * 60 + +m[2] + (h ? +h[1] * 60 : 0) + (n ? +n[1] : 0);
  }
  function listaHist(e, act) {
    return historias(e).map(function (h, i) {
      return fila("noticias/" + (i + 1), num(i), h.titulo, h.prioridad ? "Prioridad " + h.prioridad.toLowerCase() + " · Confianza " + (h.confianza || "").toLowerCase() : "", leidas[idHist(e, h)] ? "leida" : "", act === i);
    }).join("");
  }

  // ── Pantallas ───────────────────────────────────────────────────────────
  function vInicio() {
    var e = ed(), nw = e.noticias || {}, rg = e.registro || {}, s = (hoyEd || {}).senales || {}, o = '<div class="col inicio">';
    o += cab((hoyEd || {}).fecha_kicker || "JMH · OS", saludo(), banda());
    o += '<div class="sen">' + [[s.vencidas, "Vencidas"], [s.hoy, "Hoy"], [s.semana, "Semana"], [s.cerradas, "Cerradas"], [(s.cumplimiento || 0) + "%", "Cumpl."]].map(function (x) {
      return "<div><b" + (x[1] === "Vencidas" && x[0] > 0 ? ' class="azul"' : "") + ">" + esc(x[0] === undefined ? 0 : x[0]) + "</b><span>" + x[1] + "</span></div>";
    }).join("") + '</div><div class="dos"><section><h2 class="et"><span>Edición del día</span></h2>';
    o += historias(e).length ? fila("noticias", "", nw.tema, "Advisory News · " + una(historias(e).length, "historia", "historias")) : '<p class="nota">Advisory News: todavía no hay noticias.</p>';
    o += rg.tema ? fila("registro", "", rg.tema, "Registro Oficial · " + una(rg.instrumentos || fichas(e).length, "instrumento", "instrumentos")) : '<p class="nota">Registro Oficial: hoy no hay edición.</p>';
    if (!archEd && e.foco) o += '<h2 class="et"><span>Foco del día</span></h2>' + fila("tablero", "", e.foco.titulo, [e.foco.contexto, e.foco.deadline].filter(Boolean).join(" · "));
    if (!archEd && lec.length) {
      var pl = pendientes(), hoyD = DIA[new Date().getDay()], sl = pl.filter(function (x) { return meta(x).dia === hoyD; })[0] || pl[0];
      o += '<h2 class="et"><span>Lecturas</span><span class="gris">' + (pl.length ? una(pl.length, "pendiente", "pendientes") : "Al día") + "</span></h2>" +
        (sl ? fila(sl.legible ? "lecturas/" + sl.id : "lecturas", "", tituloL(sl), pieL(sl)) : '<p class="nota">No tienes lecturas pendientes.</p>');
    }
    o += "</section><section>";
    if (!archEd) {
      var d = dias(e)[0], qued = d ? (d.eventos || []).filter(function (x) { return !pasadoYa(x); }) : [], sig = dias(e)[1];
      if (qued.length || !sig) {
        o += '<h2 class="et"><span>Agenda de hoy</span>' + (d ? '<span class="gris">' + (d.carga || 0) + " h de " + (d.capacidad || 8) + " h</span>" : "") + "</h2>";
        o += qued.map(function (x) { return evento(x); }).join("") || '<p class="nota">No tienes más eventos hoy.</p>';
      } else {
        o += '<h2 class="et"><span>' + esc(sig.etiqueta) + '</span><span class="gris">' + esc(una((sig.eventos || []).length, "evento", "eventos")) + "</span></h2>" + (sig.eventos || []).slice(0, 4).map(function (x) { return evento(x); }).join("");
      }
    }
    var fs = fechasArchivo().filter(function (f) { return f !== ((hoyEd || {}).fecha_texto || (hoyEd || {}).fecha); });
    if (fs.length) o += '<h2 class="et"><span>Archivo</span></h2>' + fila("archivo", "", "Ediciones anteriores", una(fs.length, "edición guardada", "ediciones guardadas") + " en este dispositivo");
    return o + "</section></div></div>";
  }

  function detalle(tipo, i, total, titulo, cuerpoH, ant, sig) {
    return '<div class="barra">' + botonMenu() + '<button class="ico volver" data-a="atras" data-dest="' + tipo + '" aria-label="Volver a la lista">' + ico("volver") + '</button><span class="t sel-t">' + (i + 1) + " de " + total +
      '</span>' + (KINDLE ? '<span class="ico"></span>' : '<button class="ico" data-a="comparte" aria-label="Compartir">' + ico("comparte") + "</button>") + '</div><article class="col">' + cuerpoH +
      '<div class="sig">' + (ant ? '<button data-ir="' + tipo + "/" + i + '" data-rep><span class="et">Anterior</span>' + esc(ant) + "</button>" : "<span></span>") +
      (sig ? '<button data-ir="' + tipo + "/" + (i + 2) + '" data-rep><span class="et">Siguiente</span>' + esc(sig) + "</button>" : "") + "</div></article>";
  }
  function vNoticias(n) {
    var e = ed(), nw = e.noticias || {}, hs = historias(e), sel = n ? n - 1 : -1;
    if (n && !hs[sel]) { sel = -1; n = 0; }
    var ver = sel >= 0 ? sel : 0, h = hs[ver];
    var izq = '<div><div class="col">' + cab("Advisory News" + (nw.fecha ? " · " + nw.fecha : ""), nw.tema || "Sin noticias todavía", banda());
    if (!hs.length) izq += '<p class="nota">La edición suele publicarse por la mañana. Usa la flecha circular para comprobar si ya está.</p>';
    izq += '<div style="border-top:1.5px solid var(--tinta)">' + listaHist(e, ancha() ? ver : -1) + "</div>";
    if ((nw.conclusion || []).length) izq += '<h2 class="et"><span>Conclusión ejecutiva</span></h2><article style="padding-top:14px">' + nw.conclusion.map(function (p) { return '<p class="cp">' + esc(p) + "</p>"; }).join("") + "</article>";
    if ((nw.agenda || []).length) izq += '<h2 class="et"><span>Agenda inmediata</span></h2><article style="padding-top:14px">' + campos(nw.agenda) + "</article>";
    izq += "</div></div>";
    var der = "<div>";
    if (h) {
      if (n || ancha()) { if (n && !leidas[idHist(e, h)]) { leidas[idHist(e, h)] = Date.now(); podaLeidas(); } }
      der += detalle("noticias", ver, hs.length, h.titulo,
        '<span class="et azul">' + (h.prioridad ? "Prioridad " + esc(h.prioridad) + " · Confianza " + esc(h.confianza) : "Advisory News") + "</span><h1>" + esc(h.titulo) + '</h1><div class="regla"></div>' +
        campos(h.campos) + caja("Acción recomendada", h.accion) +
        ((h.enlaces || []).length ? '<h2 class="et"><span>Fuentes</span></h2>' + h.enlaces.filter(function (l) { return /^https?:\/\//.test(l.u); }).map(function (l) {
          return '<a class="lk" target="_blank" rel="noopener noreferrer" href="' + esc(l.u) + '"><span>' + esc(l.t) + "</span>" + ico("fuera", 20) + "</a>";
        }).join("") : h.fuentes ? '<p class="nota">Fuentes: ' + esc(h.fuentes) + "</p>" : ""),
        ver > 0 && hs[ver - 1].titulo, hs[ver + 1] && hs[ver + 1].titulo);
    }
    return '<div class="doble' + (n ? " con-detalle" : "") + '">' + izq + der + "</div></div>";
  }
  function podaLeidas() {
    var ks = Object.keys(leidas);
    if (ks.length > 400) ks.sort(function (a, b) { return leidas[a] - leidas[b]; }).slice(0, 150).forEach(function (k) { delete leidas[k]; });
    guarda("leidas", leidas);
  }
  function vRegistro(n) {
    var e = ed(), rg = e.registro || {}, ms = fichas(e), sel = n ? n - 1 : -1;
    if (!rg.tema && !ms.length) {
      var con = fechasArchivo().filter(function (f) { var a = lee("arch." + f, {}); return a.registro && a.registro.tema; }).slice(0, 5);
      return '<div class="col">' + cab("Registro Oficial", "Hoy no hay edición", banda()) + '<p class="nota">No se ha publicado el informe del Registro Oficial en esta fecha.</p>' +
        (con.length ? '<h2 class="et"><span>Informes guardados</span></h2>' + con.map(function (f) { return '<button class="fila" data-arch="' + f + '" data-sec="registro"><span class="x"><span class="tt">' + esc(lee("arch." + f, {}).registro.tema) + '</span><span class="mt">' + esc(fechaLarga(f)) + '</span></span><span class="ch">' + ico("sigue", 18) + "</span></button>"; }).join("") : "") + "</div>";
    }
    if (n && !ms[sel]) { sel = -1; n = 0; }
    var ver = sel >= 0 ? sel : 0, m = ms[ver];
    var izq = '<div><div class="col">' + cab("Registro Oficial" + (rg.edicion ? " · " + rg.edicion : ""), rg.tema, banda());
    izq += '<p class="nota" style="padding-top:0">' + una(rg.ediciones || 0, "edición", "ediciones") + " · " + una(rg.instrumentos || ms.length, "instrumento", "instrumentos") + " · " + una(rg.paginas || 0, "página revisada", "páginas revisadas") + "</p>";
    if (rg.resumen) izq += '<article><p class="cp">' + esc(rg.resumen) + "</p>" + (rg.claves || []).map(function (c, i) { return '<p class="cp"><b>' + (i + 1) + ". " + esc(c.k) + ".</b> " + esc(c.v) + "</p>"; }).join("") + "</article>";
    izq += '<h2 class="et"><span>Matriz de decisiones</span></h2>' + ms.map(function (x, i) {
      return fila("registro/" + (i + 1), num(i), x.titulo, [x.prioridad && "Prioridad " + x.prioridad.toLowerCase(), x.detalle].filter(Boolean).join(" · "), "", ancha() && i === ver);
    }).join("") + "</div></div>";
    var der = "<div>" + (m ? detalle("registro", ver, ms.length, m.titulo,
      '<span class="et azul">Ficha ' + num(ver) + (m.area ? " · " + esc(m.area) : m.prioridad ? " · Prioridad " + esc(m.prioridad) : "") + "</span><h1>" + esc(m.titulo) + '</h1><div class="regla"></div>' +
      (m.meta ? '<p class="nota" style="padding-top:0">' + esc(m.meta) + "</p>" : "") + campos(m.campos) + caja("Qué conviene hacer", m.accion) + (m.fuente ? '<p class="nota">' + esc(m.fuente) + "</p>" : ""),
      ver > 0 && ms[ver - 1].titulo, ms[ver + 1] && ms[ver + 1].titulo) : "") + "</div>";
    return '<div class="doble' + (n ? " con-detalle" : "") + '">' + izq + der + "</div>";
  }
  function vAgenda() {
    var e = hoyEd || {}, ds = dias(e), d0 = ds[0] || {}, px = (e.agenda || {}).proximos || [];
    var o = '<div class="col">' + cab(d0.fecha || "Agenda", "Tu agenda", fallo ? banda() : "");
    if (d0.capacidad) o += '<div class="opc" style="border:0;padding:0"><span>Carga de hoy</span><span>' + (d0.carga || 0) + " h de " + d0.capacidad + ' h</span></div><div class="carga"><i style="width:' + Math.min(100, 100 * (d0.carga || 0) / d0.capacidad) + '%"></i></div>';
    ds.forEach(function (d, i) {
      o += '<h2 class="et"><span>' + esc(d.etiqueta) + '</span><span class="gris">' + esc(d.fecha) + "</span></h2>" +
        ((d.eventos || []).map(function (x) { return evento(x, i === 0 && pasadoYa(x)); }).join("") || '<p class="nota">Sin eventos.</p>');
    });
    if (px.length) o += '<h2 class="et"><span>Fechas próximas</span></h2>' + px.map(function (p) { return '<div class="opc"><span>' + esc(p.texto) + '</span><span class="gris">' + esc(p.tipo) + "</span></div>"; }).join("");
    return o + "</div>";
  }
  function vTablero() {
    var e = hoyEd || {}, t = e.tareas || {}, g = t.grupos || [], n = g.reduce(function (a, x) { return a + x.items.length; }, 0);
    var o = '<div class="col">' + cab(una(n, "tarea abierta", "tareas abiertas"), "Tablero de ejecución", fallo ? banda() : "");
    if (!n) o += '<p class="nota">No tienes tareas abiertas.</p>';
    g.forEach(function (x) {
      o += '<h2 class="et"><span>' + esc(x.nombre) + '</span><span class="gris">' + x.items.length + "</span></h2>" + x.items.map(function (i) {
        return '<div class="fila tarea"><button class="ck" data-hecha="' + esc(i.id) + '" aria-label="Completar ' + esc(i.titulo) + '">' + ico("circulo", 26) + '</button><span class="x"><span class="tt">' + esc(i.titulo) + '</span><span class="mt">' + (i.foco ? '<span class="foco">Foco del día</span> · ' : "") + esc(i.meta) + "</span></span></div>";
      }).join("");
    });
    return o + '<p class="nota">Toca el círculo para completar una tarea en Google Tasks. Cerradas en 7 días: ' + (t.cerradas_7d || 0) + ". Cumplimiento a 30 días: " + (t.cumplimiento_30d || 0) + " %.</p></div>";
  }
  function pieL(x) {
    var m = meta(x), f = lecPos[x.id] || 0;
    return [m.dia, m.tema, m.min && m.min + "\u00a0min", f > 0.03 && f < 0.98 && "Vas por el " + Math.round(f * 100) + "\u00a0%"].filter(Boolean).join("\u00a0· ") || (lecErr[x.id] ? "No se pudo descargar" : "Descargando…");
  }
  function botonFav(x) {
    var f = esFav(x);
    return x.legible ? '<button class="ico fav' + (f ? " llena" : "") + '" data-fav="' + esc(x.id) + '" data-v="' + (f ? 0 : 1) + '" aria-label="' + (f ? "Quitar de favoritas: " : "Agregar a favoritas: ") + esc(tituloL(x)) + '">' + ico("estrella", 24) + "</button>" : "";
  }
  function botonLeida(x, t) {
    var l = esLeida(x);
    return '<button class="' + t + '" data-leer="' + esc(x.id) + '" data-v="' + (l ? 0 : 1) + '" aria-label="' + (l ? "Volver a pendientes: " : "Marcar como leída: ") + esc(tituloL(x)) + '">' + ico(l ? "hecho" : "circulo", 26) + "</button>";
  }
  function filaL(x, act) {
    var m = meta(x), pie = m.autor || m.bajada, c = '<span class="x"><span class="tt">' + esc(tituloL(x)) + '</span><span class="mt">' + esc(x.legible ? pieL(x) : "Formato no compatible con la app. Se abre en Drive.") + "</span>" + (pie ? '<span class="mt">' + esc(pie) + "</span>" : "") + "</span>";
    return '<div class="fila tarea lec"' + (act ? ' aria-current="true"' : "") + ">" + botonLeida(x, "ck") +
      (x.legible ? '<button class="abre" data-ir="lecturas/' + esc(x.id) + '">' + c + "</button>" + botonFav(x)
        : '<a class="abre" target="_blank" rel="noopener noreferrer" href="' + (/^https:\/\//.test(x.url) ? esc(x.url) : "#") + '">' + c + '<span class="ch">' + ico("fuera", 18) + "</span></a>") + "</div>";
  }
  function listaL(xs, act) {
    return gruposL(xs).map(function (g) {
      var m = g.k.split("|");
      return '<h2 class="et"><span>' + esc(m[0] || "Lecturas") + '</span><span class="gris">' + esc(m[1] || "") + "</span></h2>" + g.xs.map(function (x) { return filaL(x, x.id === act); }).join("");
    }).join("");
  }
  function rico(t) {
    return (typeof t === "string" ? [[t, ""]] : t || []).map(function (r) {
      var h = esc(r[0]).replace(/\n/g, "<br>"); if (r[1].indexOf("i") >= 0) h = "<i>" + h + "</i>"; return r[1].indexOf("b") >= 0 ? "<b>" + h + "</b>" : h;
    }).join("");
  }
  function bloques(bs) {
    return (bs || []).map(function (b, i) { return bloqueH(b).replace(/^<\w+/, function (t) { return t + ' id="b' + i + '"'; }); }).join("");
  }
  function bloqueH(b) {
      switch (b[0]) {
        case "h": return "<h2>" + rico(b[1]) + "</h2>";
        case "e": return '<h3 class="et azul">' + rico(b[1]) + "</h3>";
        case "b": return '<p class="cp preg">' + rico(b[1]) + "</p>";
        case "li": return '<div class="cp li" style="margin-left:' + 22 * (b[3] || 0) + 'px"><span>' + esc(b[2] === "•" ? "–" : b[2]) + "</span><span>" + rico(b[1]) + "</span></div>";
        case "tabla": return '<div class="tabla"><table>' + b[1].map(function (f) { return "<tr>" + f.map(function (c) { return "<td>" + esc(c).replace(/\n/g, "<br>") + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>";
        case "img": return '<p class="nota">El documento original tiene aquí una imagen que la app no muestra.</p>';
        default: return '<p class="cp">' + rico(b[1]) + "</p>";
      }
  }
  function resumenDe(j) { return j && j.resumen && j.resumen.v === 2 ? j.resumen : null; }
  function resumenH(x, j) {
    var k = resumenDe(j);
    if (k) return '<section class="caja ideas" id="ideas"><span class="et azul">Las tres ideas clave</span><ol>' + k.ideas.map(function (i, n) {
      var b = 2 * (n - k.ideas.length);
      return '<li><span class="n">' + (n + 1) + '</span><div><h4 id="b' + b + '">' + esc(i.t) + '</h4><p id="b' + (b + 1) + '">' + esc(i.x) + "</p>" +
        (i.c.length ? '<span class="et gris">Ver en el texto</span>' + i.c.map(function (q, m) { return '<button data-cita="' + n + "." + m + '"><span>«' + esc(q.f.replace(/^[«“"]+|[»”".,;:]+$/g, "")) + "»</span>" + ico("baja", 18) + "</button>"; }).join("") : '<p class="nota">No encontré en el texto la cita de esta idea.</p>') +
        (i.d ? '<p class="nota">Cifra sin comprobar: no aparece en el texto (' + esc(i.d.join(", ")) + ").</p>" : "") + "</div></li>";
    }).join("") + '</ol><p class="nota">Resumen generado por Claude. Puede tener errores: contrástalo con el texto.</p></section>';
    if (resCurso[x.id]) return '<div class="banda ideas-curso" role="status">Claude está leyendo el texto. Suele tardar menos de un minuto; puedes seguir leyendo.</div>';
    if (!lecIA && !x.res) return "";
    return (resFallo[x.id] ? '<div class="banda">' + esc(resFallo[x.id]) + "</div>" : "") + '<button class="btn sec resume" data-resume="' + esc(x.id) + '">' + (resFallo[x.id] ? "Reintentar el resumen" : "Resumir en tres ideas") + "</button>";
  }
  function vLecturas(id) {
    var xs = enVista(), x = id ? porId(id) : null, np = pendientes().length, fs = favoritas(), nl = leidasL().length;
    if (id && !x) id = "";
    if (!x && ancha()) x = xs.filter(function (y) { return y.legible; })[0];
    var izq = '<div><div class="col">' + cab(una(np, "pendiente", "pendientes"), "Lecturas", lecFallo && !fallo ? '<div class="banda">' + esc(lecFallo) + (lec.length ? " Muestro las que ya están en este dispositivo." : "") + '<button data-a="sync">Reintentar</button></div>' : fallo ? banda() : "");
    if (lec.length) izq += '<div class="filtro" role="group" aria-label="Ver">' + [["pend", "Pendientes", np], ["fav", "Favoritas", fs.length], ["leidas", "Leídas", nl]].map(function (v) {
      return '<button data-vista="' + v[0] + '" aria-pressed="' + (lecVista === v[0]) + '">' + v[1] + " <span>" + v[2] + "</span></button>";
    }).join("") + "</div>";
    if (lec.length || ideas().length) izq += '<button class="fila resu" data-ir="resaltados">' + ico("marcador", 20) + '<span class="x"><span class="tt">Ideas resaltadas</span></span><span class="cuenta">' + ideas().length + '</span><span class="ch">' + ico("sigue", 18) + "</span></button>";
    if (xs.length) {
      if (lecVista === "fav") {
        var n = fs.filter(function (y) { return y.ok; }).length;
        izq += '<p class="nota">' + (n === fs.length ? "Guardadas en este dispositivo. Se leen sin conexión, aunque las marques como leídas o quites el documento de Drive." : n + " de " + fs.length + " guardadas en este dispositivo. Descargando el resto…") + "</p>";
      }
      izq += listaL(xs, x && ancha() ? x.id : "") + (lecVista === "leidas" ? '<p class="nota">Toca el círculo para devolver una lectura a pendientes.</p>' : "");
    } else izq += '<p class="nota">' + (lecVista === "fav" ? "Toca la estrella de una lectura para guardarla aquí. Quedará descargada en el dispositivo." : lecVista === "leidas" ? "Aquí quedarán las lecturas que marques como leídas." :
      lec.length ? "Estás al día. Cuando agregues documentos a tu carpeta «lecturas» de Drive, aparecerán aquí." : cargando ? "Buscando tus lecturas…" : lecFallo ? "" : "No hay documentos en tu carpeta «lecturas» de Drive.") + "</p>";
    izq += "</div></div>";
    var der = "<div>";
    if (x) {
      lecAct = x.id;
      var j = lecTxt[x.id] && lecTxt[x.id].m === x.m ? lecTxt[x.id] : null, m = j || meta(x), l = esLeida(x), f = esFav(x), i = xs.indexOf(x), sg = i >= 0 && xs[i + 1] && xs[i + 1].legible ? xs[i + 1] : null, pie = m.autor || m.bajada;
      der += '<div class="barra">' + botonMenu() + '<button class="ico volver" data-a="atras" data-dest="' + esc(subDesde || "lecturas") + '" aria-label="' + (subDesde ? "Volver a las ideas resaltadas" : "Volver a la lista") + '">' + ico("volver") + '</button><span class="t sel-t">' + (i >= 0 ? i + 1 + " de " + xs.length : l ? "Leída" : "Lectura") + "</span>" + (KINDLE && j ? '<button class="ico' + (elige ? " llena" : "") + '" data-a="elige" aria-pressed="' + !!elige + '" aria-label="Resaltar una idea">' + ico("marcador", 24) + "</button>" : "") + botonFav(x) + botonLeida(x, "ico") +
        '</div><article class="col lectura"><span class="et azul">' + esc([m.n, m.dia, m.tema].filter(Boolean).join(" · ") || "Lectura") + "</span><h1>" + esc(tituloL(x)) + "</h1>" + (pie ? '<p class="autor">' + esc(pie) + "</p>" : "") + '<div class="regla"></div>';
      if (j) {
        // Si otro dispositivo ya lo generó, se trae sin costo
        if (x.res && !resumenDe(j) && !resCurso[x.id] && !resFallo[x.id] && navigator.onLine) setTimeout(function () { pideResumen(x); }, 0);
        var ni = ideas(x.id).length, mias = ni ? '<button class="fila resu" data-ir="resaltados/' + esc(x.id) + '">' + ico("marcador", 20) + '<span class="x"><span class="tt">Tus ideas resaltadas</span></span><span class="cuenta">' + ni + '</span><span class="ch">' + ico("sigue", 18) + "</span></button>" : ideas().length ? "" : '<p class="nota pista">' + (KINDLE ? "Para resaltar una idea, toca el lápiz de arriba y luego la primera y la última palabra." : "Para resaltar una idea, mantén presionado el texto, selecciónalo y toca Resaltar.") + "</p>";
        der += '<p class="nota ficha">' + [[j.medio, j.edicion, meta(x).min && meta(x).min + "\u00a0min de lectura"].filter(Boolean).join("\u00a0· ")].concat(j.notas || [], x.fuera ? ["El documento ya no está en tu carpeta de Drive. Esta es la copia guardada en el dispositivo."] : []).filter(Boolean).map(esc).join("<br>") + "</p>" + resumenH(x, j) + mias + bloques(j.bloques) +
          '<button class="btn' + (l ? " sec" : "") + '" data-leer="' + esc(x.id) + '" data-v="' + (l ? 0 : 1) + '">' + (l ? "Volver a pendientes" : "Marcar como leída") + "</button>" +
          '<button class="btn sec fin" data-fav="' + esc(x.id) + '" data-v="' + (f ? 0 : 1) + '">' + (f ? "Quitar de favoritas" : "Agregar a favoritas") + "</button>" +
          (sg ? '<div class="sig"><span></span><button data-ir="lecturas/' + esc(sg.id) + '" data-rep><span class="et">Siguiente</span>' + esc(tituloL(sg)) + "</button></div>" : "");
      } else if (lecErr[x.id]) der += '<div class="banda">' + esc(lecErr[x.id]) + ' Esta lectura todavía no está en el dispositivo.<button data-a="reintenta" data-id="' + esc(x.id) + '">Reintentar</button></div>';
      else {
        der += '<p class="nota">Abriendo la lectura…</p>';
        texto(x).then(function () { pinta(true); }, function () { pinta(true); });
      }
      der += "</article>";
    }
    return '<div class="doble' + (id ? " con-detalle" : "") + '">' + izq + der + "</div></div>";
  }
  function vResaltados(l) {
    var g = ideasPorLectura(l), n = g.reduce(function (a, x) { return a + x.xs.length; }, 0), pn = Object.keys(subPend).length;
    var o = '<div class="col">' + cab(una(n, "idea resaltada", "ideas resaltadas") + (l || g.length < 2 ? "" : " · " + g.length + " lecturas"), "Ideas resaltadas");
    if (n) o += (KINDLE ? "" : '<button class="btn" data-excel="' + esc(l || "") + '">Exportar a Excel</button>') + (subXls && KINDLE ? '<p class="nota">Tu carpeta «notas» de Drive guarda un Excel con todas tus ideas y sus fuentes. Se actualiza solo; ábrelo desde tu teléfono o tu Mac.</p>' : subXls ? '<a class="btn sec fin" target="_blank" rel="noopener noreferrer" href="' + esc(subXls) + '">Abrir el Excel de Drive</a><p class="nota">Tu carpeta «notas» de Drive guarda un Excel con todas tus ideas y sus fuentes. Se actualiza solo.</p>' : "") + (l && ideas().length > n ? '<button class="btn sec fin" data-ir="resaltados">Ver las de todas las lecturas</button>' : "");
    else o += '<p class="nota">' + (KINDLE ? "Abre una lectura, toca el lápiz y luego la primera y la última palabra de la idea." : "Abre una lectura, mantén presionado el texto hasta seleccionarlo y toca <b>Resaltar</b>.") + " Las ideas que resaltes quedarán aquí.</p>";
    if (pn && subFallo) o += '<p class="nota">' + una(pn, "cambio está guardado", "cambios están guardados") + " solo en este dispositivo. Se enviarán a tu Drive en la próxima sincronización.</p>";
    g.forEach(function (k) {
      var d = datosIdea(k.xs[0]), x = porId(k.l), pie = [d.me, d.ed].filter(Boolean).join("\u00a0· ");
      o += '<section class="grupo"><h2 class="et"><span>' + esc(pie || "Lectura") + '</span><span class="gris">' + una(k.xs.length, "idea", "ideas") + '</span></h2><h3 class="libro">' + esc(d.ti) + "</h3>" + (d.au ? '<p class="mt2">' + esc(d.au) + "</p>" : "") + k.xs.map(function (i) {
        return '<blockquote class="idea">' + (i.s ? '<span class="et gris">' + esc(i.s) + "</span>" : "") + "<p>" + esc(i.t).replace(/\n/g, "<br>") + '</p><div class="acciones">' + (x ? '<button data-salta="' + esc(i.id) + '">Ver en el ' + (deResumen(i) ? "resumen" : "texto") + '</button>' : '<span class="gris">La lectura ya no está en la app</span>') + '<button data-quita="' + esc(i.id) + '">Quitar</button></div></blockquote>';
      }).join("") + "</section>";
    });
    return o + "</div>";
  }
  function vArchivo() {
    var fs = fechasArchivo();
    return '<div class="col">' + cab("Guardadas en este dispositivo", "Archivo") + '<div style="border-top:1.5px solid var(--tinta)">' + (fs.map(function (f) {
      var a = lee("arch." + f, {}), nh = historias(a).length, nr = fichas(a).length;
      return '<button class="fila" data-arch="' + f + '"><span class="x"><span class="tt">' + esc((a.noticias || {}).tema || (a.registro || {}).tema || "Edición") + '</span><span class="mt">' + esc(fechaLarga(f)) + " · " + una(nh, "historia", "historias") + (nr ? " · " + una(nr, "ficha", "fichas") + " del RO" : "") + '</span></span><span class="ch">' + ico("sigue", 18) + "</span></button>";
    }).join("") || '<p class="nota">Aquí quedarán las ediciones que vayas abriendo, hasta 45 días.</p>') + "</div></div>";
  }
  function vAjustes() {
    var z = lee("tam", 1);
    return '<div class="col">' + cab("JMH · OS " + VERSION, "Ajustes") +
      '<div class="opc"><span>Tamaño del texto</span><span class="tam">' + [[0.9, 14, "Pequeño"], [1, 18, "Normal"], [1.12, 22, "Grande"], [1.26, 26, "Muy grande"]].map(function (x) { return '<button data-tam="' + x[0] + '" aria-pressed="' + (z === x[0]) + '" aria-label="' + x[2] + '" style="font-size:' + x[1] + 'px">A</button>'; }).join("") + "</span></div>" +
      '<div class="opc"><span>Última actualización</span><span class="gris">' + (recibido ? (iso(new Date(recibido)) === iso(new Date()) ? "Hoy" : esc(fechaLarga(iso(new Date(recibido))))) + ", " + hhmm(new Date(recibido)) : "Nunca") + "</span></div>" +
      '<button class="btn" data-a="sync">Actualizar ahora</button><button class="btn sec" data-a="salir">Desactivar este dispositivo</button>' +
      '<p class="nota">Desactivar borra de este dispositivo el código, la edición, el archivo y las lecturas descargadas, también las favoritas. No cambia nada en Google.</p></div>';
  }
  function vActiva(msg, val) {
    var inst = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
    var pasos = inst || KINDLE ? "" : '<h2 class="et"><span>1 · Instálala</span></h2><ol class="pasos"><li>En Safari, toca <b>Compartir</b>.</li><li>Elige <b>Añadir a pantalla de inicio</b>.</li><li>Abre <b>JMH OS</b> desde el icono nuevo.</li></ol><h2 class="et"><span>2 · Actívala desde el icono</span></h2>';
    return '<div class="col"><span class="et gris">JMH · Advisory</span><h1>JMH · OS</h1><div class="regla"></div><p>Tu edición diaria, tu agenda y tu tablero.</p>' + pasos +
      '<label for="cod">Código de activación</label><textarea id="cod" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://script.google.com/…">' + esc(val || "") + "</textarea>" +
      (msg ? '<p class="err" role="alert">' + esc(msg) + "</p>" : "") + '<button class="btn" data-a="activar">Activar</button>' +
      '<p class="nota">Se pide una sola vez y queda guardado solo en este dispositivo. Da acceso a tu agenda y a tus tareas: no lo compartas.</p></div>';
  }

  // ── Navegación ──────────────────────────────────────────────────────────
  var SEC = [["inicio", "Inicio"], ["noticias", "Noticias"], ["registro", "Registro"], ["lecturas", "Lecturas"], ["agenda", "Agenda"], ["tablero", "Tablero"]];
  function ancha() { return innerWidth >= 1000; }
  function ruta() { var p = location.hash.replace(/^#\/?/, "").split("/"); return p[0] === "lecturas" || p[0] === "resaltados" ? { s: p[0], n: p[1] ? 1 : 0, id: p[1] || "" } : { s: p[0] || "inicio", n: parseInt(p[1], 10) || 0 }; }
  function ir(d, rep) {
    if (rep) { history.replaceState(null, "", "#/" + d); pinta(); } else if (location.hash === "#/" + d) { pinta(); } else location.hash = "#/" + d;
  }
  var pos = {}, ultima = "", menuAb = false;
  // iPad: Inicio muestra el menú; en las demás secciones se oculta y vuelve, por encima, con el botón ☰
  var velo = document.createElement("div"); velo.id = "velo"; document.body.appendChild(velo);
  velo.addEventListener("click", function (e) { e.stopPropagation(); abreMenu(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menuAb) abreMenu(false); });
  function abreMenu(v) {
    menuAb = v; document.body.classList.toggle("menu", v);
    document.querySelectorAll(".men").forEach(function (b) { b.setAttribute("aria-expanded", v); });
    var f = v ? $("[aria-current]", tabs) || $("button", tabs) : Array.from(document.querySelectorAll(".men")).filter(function (b) { return b.offsetWidth; })[0];
    if (f) f.focus({ preventScroll: true });
  }
  function pinta(quieto) {
    // Mientras se selecciona texto no se redibuja: se perdería la selección
    if (quieto && subSel && haySel()) { pintaDespues = true; return; }
    if (!quieto && subSel) { subSel = null; barraSel.className = ""; }
    if (!cfg) { document.body.className = "sin-tabs"; cuerpo.innerHTML = vActiva("", codigoDado); return; }
    if (!quieto) menuAb = false;
    var r = ruta(), VISTAS = { noticias: vNoticias, registro: vRegistro, agenda: vAgenda, tablero: vTablero, lecturas: vLecturas, resaltados: vResaltados, archivo: vArchivo, ajustes: vAjustes };
    // Al abrir la app directamente en una sección, el menú ya aparece oculto, sin animación
    if (!ultima) { tabs.style.transition = "none"; setTimeout(function () { tabs.style.transition = ""; }, 60); }
    document.body.className = VISTAS[r.s] ? "seccion" + (menuAb ? " menu" : "") : "";
    var clave = r.s + (r.n ? "/d" : "");
    if (!quieto && ultima) pos[ultima] = scrollY;
    var izq = $(".doble>:first-child"), yi = izq && ultima.split("/")[0] === r.s ? izq.scrollTop : 0, der = $(".doble>:last-child"), yd = quieto && der ? der.scrollTop : 0, y = scrollY;
    lecAct = "";
    if (!hoyEd && ["ajustes", "lecturas", "resaltados"].indexOf(r.s) < 0) cuerpo.innerHTML = '<div class="col">' + cab("JMH · OS", cargando ? "Cargando tu edición" : "Sin edición", cargando ? "" : banda()) + "</div>";
    else cuerpo.innerHTML = (VISTAS[r.s] || vInicio)(r.s === "lecturas" || r.s === "resaltados" ? r.id : r.n);
    tabs.innerHTML = '<div class="marca">JMH · OS<i></i></div>' + SEC.map(function (s) { return '<button data-ir="' + s[0] + '"' + (r.s === s[0] || (s[0] === "inicio" && r.s === "archivo") || (s[0] === "lecturas" && r.s === "resaltados") ? ' aria-current="page"' : "") + ">" + ico(s[0]) + "<span>" + s[1] + "</span></button>"; }).join("") +
      '<button class="extra" data-ir="ajustes"' + (r.s === "ajustes" ? ' aria-current="page"' : "") + ">" + ico("ajustes") + "<span>Ajustes</span></button>";
    izq = $(".doble>:first-child"); if (izq) izq.scrollTop = yi;
    der = $(".doble>:last-child"); if (der) der.scrollTop = yd;
    scrollTo(0, quieto ? y : r.n ? 0 : clave !== ultima && ultima === r.s + "/d" ? pos[clave] || 0 : 0);
    ultima = clave;
    if (r.s !== "lecturas" || !r.id) subDesde = "";
    if (lecAct && lecTxt[lecAct]) dibujaIdeas();
    if (cita && cita.id !== lecAct) cita = null; else if (cita) muestraCita(false);
    // Cada lectura se reanuda donde quedó
    if (!lecAct) lecPintada = "";
    else if (lecPintada !== lecAct && lecTxt[lecAct]) {
      var c = cajaLec(), f = lecPos[lecAct] || 0;
      if (c && (r.id || ancha())) c.scrollTop = f < 0.98 ? f * (c.scrollHeight - c.clientHeight) : 0;
      lecPintada = lecAct;
    }
    var si = subSalta && subs[subSalta], sx = si && porId(si.l);
    if (subSalta && (!si || si.x || (lecAct && lecAct !== si.l))) subSalta = "";
    // Un resumen generado en otro dispositivo puede estar llegando: se espera antes de saltar
    var llega = subSalta && deResumen(si) && lecTxt[lecAct] && !resumenDe(lecTxt[lecAct]) && (resCurso[lecAct] || (sx.res && !resFallo[lecAct] && navigator.onLine));
    if (subSalta && lecAct && lecTxt[lecAct] && !llega) {
      var sa = document.querySelectorAll('[data-idea="' + subSalta + '"]');
      if (sa.length) { sa[0].scrollIntoView({ block: "center" }); sa.forEach(function (e) { e.classList.add("late"); }); } else toast(!deResumen(si) ? "Ese pasaje ya no está en el texto: el documento cambió." : resumenDe(lecTxt[lecAct]) ? "Esa idea ya no está en el resumen: se generó de nuevo." : "El resumen de esta lectura no está en este dispositivo.");
      subSalta = "";
    }
  }

  function cajaLec() { return ancha() ? $(".doble>:last-child") : document.scrollingElement; }
  var relojPos;
  document.addEventListener("scroll", function () {
    if (!lecAct || lecPintada !== lecAct || (!ancha() && !ruta().id)) return;
    var id = lecAct; clearTimeout(relojPos);
    relojPos = setTimeout(function () {
      var c = cajaLec(), h = c ? c.scrollHeight - c.clientHeight : 0;
      if (lecAct !== id || lecPintada !== id || h < 50) return;
      lecPos[id] = Math.round(1000 * Math.min(1, c.scrollTop / h)) / 1000; guarda("lecpos", lecPos);
    }, 250);
  }, true);

  document.addEventListener("click", function (ev) {
    if (KINDLE) {
      var en = ev.target.closest("a[href^=http]");
      if (en) { ev.preventDefault(); location.href = en.href; return; }
      if (elige && tocaPalabra(ev)) return;
    }
    var su = ev.target.closest(".sub");
    if (su && !haySel()) { var ie = su.dataset.idea; return toast("Idea resaltada", "Quitar", function () { var q = quitaIdea(ie); pinta(true); if (q) toast("Resaltado quitado", "Deshacer", function () { reponIdea(q); pinta(true); }); }); }
    var b = ev.target.closest("button"); if (!b) return;
    var d = b.dataset;
    if (d.ir && /^lecturas/.test(d.ir) && (ruta().s !== "lecturas" || b.closest("#tabs"))) lecVista = "pend";
    if (elige && (d.ir || d.a === "atras")) { elige = null; subSel = null; }
    if (d.ir) return ir(d.ir, "rep" in d || (ancha() && ruta().n && d.ir.indexOf("/") > 0));
    if (d.hecha) return completa(d.hecha);
    if (d.leer) return marcaL(d.leer, d.v === "1");
    if (d.fav) return marcaFav(d.fav, d.v === "1");
    if (d.excel !== undefined) return exporta(d.excel);
    if (d.quita) { var qi = quitaIdea(d.quita); pinta(true); return qi && toast("Resaltado quitado", "Deshacer", function () { reponIdea(qi); pinta(true); }); }
    if (d.salta) { subSalta = d.salta; subDesde = location.hash.replace(/^#\/?/, ""); return ir("lecturas/" + subs[d.salta].l); }
    if (d.resume) { if (!navigator.onLine) return toast("Necesitas conexión para generar el resumen."); return pideResumen(porId(d.resume)); }
    if (d.cita) {
      var ci = d.cita.split("."), rj = resumenDe(lecTxt[lecAct]), q = rj && rj.ideas[+ci[0]].c[+ci[1]]; if (!q) return;
      cita = { id: lecAct, b: q.b, f: q.f }; muestraCita(true);
      return toast("Idea " + (+ci[0] + 1) + (rj.ideas[+ci[0]].c.length > 1 ? " · cita " + (+ci[1] + 1) + " de " + rj.ideas[+ci[0]].c.length : ""), "Volver a las ideas", function () {
        cita = null; quitaCita(); var s = document.getElementById("ideas"); if (s) s.scrollIntoView({ behavior: suave(), block: "start" });
      });
    }
    if (d.vista) { lecVista = d.vista; if (ruta().id) return ir("lecturas", true); pinta(true); scrollTo(0, 0); return; }
    if (d.a === "reintenta") { delete lecErr[d.id]; return pinta(true); }
    if (d.arch) { archEd = d.arch === ((hoyEd || {}).fecha_texto || (hoyEd || {}).fecha) ? null : lee("arch." + d.arch, null); return ir(d.sec || "inicio"); }
    if (d.tam) { guarda("tam", +d.tam); aplicaTam(+d.tam); return pinta(true); }
    if (d.a === "menu") return abreMenu(!menuAb);
    if (d.a === "elige") { elige = elige ? null : {}; getSelection().removeAllRanges(); if (elige) toast("Toca la primera palabra de la idea"); subSel = null; barraSel.className = ""; return pinta(true); }
    if (d.a === "sync") return sincroniza(true);
    if (d.a === "hoy") { archEd = null; return ir("inicio"); }
    if (d.a === "atras") return ir(d.dest, true);
    if (d.a === "comparte") return comparte();
    if (d.a === "activar") return activa(b);
    if (d.a === "salir") {
      if (b.dataset.ok) { try { Object.keys(localStorage).filter(function (k) { return k.indexOf(K) === 0; }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { /* nada */ } cfg = hoyEd = archEd = null; recibido = 0; leidas = {}; lec = []; lecCola = MARCA.leida.q = {}; favCola = MARCA.fav.q = {}; lecVista = "pend"; lecPos = {}; lecTxt = {}; lecHecho = {}; lecFallo = ""; subs = {}; subPend = {}; subRev = ""; subXls = ""; subSel = null; lecIA = false; resCurso = {}; resFallo = {}; try { if (window.caches) caches.delete(CAJA); } catch (e) { /* nada */ } aplicaTam(1); return ir("inicio"); }
      var sp = Object.keys(subPend).length;
      b.dataset.ok = 1; b.textContent = sp ? "Hay ideas resaltadas sin enviar a Drive y se perderán. Toca otra vez para confirmar" : "Toca otra vez para confirmar";
    }
  });
  function comparte() {
    var r = ruta(), e = ed(), x = r.s === "registro" ? fichas(e)[(r.n || 1) - 1] : historias(e)[(r.n || 1) - 1]; if (!x) return;
    var t = x.titulo + "\n\n" + (x.campos || []).map(function (c) { return c.k + ": " + c.v; }).join("\n\n") + (x.accion ? "\n\n" + (r.s === "registro" ? "Qué conviene hacer: " : "Acción recomendada: ") + x.accion : "") +
      ((x.enlaces || []).length ? "\n\nFuentes:\n" + x.enlaces.map(function (l) { return l.t + "\n" + l.u; }).join("\n") : x.fuente ? "\n\n" + x.fuente : "") + "\n\nJMH · Advisory";
    if (navigator.share) navigator.share({ title: x.titulo, text: t }).catch(function () { /* cancelado */ });
    else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast("Texto copiado"); });
  }
  function activa(b) {
    var v = $("#cod").value, c = leeCodigo(v);
    if (!c) { cuerpo.innerHTML = vActiva("Ese código no es válido. Copia la dirección completa, desde https:// hasta el final.", v); return; }
    b.disabled = true; b.textContent = "Comprobando…";
    trae(c).then(function (j) {
      if (!guarda("cfg", c)) throw new Error("Este navegador no permite guardar datos. Desactiva la navegación privada.");
      cfg = c; recibe(j); ir("inicio", true);
      traeLecturas().then(function () { pinta(true); }); enviaIdeas();
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { /* nada */ });
    }).catch(function (e) { cuerpo.innerHTML = vActiva(/clave/i.test(e.message) ? "El puente rechazó la clave. Vuelve a copiar el código completo." : e.message, v); });
  }

  addEventListener("hashchange", function () { pinta(); });
  var an = ancha(); addEventListener("resize", function () { if (ancha() !== an) { an = ancha(); pinta(true); } });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { if (Date.now() - recibido > 10 * 60000) sincroniza(); else pinta(true); } });
  addEventListener("online", function () { if (fallo) sincroniza(); });

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () { /* funciona igual, sin modo sin conexión */ });
  pinta();
  if (cfg) sincroniza();
})();
