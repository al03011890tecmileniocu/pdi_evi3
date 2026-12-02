// ===== Configuración =====
const FSQ_KEY = "";                 // Opcional: pega aquí tu Service Key de Foursquare
const FSQ_VERSION = "2025-06-17";
const RADIO = 2000;                 // metros a la redonda
const RESPALDO = [19.5438, -96.9102]; // Xalapa, Veracruz (si no hay permiso de ubicación)

const $ = id => document.getElementById(id);
const mapa = L.map("mapa").setView(RESPALDO, 13);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19, attribution: "© OpenStreetMap contributors"
}).addTo(mapa);

let usuario = null, circulo = null, lugares = [];
const capa = L.layerGroup().addTo(mapa);
const fmt = d => d < 1000 ? Math.round(d) + " m" : (d / 1000).toFixed(1) + " km";

// ===== 1. Geolocalización (HTML5) =====
function ubicar() {
  if (!("geolocation" in navigator)) return fallo("Tu navegador no admite geolocalización.");
  $("estado").textContent = "Buscando tu ubicación…";
  navigator.geolocation.getCurrentPosition(
    p => { $("estado").textContent = "Ubicación encontrada."; fijar(p.coords.latitude, p.coords.longitude, p.coords.accuracy); },
    e => fallo(e.code === 1 ? "No diste permiso para usar tu ubicación." : "No pudimos obtener tu ubicación."),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}
function fallo(msg) {
  $("estado").textContent = msg + " Te mostramos Xalapa, Veracruz como ejemplo. Puedes arrastrar el marcador a otro lugar.";
  fijar(RESPALDO[0], RESPALDO[1], null);
}
function fijar(lat, lon, prec) {
  $("lat").textContent = lat.toFixed(5);
  $("lon").textContent = lon.toFixed(5);
  $("prec").textContent = prec ? "± " + Math.round(prec) + " m" : "—";
  $("coords").hidden = false;
  if (!usuario) {
    usuario = L.marker([lat, lon], { draggable: true, title: "Tu ubicación (arrástrala para cambiarla)" })
      .addTo(mapa).bindPopup("Tú estás aquí");
    usuario.on("dragend", () => { const q = usuario.getLatLng(); fijar(q.lat, q.lng, null); });
  } else usuario.setLatLng([lat, lon]);
  if (circulo) circulo.remove();
  circulo = prec ? L.circle([lat, lon], { radius: prec }).addTo(mapa) : null;
  mapa.setView([lat, lon], 15);
  cargar(lat, lon);
}

// ===== 2. Puntos de interés =====
async function foursquare(lat, lon) {
  const r = await fetch(`https://places-api.foursquare.com/places/search?ll=${lat},${lon}&radius=${RADIO}&query=coffee&limit=20`, {
    headers: { Accept: "application/json", Authorization: "Bearer " + FSQ_KEY, "X-Places-Api-Version": FSQ_VERSION }
  });
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).results.map(x => ({
    nombre: x.name, lat: x.latitude, lon: x.longitude,
    cat: (x.categories && x.categories[0] && x.categories[0].name) || "Lugar",
    dir: (x.location && x.location.formatted_address) || "", tel: x.tel || "", web: x.website || "", horario: ""
  }));
}
async function overpass(lat, lon) { // OpenStreetMap: no necesita clave
  const f = `(around:${RADIO},${lat},${lon})`;
  const q = `[out:json][timeout:15];(node["amenity"="cafe"]${f};node["shop"~"coffee|tea"]${f};);out 40;`;
  const r = await fetch("https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(q));
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).elements.filter(x => x.tags && x.tags.name).map(x => {
    const t = x.tags;
    return { nombre: t.name, lat: x.lat, lon: x.lon, cat: t.shop ? "Tienda de café y té" : "Cafetería",
      dir: [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" "),
      tel: t.phone || t["contact:phone"] || "", web: t.website || t["contact:website"] || "", horario: t.opening_hours || "" };
  });
}
async function cargar(lat, lon) {
  $("estadoLista").textContent = "Buscando lugares cercanos…";
  let datos = null, fuente = "";
  if (FSQ_KEY) { try { datos = await foursquare(lat, lon); fuente = "Foursquare"; } catch (e) { /* usa OpenStreetMap */ } }
  if (!datos) {
    try { datos = await overpass(lat, lon); fuente = "OpenStreetMap"; }
    catch (e) { $("estadoLista").textContent = "No se pudieron cargar los lugares. Revisa tu conexión e inténtalo de nuevo."; return; }
  }
  datos.forEach(p => p.dist = mapa.distance([lat, lon], [p.lat, p.lon]));
  lugares = datos.sort((a, b) => a.dist - b.dist).slice(0, 20);
  mostrar(fuente);
}

// ===== 3. Interacción: lista, marcadores y detalle =====
function mostrar(fuente) {
  capa.clearLayers();
  const ul = $("lista"); ul.replaceChildren();
  $("estadoLista").textContent = lugares.length
    ? `${lugares.length} lugares a ${RADIO / 1000} km o menos · Fuente: ${fuente}`
    : "No encontramos cafeterías en este radio. Mueve el marcador a otra zona.";
  lugares.forEach(p => {
    p.marca = L.marker([p.lat, p.lon], { title: p.nombre }).addTo(capa).bindPopup(p.nombre).on("click", () => elegir(p));
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.className = "lugar"; b.setAttribute("aria-pressed", "false"); b.textContent = `${p.nombre} · ${fmt(p.dist)}`;
    b.onclick = () => elegir(p); p.boton = b;
    li.append(b); ul.append(li);
  });
  $("detalle").replaceChildren("Selecciona un lugar para ver más detalles.");
}
function elegir(p) {
  lugares.forEach(x => { x.boton.classList.toggle("activo", x === p); x.boton.setAttribute("aria-pressed", x === p); });
  (matchMedia("(prefers-reduced-motion: reduce)").matches ? mapa.setView : mapa.flyTo).call(mapa, [p.lat, p.lon], 16); p.marca.openPopup();
  const d = $("detalle"); d.replaceChildren();
  const h = document.createElement("h3"); h.textContent = p.nombre; d.append(h);
  [["Tipo", p.cat], ["Distancia", fmt(p.dist)], ["Dirección", p.dir], ["Teléfono", p.tel], ["Horario", p.horario]].forEach(([k, v]) => {
    if (!v) return;
    const e = document.createElement("p"); e.className = "etq"; e.textContent = k + ": " + v; d.append(e);
  });
  const enlace = (txt, href) => { const a = document.createElement("a"); a.className = "btn osc"; a.style.marginRight = "8px"; a.target = "_blank"; a.rel = "noopener"; a.textContent = txt; a.href = href; d.append(a); };
  enlace("Cómo llegar", `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`);
  if (/^https?:\/\//.test(p.web)) enlace("Sitio web", p.web);
}
$("btnUbicar").onclick = ubicar;
