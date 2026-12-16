// Pantallas de detalle del tablero. Usa las funciones de index.html (el, estado, fechaCorta...).

let mesCal = null; // mes que muestra el calendario: { a, m }

function sumarDias(iso, n) { return new Date(aFecha(iso) + n * DIA_MS).toISOString().slice(0, 10); }

function ruta() {
  const partes = location.hash.replace(/^#\/?/, "").split("/");
  return { v: partes[0] || "inicio", id: partes[1] ? decodeURIComponent(partes[1]) : null };
}

function enlace(href, clase, texto) { const a = el("a", clase, texto); a.href = href; return a; }

// Pasos de un trabajo, en el orden oficial, con su fecha y si está hecho
function pasosDe(datos, t) {
  return (datos.pasos_base || []).map(nombre => {
    const p = (t.pasos || {})[nombre] || {};
    return { nombre, fecha: p.fecha || "", hecho: !!p.hecho, nota: p.nota || "" };
  });
}

// Todo lo que tiene fecha: pasos de taller, instalaciones y entregas prometidas
function eventos(datos) {
  const lista = [];
  for (const t of datos.trabajos || []) {
    if (t.etapa === "Closed") continue;
    for (const p of pasosDe(datos, t)) {
      if (p.fecha) lista.push({ fecha: p.fecha, cf: t.cf, cliente: t.cliente, texto: p.nombre, hecho: p.hecho, tipo: "paso" });
    }
    if (t.entrega) lista.push({ fecha: t.entrega, cf: t.cf, cliente: t.cliente, texto: "Entrega prometida", tipo: "entrega" });
  }
  for (const i of datos.instalaciones || []) {
    if (i.fecha) lista.push({ fecha: i.fecha, cf: i.cf, cliente: i.cliente, texto: "Instalación" + (i.hora ? " " + i.hora : ""), hecho: !!i.hecha, tipo: "inst" });
  }
  return lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

function chip(e, conFecha) {
  const a = enlace("#/trabajo/" + encodeURIComponent(e.cf), "ev t-" + e.tipo + (e.hecho ? " hecho" : ""));
  if (conFecha) a.append(document.createTextNode(fechaCorta(e.fecha) + " · "));
  a.append(el("b", "", e.cf), document.createTextNode(" " + e.cliente + " · " + e.texto));
  return a;
}

function calendario(evs) {
  const hoy = hoyISO();
  if (!mesCal) { const [a, m] = hoy.split("-").map(Number); mesCal = { a, m: m - 1 }; }
  const cont = el("div");
  const cab = el("div", "cal-cab");
  const titulo = new Intl.DateTimeFormat("es-US", { timeZone: "UTC", month: "long", year: "numeric" })
    .format(new Date(Date.UTC(mesCal.a, mesCal.m, 1)));
  const boton = (texto, fn) => { const b = el("button", "", texto); b.onclick = () => { fn(); mostrar(); }; return b; };
  const mover = n => { const d = new Date(Date.UTC(mesCal.a, mesCal.m + n, 1)); mesCal = { a: d.getUTCFullYear(), m: d.getUTCMonth() }; };
  cab.append(el("div", "mes", titulo.charAt(0).toUpperCase() + titulo.slice(1)), boton("‹", () => mover(-1)), boton("Hoy", () => { mesCal = null; }), boton("›", () => mover(1)));
  const cal = el("div", "cal");
  ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"].forEach(d => cal.append(el("div", "dn", d)));
  const primero = new Date(Date.UTC(mesCal.a, mesCal.m, 1)).getUTCDay();
  const dias = new Date(Date.UTC(mesCal.a, mesCal.m + 1, 0)).getUTCDate();
  for (let i = 0; i < primero; i++) cal.append(el("div", "dia fuera"));
  for (let d = 1; d <= dias; d++) {
    const iso = mesCal.a + "-" + String(mesCal.m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
    const celda = el("div", "dia" + (iso === hoy ? " es-hoy" : ""));
    celda.append(el("div", "num", String(d)));
    evs.filter(e => e.fecha === iso).forEach(e => {
      const c = chip(e, false);
      c.title = e.cf + " " + e.cliente + " · " + e.texto;
      celda.append(c);
    });
    cal.append(celda);
  }
  const ley = el("div", "leyenda-cal");
  [["var(--terracota)", "Taller"], ["var(--verde)", "Instalación"], ["var(--texto)", "Entrega prometida"]].forEach(([color, texto]) => {
    const s = el("span"); const i = el("i"); i.style.background = color; s.append(i, document.createTextNode(texto)); ley.append(s);
  });
  cont.append(cab, cal, ley);
  return cont;
}

function listaPasos(datos, t, grande) {
  const caja = el("div", "pasos" + (grande ? " grande" : ""));
  for (const p of pasosDe(datos, t)) {
    const fila = el("div", "paso " + (p.hecho ? "hecho" : estado(p.fecha)));
    const cuando = p.hecho ? (p.fecha ? "Hecho " + fechaCorta(p.fecha) : "Hecho")
                 : p.fecha ? fechaCorta(p.fecha) + " · " + textoDias(p.fecha) : "Sin fecha";
    const nombre = el("span", "nombre", p.nombre + (p.nota ? " — " + p.nota : ""));
    fila.append(el("span", "marca", p.hecho ? "✓" : "○"), nombre, el("span", "cuando", cuando));
    caja.append(fila);
  }
  return caja;
}

function tarjetaTrabajo(datos, t) {
  const c = enlace("#/trabajo/" + encodeURIComponent(t.cf), "tarjeta " + estado(t.entrega));
  c.append(el("div", "cf", t.cf), el("div", "cliente", t.cliente), el("div", "proyecto", t.proyecto));
  const n = el("div", "etapa-nombre", "Etapa: "); n.append(el("b", "", t.etapa)); c.append(n);
  c.append(listaPasos(datos, t, false));
  if (t.entrega) {
    const pie = el("div", "pie");
    pie.append(el("span", "plazo", "Entrega " + fechaCorta(t.entrega)), el("span", "dias", textoDias(t.entrega)));
    c.append(pie);
  }
  return c;
}

// ---------- Taller ----------
function vistaTaller(datos, cont) {
  const evs = eventos(datos);
  const hoy = hoyISO(), man = sumarDias(hoy, 1), fin = sumarDias(hoy, 7);
  cont.append(el("h1", "", "Taller"), el("div", "sub", "Qué se hace hoy, qué viene y cómo va cada trabajo."));

  const fila = el("div", "tres");
  const caja = (titulo, lista, sin, clase, conFecha) => {
    const b = el("div", "bloque " + clase);
    b.append(el("h3", "", titulo));
    if (!lista.length) b.append(el("div", "vacio", sin));
    lista.forEach(e => b.append(chip(e, conFecha)));
    return b;
  };
  const diaLargo = iso => { const t = diaSemana(iso) + " " + fechaCorta(iso); return t.charAt(0).toUpperCase() + t.slice(1); };
  fila.append(
    caja("Hoy · " + diaLargo(hoy), evs.filter(e => e.fecha === hoy), "Nada anotado para hoy.", "hoy", false),
    caja("Mañana · " + diaLargo(man), evs.filter(e => e.fecha === man), "Nada anotado.", "", false),
    caja("Próximos 7 días", evs.filter(e => e.fecha > man && e.fecha <= fin), "Nada anotado.", "", true)
  );
  cont.append(fila);

  const atrasados = evs.filter(e => e.tipo === "paso" && !e.hecho && e.fecha < hoy);
  if (atrasados.length) {
    const s = el("div", "seccion bloque"); s.append(el("h3", "", "Atrasado"));
    atrasados.forEach(e => s.append(chip(e, true)));
    cont.append(s);
  }

  const dos = el("div", "dos seccion");
  const izq = el("div"); izq.append(calendario(evs));
  const der = el("div", "pila"); der.append(el("h3", "", "Trabajos en curso"));
  const trabajos = (datos.trabajos || []).filter(t => t.etapa !== "Closed")
    .sort((a, b) => (a.entrega || "9999").localeCompare(b.entrega || "9999"));
  if (!trabajos.length) der.append(el("div", "vacio", "No hay trabajos en curso."));
  trabajos.forEach(t => der.append(tarjetaTrabajo(datos, t)));
  dos.append(izq, der);
  cont.append(dos);
}

// ---------- Un trabajo ----------
function vistaTrabajo(datos, cont, cf) {
  const t = (datos.trabajos || []).find(x => x.cf === cf);
  if (!t) { cont.append(el("h1", "", cf || "Trabajo"), el("div", "vacio", "Este código no está entre los trabajos en curso.")); return; }
  cont.append(el("div", "cf", t.cf), el("h1", "", t.cliente + " · " + t.proyecto));
  const sub = "Etapa: " + t.etapa + (t.entrega ? " · Entrega " + fechaCorta(t.entrega) + " (" + textoDias(t.entrega).toLowerCase() + ")" : "");
  cont.append(el("div", "sub", sub));
  if (t.nota) cont.append(el("div", "sub", t.nota));

  const dos = el("div", "dos");
  const izq = el("div", "bloque"); izq.append(el("h3", "", "Pasos del trabajo"), listaPasos(datos, t, true));
  const der = el("div", "pila");

  const inst = (datos.instalaciones || []).filter(i => i.cf === cf);
  const b1 = el("div", "bloque"); b1.append(el("h3", "", "Instalación"));
  if (!inst.length) b1.append(el("div", "vacio", "Sin fecha de instalación."));
  inst.forEach(i => b1.append(el("div", "grande", i.fecha ? diaSemana(i.fecha) + " " + fechaCorta(i.fecha) + (i.hora ? " · " + i.hora : "") : "Fecha por definir"),
                              el("div", "nota", [i.equipo ? "Equipo: " + i.equipo : "", i.nota || ""].filter(Boolean).join(" · "))));
  der.append(b1);

  const tareas = (datos.tareas || []).filter(x => x.cf === cf && !x.hecha);
  const b2 = el("div", "bloque"); b2.append(el("h3", "", "Tareas pendientes"));
  if (!tareas.length) b2.append(el("div", "vacio", "Ninguna."));
  const pila = el("div", "pila"); tareas.forEach(x => pila.append(tarjetaTarea(x, false))); b2.append(pila);
  der.append(b2);

  dos.append(izq, der);
  cont.append(dos);
}

// ---------- Instalaciones ----------
function vistaInstalaciones(datos, cont) {
  cont.append(el("h1", "", "Instalaciones"), el("div", "sub", "Fechas de instalación y entregas prometidas."));
  const evs = eventos(datos).filter(e => e.tipo !== "paso");
  const dos = el("div", "dos");
  const izq = el("div"); izq.append(calendario(evs));
  const der = el("div", "pila"); der.append(el("h3", "", "Próximas instalaciones"));
  const hoy = hoyISO();
  const lista = (datos.instalaciones || []).filter(i => !i.hecha && (!i.fecha || i.fecha >= hoy))
    .sort((a, b) => (a.fecha || "9999").localeCompare(b.fecha || "9999"));
  if (!lista.length) der.append(el("div", "vacio", "No hay instalaciones programadas."));
  for (const i of lista) {
    const c = enlace("#/trabajo/" + encodeURIComponent(i.cf), "tarjeta " + estado(i.fecha));
    c.append(el("div", "inst-fecha", i.fecha ? fechaCorta(i.fecha) : "Por definir"));
    if (i.fecha) c.append(el("div", "inst-dia", diaSemana(i.fecha) + (i.hora ? " · " + i.hora : "") + " · " + textoDias(i.fecha).toLowerCase()));
    c.append(el("div", "cf", i.cf), el("div", "cliente", i.cliente), el("div", "proyecto", i.proyecto));
    if (i.equipo) c.append(el("div", "nota", "Equipo: " + i.equipo));
    if (i.nota) c.append(el("div", "nota", i.nota));
    der.append(c);
  }
  dos.append(izq, der);
  cont.append(dos);
}

// ---------- Presupuestos ----------
function vistaPresupuestos(datos, cont) {
  cont.append(el("h1", "", "Presupuestos"), el("div", "sub", "Seguimiento de cada presupuesto, desde que se pide hasta que se aprueba."));
  const todos = datos.presupuestos || [];
  const fila = el("div", "tres");
  [["por_hacer", "Por hacer"], ["pendiente", "Esperando aprobación"], ["aprobado", "Aprobados"]].forEach(([clave, titulo]) => {
    const col = el("div", "pila");
    const lista = todos.filter(p => p.estado === clave)
      .sort((a, b) => clave === "aprobado" ? (b.fecha || "").localeCompare(a.fecha || "") : (a.fecha || "9999").localeCompare(b.fecha || "9999"));
    col.append(el("h3", "", titulo + " · " + lista.length));
    if (!lista.length) col.append(el("div", "vacio", "Ninguno."));
    for (const p of lista) {
      const c = el("div", "tarjeta " + (clave === "aprobado" ? "ok" : estado(p.seguimiento || p.fecha)));
      c.append(el("div", "cf", p.cf || "Sin código"), el("div", "cliente", p.cliente), el("div", "proyecto", p.proyecto));
      if (p.fecha) c.append(el("div", "nota", (clave === "aprobado" ? "Aprobado " : clave === "pendiente" ? "Respuesta esperada " : "Entregar ") + fechaCorta(p.fecha)));
      if (p.seguimiento) c.append(el("div", "nota", "Próximo seguimiento: " + fechaCorta(p.seguimiento) + " · " + textoDias(p.seguimiento).toLowerCase()));
      if (p.nota) c.append(el("div", "nota", p.nota));
      if ((p.historial || []).length) {
        const h = el("div", "hist");
        p.historial.forEach(x => h.append(el("div", "", (x.fecha ? fechaCorta(x.fecha) + " · " : "") + x.texto)));
        c.append(h);
      }
      col.append(c);
    }
    fila.append(col);
  });
  cont.append(fila);
}

// ---------- Tareas ----------
function tarjetaTarea(t, conCf) {
  const c = el("div", "tarjeta tarea " + (t.hecha ? "hecha" : estado(t.fecha)));
  const der = el("div");
  der.append(el("div", "texto", t.texto));
  const d = el("div", "datos");
  if (conCf && t.cf) d.append(el("span", "cf", t.cf));
  const extra = [];
  if (t.responsable) extra.push(t.responsable);
  if (t.fecha) extra.push(fechaCorta(t.fecha) + (t.hecha ? "" : " · " + textoDias(t.fecha)));
  if (extra.length) d.append(document.createTextNode(extra.join(" · ")));
  if (d.childNodes.length) der.append(d);
  c.append(el("div", "caja"), der);
  return c;
}

function vistaTareas(datos, cont) {
  const todas = datos.tareas || [];
  const pend = todas.filter(t => !t.hecha), hechas = todas.filter(t => t.hecha);
  cont.append(el("h1", "", "Tareas"), el("div", "sub", pend.length + " pendientes · " + hechas.length + " hechas"));
  const nombres = {};
  [...(datos.presupuestos || []), ...(datos.trabajos || [])].forEach(x => { if (x.cf) nombres[x.cf] = x.cliente; });
  const grupos = {};
  pend.forEach(t => { (grupos[t.cf || ""] = grupos[t.cf || ""] || []).push(t); });
  const fila = el("div", "tres");
  Object.keys(grupos).sort((a, b) => (a || "zzz").localeCompare(b || "zzz")).forEach(cf => {
    const col = el("div", "pila");
    col.append(el("h3", "", cf ? cf + (nombres[cf] ? " · " + nombres[cf] : "") : "Generales"));
    grupos[cf].sort((a, b) => (a.fecha || "9999").localeCompare(b.fecha || "9999")).forEach(t => col.append(tarjetaTarea(t, false)));
    fila.append(col);
  });
  if (!pend.length) cont.append(el("div", "vacio", "No hay tareas pendientes."));
  cont.append(fila);
  if (hechas.length) {
    const s = el("div", "seccion"); s.append(el("h3", "", "Hechas"));
    const f2 = el("div", "tres"); hechas.forEach(t => f2.append(tarjetaTarea(t, true))); s.append(f2);
    cont.append(s);
  }
}

// ---------- Cambio de pantalla ----------
const VISTAS = { taller: vistaTaller, trabajo: vistaTrabajo, instalaciones: vistaInstalaciones, presupuestos: vistaPresupuestos, tareas: vistaTareas };
const MENU = [["taller", "Taller"], ["instalaciones", "Instalaciones"], ["presupuestos", "Presupuestos"], ["tareas", "Tareas"]];
let rutaAnterior = "";

function mostrar() {
  if (typeof ultimos === "undefined" || !ultimos) return;
  const r = ruta();
  const fn = VISTAS[r.v];
  const columnas = document.getElementById("columnas"), vista = document.getElementById("vista");
  columnas.hidden = !!fn;
  vista.hidden = !fn;
  if (!fn) { rutaAnterior = ""; return; }
  const viejo = vista.querySelector(".contenido");
  const scroll = viejo && rutaAnterior === location.hash ? viejo.scrollTop : 0;
  rutaAnterior = location.hash;
  const barra = el("div", "barra");
  barra.append(enlace("#/", "volver", "← Tablero"));
  MENU.forEach(([clave, texto]) => barra.append(enlace("#/" + clave, (r.v === clave || (r.v === "trabajo" && clave === "taller")) ? "activo" : "", texto)));
  const cont = el("div", "contenido");
  fn(ultimos, cont, r.id);
  vista.replaceChildren(barra, cont);
  cont.scrollTop = scroll;
}
window.addEventListener("hashchange", mostrar);

// Si nadie toca nada en 2 minutos, vuelve al tablero principal.
// Con ?fijo=1 en la dirección no vuelve (para un monitor que se queda en una sección).
let reposo = null;
function reiniciarReposo() {
  clearTimeout(reposo);
  if (new URLSearchParams(location.search).has("fijo")) return;
  reposo = setTimeout(() => { if (ruta().v !== "inicio") location.hash = "#/"; }, 120000);
}
["click", "mousemove", "keydown", "touchstart", "wheel", "hashchange"].forEach(e => window.addEventListener(e, reiniciarReposo, { passive: true }));
reiniciarReposo();
