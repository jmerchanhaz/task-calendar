/* JMH · OS — app para iPhone y iPad.
   No contiene direcciones ni claves: cada dispositivo se activa una vez con su código, que queda
   guardado solo en ese dispositivo. */
(function () {
  "use strict";
  var VERSION = "1.5";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var cuerpo = $("#cuerpo"), tabs = $("#tabs"), aviso = $("#aviso");

  // ── Almacenamiento local ────────────────────────────────────────────────
  var K = "jmhos.";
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
    var antes = hoyEd, nl = traeLecturas();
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
  function suave() { return matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"; }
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
  function cab(kick, tit, sub) {
    return '<header><div class="cab"><span class="et gris">' + esc(kick) + '</span><span class="acc">' +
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
    return '<div class="barra"><button class="ico volver" data-a="atras" data-dest="' + tipo + '" aria-label="Volver a la lista">' + ico("volver") + '</button><span class="t sel-t">' + (i + 1) + " de " + total +
      '</span><button class="ico" data-a="comparte" aria-label="Compartir">' + ico("comparte") + '</button></div><article class="col">' + cuerpoH +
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
      return '<li><span class="n">' + (n + 1) + "</span><div><h4>" + esc(i.t) + "</h4><p>" + esc(i.x) + "</p>" +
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
      der += '<div class="barra"><button class="ico volver" data-a="atras" data-dest="lecturas" aria-label="Volver a la lista">' + ico("volver") + '</button><span class="t sel-t">' + (i >= 0 ? i + 1 + " de " + xs.length : l ? "Leída" : "Lectura") + "</span>" + botonFav(x) + botonLeida(x, "ico") +
        '</div><article class="col lectura"><span class="et azul">' + esc([m.n, m.dia, m.tema].filter(Boolean).join(" · ") || "Lectura") + "</span><h1>" + esc(tituloL(x)) + "</h1>" + (pie ? '<p class="autor">' + esc(pie) + "</p>" : "") + '<div class="regla"></div>';
      if (j) {
        // Si otro dispositivo ya lo generó, se trae sin costo
        if (x.res && !resumenDe(j) && !resCurso[x.id] && !resFallo[x.id] && navigator.onLine) setTimeout(function () { pideResumen(x); }, 0);
        der += '<p class="nota ficha">' + [[j.medio, j.edicion, meta(x).min && meta(x).min + "\u00a0min de lectura"].filter(Boolean).join("\u00a0· ")].concat(j.notas || [], x.fuera ? ["El documento ya no está en tu carpeta de Drive. Esta es la copia guardada en el dispositivo."] : []).filter(Boolean).map(esc).join("<br>") + "</p>" + resumenH(x, j) + bloques(j.bloques) +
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
    var pasos = inst ? "" : '<h2 class="et"><span>1 · Instálala</span></h2><ol class="pasos"><li>En Safari, toca <b>Compartir</b>.</li><li>Elige <b>Añadir a pantalla de inicio</b>.</li><li>Abre <b>JMH OS</b> desde el icono nuevo.</li></ol><h2 class="et"><span>2 · Actívala desde el icono</span></h2>';
    return '<div class="col"><span class="et gris">JMH · Advisory</span><h1>JMH · OS</h1><div class="regla"></div><p>Tu edición diaria, tu agenda y tu tablero.</p>' + pasos +
      '<label for="cod">Código de activación</label><textarea id="cod" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://script.google.com/…">' + esc(val || "") + "</textarea>" +
      (msg ? '<p class="err" role="alert">' + esc(msg) + "</p>" : "") + '<button class="btn" data-a="activar">Activar</button>' +
      '<p class="nota">Se pide una sola vez y queda guardado solo en este dispositivo. Da acceso a tu agenda y a tus tareas: no lo compartas.</p></div>';
  }

  // ── Navegación ──────────────────────────────────────────────────────────
  var SEC = [["inicio", "Inicio"], ["noticias", "Noticias"], ["registro", "Registro"], ["lecturas", "Lecturas"], ["agenda", "Agenda"], ["tablero", "Tablero"]];
  function ancha() { return innerWidth >= 1000; }
  function ruta() { var p = location.hash.replace(/^#\/?/, "").split("/"); return p[0] === "lecturas" ? { s: p[0], n: p[1] ? 1 : 0, id: p[1] || "" } : { s: p[0] || "inicio", n: parseInt(p[1], 10) || 0 }; }
  function ir(d, rep) {
    if (rep) { history.replaceState(null, "", "#/" + d); pinta(); } else if (location.hash === "#/" + d) { pinta(); } else location.hash = "#/" + d;
  }
  var pos = {}, ultima = "";
  function pinta(quieto) {
    if (!cfg) { document.body.className = "sin-tabs"; cuerpo.innerHTML = vActiva(); return; }
    document.body.className = "";
    var r = ruta(), clave = r.s + (r.n ? "/d" : "");
    if (!quieto && ultima) pos[ultima] = scrollY;
    var izq = $(".doble>:first-child"), yi = izq && ultima.split("/")[0] === r.s ? izq.scrollTop : 0, der = $(".doble>:last-child"), yd = quieto && der ? der.scrollTop : 0, y = scrollY;
    lecAct = "";
    if (!hoyEd && ["ajustes", "lecturas"].indexOf(r.s) < 0) cuerpo.innerHTML = '<div class="col">' + cab("JMH · OS", cargando ? "Cargando tu edición" : "Sin edición", cargando ? "" : banda()) + "</div>";
    else cuerpo.innerHTML = ({ noticias: vNoticias, registro: vRegistro, agenda: vAgenda, tablero: vTablero, lecturas: vLecturas, archivo: vArchivo, ajustes: vAjustes }[r.s] || vInicio)(r.s === "lecturas" ? r.id : r.n);
    tabs.innerHTML = '<div class="marca">JMH · OS<i></i></div>' + SEC.map(function (s) { return '<button data-ir="' + s[0] + '"' + (r.s === s[0] || (s[0] === "inicio" && r.s === "archivo") ? ' aria-current="page"' : "") + ">" + ico(s[0]) + "<span>" + s[1] + "</span></button>"; }).join("") +
      '<button class="extra" data-ir="ajustes"' + (r.s === "ajustes" ? ' aria-current="page"' : "") + ">" + ico("ajustes") + "<span>Ajustes</span></button>";
    izq = $(".doble>:first-child"); if (izq) izq.scrollTop = yi;
    der = $(".doble>:last-child"); if (der) der.scrollTop = yd;
    scrollTo(0, quieto ? y : r.n ? 0 : clave !== ultima && ultima === r.s + "/d" ? pos[clave] || 0 : 0);
    ultima = clave;
    if (cita && cita.id !== lecAct) cita = null; else if (cita) muestraCita(false);
    // Cada lectura se reanuda donde quedó
    if (!lecAct) lecPintada = "";
    else if (lecPintada !== lecAct && lecTxt[lecAct]) {
      var c = cajaLec(), f = lecPos[lecAct] || 0;
      if (c && (r.id || ancha())) c.scrollTop = f < 0.98 ? f * (c.scrollHeight - c.clientHeight) : 0;
      lecPintada = lecAct;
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
    var b = ev.target.closest("button"); if (!b) return;
    var d = b.dataset;
    if (d.ir && /^lecturas/.test(d.ir) && (ruta().s !== "lecturas" || b.closest("#tabs"))) lecVista = "pend";
    if (d.ir) return ir(d.ir, "rep" in d || (ancha() && ruta().n && d.ir.indexOf("/") > 0));
    if (d.hecha) return completa(d.hecha);
    if (d.leer) return marcaL(d.leer, d.v === "1");
    if (d.fav) return marcaFav(d.fav, d.v === "1");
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
    if (d.a === "sync") return sincroniza(true);
    if (d.a === "hoy") { archEd = null; return ir("inicio"); }
    if (d.a === "atras") return ir(d.dest, true);
    if (d.a === "comparte") return comparte();
    if (d.a === "activar") return activa(b);
    if (d.a === "salir") {
      if (b.dataset.ok) { try { Object.keys(localStorage).filter(function (k) { return k.indexOf(K) === 0; }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { /* nada */ } cfg = hoyEd = archEd = null; recibido = 0; leidas = {}; lec = []; lecCola = MARCA.leida.q = {}; favCola = MARCA.fav.q = {}; lecVista = "pend"; lecPos = {}; lecTxt = {}; lecHecho = {}; lecFallo = ""; lecIA = false; resCurso = {}; resFallo = {}; try { if (window.caches) caches.delete(CAJA); } catch (e) { /* nada */ } aplicaTam(1); return ir("inicio"); }
      b.dataset.ok = 1; b.textContent = "Toca otra vez para confirmar";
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
      traeLecturas().then(function () { pinta(true); });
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
