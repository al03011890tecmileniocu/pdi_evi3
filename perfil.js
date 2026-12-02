const $ = id => document.getElementById(id);
const suave = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

// Ubicación: rellena la ciudad con la Geolocation API
$("btnCiudad").onclick = () => {
  const s = $("estadoCiudad");
  if (!navigator.geolocation) { s.textContent = "Tu navegador no admite geolocalización. Escribe tu ciudad."; return; }
  s.textContent = "Buscando tu ubicación…";
  navigator.geolocation.getCurrentPosition(async p => {
    const { latitude: la, longitude: lo } = p.coords;
    let ciudad = `${la.toFixed(3)}, ${lo.toFixed(3)}`;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=es&lat=${la}&lon=${lo}`);
      const a = (await r.json()).address || {};
      ciudad = [a.city || a.town || a.village || a.municipality, a.state].filter(Boolean).join(", ") || ciudad;
    } catch (e) { /* si falla, se dejan las coordenadas */ }
    $("ciudad").value = ciudad;
    s.textContent = "Ubicación agregada. Puedes editarla.";
  }, () => { s.textContent = "No pudimos obtener tu ubicación. Escribe tu ciudad."; }, { timeout: 10000 });
};

// Crear perfil: el navegador valida los campos y aquí se muestra el resultado
$("formPerfil").addEventListener("submit", e => {
  e.preventDefault();
  const f = new FormData(e.target), nombre = f.get("nombre").trim();
  $("avatar").textContent = nombre.charAt(0).toUpperCase();
  $("bienvenida").textContent = `¡Bienvenido, ${nombre.split(" ")[0]}! Tu perfil está listo.`;
  const datos = [f.get("gusto"), ...f.getAll("tostado").map(t => "Tostado " + t.toLowerCase()), f.get("entrega"), f.get("ciudad")].filter(Boolean);
  $("resumen").replaceChildren(...datos.map(t => { const li = document.createElement("li"); li.className = "chip"; li.textContent = t; return li; }));
  $("tp").scrollIntoView({ behavior: suave });
});

// Lista de Spotify: acepta el enlace de cualquier lista pública
$("btnLista").onclick = () => {
  const m = $("lista").value.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(?:user\/[^/]+\/)?playlist\/([A-Za-z0-9]{22})/), s = $("estadoSp");
  if (!m) { s.textContent = "Ese enlace no parece de una lista de Spotify. En Spotify elige Compartir → Copiar enlace de la lista."; return; }
  $("spotify").src = "https://open.spotify.com/embed/playlist/" + m[1];
  s.textContent = "Lista actualizada.";
};
