const cityInput = document.getElementById('cityInput');
const geoBtn = document.getElementById('geoBtn');
const suggestionsEl = document.getElementById('suggestions');
const favoritesBtn = document.getElementById('favoritesBtn');
const favoritesMenu = document.getElementById('favoritesMenu');
const menuBackdrop = document.getElementById('menuBackdrop');
const mainPanel = document.getElementById('mainPanel');
const hourlyPanel = document.getElementById('hourlyPanel');
const hourlyScroll = document.getElementById('hourlyScroll');
const dailyPanel = document.getElementById('dailyPanel');
const dailyList = document.getElementById('dailyList');
const dailyNote = document.getElementById('dailyNote');
const unitToggle = document.getElementById('unitToggle');
const langToggle = document.getElementById('langToggle');
const clockNow = document.getElementById('clockNow');
const starsLayer = document.getElementById('starsLayer');
const photoLayer = document.getElementById('photoLayer');
const robotAvatar = document.getElementById('robotAvatar');
const updateBanner = document.getElementById('updateBanner');
const updateBannerText = document.getElementById('updateBannerText');
const updateBannerBtn = document.getElementById('updateBannerBtn');
const aqiModal = document.getElementById('aqiModal');
const aqiModalTitle = document.getElementById('aqiModalTitle');
const aqiModalBody = document.getElementById('aqiModalBody');
const aqiModalClose = document.getElementById('aqiModalClose');
const precipModal = document.getElementById('precipModal');
const precipModalTitle = document.getElementById('precipModalTitle');
const precipModalBody = document.getElementById('precipModalBody');
const precipModalClose = document.getElementById('precipModalClose');

const FAVORITES_KEY = 'climoscope:favorites';
const LAST_CITY_KEY = 'climoscope:lastCity';
const LAST_WEATHER_KEY = 'climoscope:lastWeather'; // last forecast downloaded, shown when offline
const NORMALS_KEY = 'climoscope:normals'; // the "normal" high per place and date, computed once and kept
const OFFLINE_MAX_AGE_MS = 5 * 24 * 60 * 60 * 1000; // the forecast covers 7 days; past 5 the next 24 hours run out
const UNIT_KEY = 'climoscope:unit';
const LANG_KEY = 'climoscope:lang';

let unit = loadUnit(); // C or F, persisted across reloads
let lang = loadLang(); // 'en' or 'es', persisted across reloads
let lastData = null; // cache of last fetched raw data for unit re-render
let favoriteCities = loadFavorites();
let searchDebounce = null;
let searchRequestId = 0; // guards against out-of-order autocomplete responses
let activeSuggestion = -1; // index highlighted with the arrow keys, -1 if none
let suggestionsQuery = ''; // the query the suggestions on screen belong to
let weatherRequestId = 0; // guards against out-of-order weather responses (and geolocation/reverse-geocoding ones)

const WEATHER_MAX_AGE_MS = 15 * 60 * 1000; // older than this, the weather on screen is refreshed in the background
const FORECAST_TIMEOUT_MS = 15000;
const SECONDARY_TIMEOUT_MS = 5000; // air quality and reverse geocoding: nice to have, not worth a long wait

// Inline SVGs instead of emoji so these icons pick up currentColor (and
// therefore the same hover/active color transitions as everything else in
// the toggle-btn/fav-btn family) instead of rendering as fixed-color glyphs
// that look different per OS/font.
const STAR_SVG = '<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/></svg>';
const SHARE_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="10.5" x2="15.4" y2="6.5"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/></svg>';
const CHECK_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
const CHEVRON_UP_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>';
const CHEVRON_DOWN_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';

// Static stand-in for the RoboHash avatar (#robotAvatar is an <img>, which
// can't hold inline SVG/currentColor like the icons above — used as a data
// URI instead, with the color baked in to match --text-dim). Shown if
// RoboHash errors, or hasn't responded within ROBOT_TIMEOUT_MS (it's flaky
// enough from some networks that waiting on the browser's own, much longer,
// connection timeout left the spot next to the logo empty for a long time).
const ROBOT_FALLBACK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#8b98ad" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="2" x2="12" y2="5"/><rect x="4" y="5" width="16" height="14" rx="4"/><circle cx="9" cy="12" r="1" fill="#8b98ad" stroke="none"/><circle cx="15" cy="12" r="1" fill="#8b98ad" stroke="none"/><line x1="9" y1="16" x2="15" y2="16"/></svg>';
const ROBOT_FALLBACK_SRC = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(ROBOT_FALLBACK_SVG)}`;
const ROBOT_TIMEOUT_MS = 4000;

// Weather icons: one hand-drawn line set instead of emoji, whose look (and
// size) depends on the OS. The cloud is filled with the panel color so it
// hides whatever is drawn before it (the sun or moon peeking out behind).
const CLOUD = '<path d="M7 18a4 4 0 0 1-.5-7.97 5.5 5.5 0 0 1 10.6-.98A4.5 4.5 0 0 1 17 18Z" fill="var(--panel)" stroke="#c5cdd9"/>';
const HIGH_CLOUD = `<g transform="translate(0 -3.5)">${CLOUD}</g>`; // leaves room for rain, snow... below
const SUN_BEHIND = '<g stroke="var(--amber)"><circle cx="16.5" cy="7.5" r="3.2"/><path d="M16.5 1.2v1.3M21 3l-.9.9M22.8 7.5h-1.3M21 12l-.9-.9M12 3l.9.9"/></g>';
const RAIN_STROKE = 'stroke="var(--cool)"';

const WEATHER_ICONS = {
  sun: '<g stroke="var(--amber)"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></g>',
  moon: '<path d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.3 6.3 0 0 0 9.7 9.7Z" stroke="#b9cdea"/>',
  partlyDay: `${SUN_BEHIND}<g transform="translate(-.5 2)">${CLOUD}</g>`,
  partlyNight: `<path transform="translate(10.5 -.8) scale(.58)" d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.3 6.3 0 0 0 9.7 9.7Z" stroke="#b9cdea" stroke-width="2.7"/><g transform="translate(-.5 2)">${CLOUD}</g>`,
  cloud: CLOUD,
  fog: `${HIGH_CLOUD}<path d="M4 18h16M7 21.5h10" stroke="#8b98ad"/>`,
  drizzle: `${HIGH_CLOUD}<path d="M8.5 18v1M12 20.5v1M15.5 18v1" ${RAIN_STROKE}/>`,
  rain: `${HIGH_CLOUD}<path d="M8.8 17.8l-1.3 3.7M12.8 17.8l-1.3 3.7M16.8 17.8l-1.3 3.7" ${RAIN_STROKE}/>`,
  showers: `<g transform="translate(0 -.4)">${SUN_BEHIND}</g>${HIGH_CLOUD}<path d="M9.8 17.8l-1.3 3.7M14.8 17.8l-1.3 3.7" ${RAIN_STROKE}/>`,
  snow: `${HIGH_CLOUD}<path d="M8 18.2h.01M12 18.2h.01M16 18.2h.01M10 21.5h.01M14 21.5h.01" stroke="#e3edf7" stroke-width="2.4"/>`,
  storm: `${HIGH_CLOUD}<path d="M12.8 12.5l-2.8 4.5h4l-2.8 4.8" stroke="var(--amber)"/>`,
  unknown: '<path d="M14 13.8V5a2 2 0 0 0-4 0v8.8a4.2 4.2 0 1 0 4 0ZM12 9v8" stroke="#c5cdd9"/>',
};

function weatherIcon(name) {
  return `<svg class="wx-icon" data-icon="${name}" viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WEATHER_ICONS[name]}</svg>`;
}

// Names from WEATHER_ICONS. `night` replaces `icon` after dark, for the ones that show a sun.
const WEATHER = {
  0: { icon: 'sun', night: 'moon', en: 'Clear sky', es: 'Despejado' },
  1: { icon: 'sun', night: 'moon', en: 'Mostly clear', es: 'Mayormente despejado' },
  2: { icon: 'partlyDay', night: 'partlyNight', en: 'Partly cloudy', es: 'Parcialmente nublado' },
  3: { icon: 'cloud', en: 'Cloudy', es: 'Nublado' },
  45: { icon: 'fog', en: 'Fog', es: 'Niebla' },
  48: { icon: 'fog', en: 'Freezing fog', es: 'Niebla helada' },
  51: { icon: 'drizzle', en: 'Light drizzle', es: 'Llovizna ligera' },
  53: { icon: 'drizzle', en: 'Drizzle', es: 'Llovizna' },
  55: { icon: 'drizzle', en: 'Heavy drizzle', es: 'Llovizna intensa' },
  56: { icon: 'drizzle', en: 'Freezing drizzle', es: 'Llovizna helada' },
  57: { icon: 'drizzle', en: 'Heavy freezing drizzle', es: 'Llovizna helada intensa' },
  61: { icon: 'rain', en: 'Light rain', es: 'Lluvia ligera' },
  63: { icon: 'rain', en: 'Rain', es: 'Lluvia' },
  65: { icon: 'rain', en: 'Heavy rain', es: 'Lluvia intensa' },
  66: { icon: 'rain', en: 'Freezing rain', es: 'Lluvia helada' },
  67: { icon: 'rain', en: 'Heavy freezing rain', es: 'Lluvia helada intensa' },
  71: { icon: 'snow', en: 'Light snow', es: 'Nevada ligera' },
  73: { icon: 'snow', en: 'Snow', es: 'Nevada' },
  75: { icon: 'snow', en: 'Heavy snow', es: 'Nevada intensa' },
  77: { icon: 'snow', en: 'Snow grains', es: 'Granos de nieve' },
  80: { icon: 'showers', night: 'rain', en: 'Light showers', es: 'Chubascos ligeros' },
  81: { icon: 'rain', en: 'Showers', es: 'Chubascos' },
  82: { icon: 'rain', en: 'Violent showers', es: 'Chubascos violentos' },
  85: { icon: 'snow', en: 'Snow showers', es: 'Chubascos de nieve' },
  86: { icon: 'snow', en: 'Heavy snow showers', es: 'Chubascos de nieve intensos' },
  95: { icon: 'storm', en: 'Thunderstorm', es: 'Tormenta' },
  96: { icon: 'storm', en: 'Thunderstorm with hail', es: 'Tormenta con granizo' },
  99: { icon: 'storm', en: 'Severe thunderstorm with hail', es: 'Tormenta fuerte con granizo' },
};

const STRINGS = {
  en: {
    placeholder: 'Search city...',
    searchAria: 'Search city',
    startMessage: 'Search a city to start',
    loading: 'Loading...',
    offlineNote: 'Offline · last updated: {when}',
    rainFrom: 'Rain expected around {time}',
    rainUntil: 'Rain stopping around {time}',
    rainAll: 'Rain for the next 2 hours',
    snowFrom: 'Snow expected around {time}',
    snowUntil: 'Snow stopping around {time}',
    snowAll: 'Snow for the next 2 hours',
    weatherError: 'Could not load the weather. Check your connection and try again.',
    noResults: 'No results',
    searchError: 'Could not search. Check your connection.',
    hoursTitle: 'Next hours',
    daysTitle: '7 days',
    feelsLike: 'Feels like',
    humidity: 'Humidity',
    wind: 'Wind',
    gusts: 'Gusts',
    pressure: 'Pressure',
    uvIndex: 'UV index',
    airQuality: 'Air quality',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    spreadNote: '±: how much the high could vary, according to {n} scenarios of the ICON model',
    waves: 'Waves',
    wavePeriod: 'Wave period',
    seaTemp: 'Water',
    seaHint: 'Approximate sea conditions near the coast. Not suitable for navigation.',
    normalWarmer: '{d} above normal',
    normalColder: '{d} below normal',
    normalSame: 'Normal for the season',
    normalHint: "Today's high compared with the average for these dates over the last 10 years",
    daylight: 'Daylight',
    daylightTomorrow: 'tomorrow {delta}',
    daylightSame: 'same',
    stormNow: 'Thunderstorm now',
    stormFrom: 'Thunderstorms possible around {time}',
    stormHailNow: 'Thunderstorm with hail now',
    stormHailFrom: 'Thunderstorms with hail possible around {time}',
    fogNow: 'Fog: visibility {vis}',
    fogFrom: 'Fog expected around {time}, visibility {vis}',
    now: 'Now',
    today: 'Today',
    footer: 'Data from Open-Meteo & OpenStreetMap',
    locale: 'en-US',
    favoritesAria: 'Favorites',
    noFavorites: 'No favorites yet',
    moveUp: 'Move up',
    moveDown: 'Move down',
    favoriteAria: 'Toggle favorite',
    geoAria: 'Use my location',
    unitAria: 'Switch temperature unit',
    langAria: 'Switch language',
    locating: 'Locating...',
    myLocation: 'My location',
    geoError: 'Could not get your location. Check permissions and try again.',
    updateAvailable: 'New version available',
    reloadBtn: 'Reload',
    shareAria: 'Share this city',
    closeAria: 'Close',
    europeanAqi: 'European AQI',
    usAqi: 'US AQI',
    pollenTitle: 'Pollen',
    alderPollen: 'Alder',
    birchPollen: 'Birch',
    grassPollen: 'Grass',
    mugwortPollen: 'Mugwort',
    olivePollen: 'Olive',
    ragweedPollen: 'Ragweed',
    precipitation: 'Precipitation',
    precipTotal: 'Total',
    precipRain: 'Rain',
    precipShowers: 'Showers',
    precipSnow: 'Snow',
    precipHours: 'Hours with precipitation',
    grainsUnit: 'grains/m³',
  },
  es: {
    placeholder: 'Buscar ciudad...',
    searchAria: 'Buscar ciudad',
    startMessage: 'Busca una ciudad para empezar',
    loading: 'Cargando...',
    offlineNote: 'Sin conexión · última actualización: {when}',
    rainFrom: 'Lluvia hacia las {time}',
    rainUntil: 'Dejará de llover hacia las {time}',
    rainAll: 'Lluvia durante las próximas 2 horas',
    snowFrom: 'Nieve hacia las {time}',
    snowUntil: 'Dejará de nevar hacia las {time}',
    snowAll: 'Nieve durante las próximas 2 horas',
    weatherError: 'No se pudo cargar el clima. Revisa tu conexión e inténtalo de nuevo.',
    noResults: 'Sin resultados',
    searchError: 'No se pudo buscar. Revisa tu conexión.',
    hoursTitle: 'Próximas horas',
    daysTitle: '7 días',
    feelsLike: 'Sensación',
    humidity: 'Humedad',
    wind: 'Viento',
    gusts: 'Ráfagas',
    pressure: 'Presión',
    uvIndex: 'Índice UV',
    airQuality: 'Calidad del aire',
    sunrise: 'Amanecer',
    sunset: 'Atardecer',
    spreadNote: '±: cuánto puede variar la máxima, según {n} escenarios del modelo ICON',
    waves: 'Oleaje',
    wavePeriod: 'Periodo',
    seaTemp: 'Agua',
    seaHint: 'Estado aproximado del mar cerca de la costa. No apto para navegar.',
    normalWarmer: '{d} sobre lo normal',
    normalColder: '{d} bajo lo normal',
    normalSame: 'Normal para la época',
    normalHint: 'Máxima de hoy frente a la media de estas fechas en los últimos 10 años',
    daylight: 'Luz del día',
    daylightTomorrow: 'mañana {delta}',
    daylightSame: 'igual',
    stormNow: 'Tormenta ahora',
    stormFrom: 'Tormentas posibles hacia las {time}',
    stormHailNow: 'Tormenta con granizo ahora',
    stormHailFrom: 'Tormentas con granizo posibles hacia las {time}',
    fogNow: 'Niebla: visibilidad de {vis}',
    fogFrom: 'Niebla hacia las {time}, con visibilidad de {vis}',
    now: 'Ahora',
    today: 'Hoy',
    footer: 'Datos de Open-Meteo y OpenStreetMap',
    locale: 'es-ES',
    favoritesAria: 'Favoritos',
    noFavorites: 'Aún no tienes favoritos',
    moveUp: 'Subir',
    moveDown: 'Bajar',
    favoriteAria: 'Marcar como favorito',
    geoAria: 'Usar mi ubicación',
    unitAria: 'Cambiar unidad de temperatura',
    langAria: 'Cambiar idioma',
    locating: 'Localizando...',
    myLocation: 'Mi ubicación',
    geoError: 'No se pudo obtener tu ubicación. Revisa los permisos e inténtalo de nuevo.',
    updateAvailable: 'Hay una versión nueva disponible',
    reloadBtn: 'Recargar',
    shareAria: 'Compartir esta ciudad',
    closeAria: 'Cerrar',
    europeanAqi: 'AQI europeo',
    usAqi: 'AQI de EE.UU.',
    pollenTitle: 'Polen',
    alderPollen: 'Aliso',
    birchPollen: 'Abedul',
    grassPollen: 'Gramíneas',
    mugwortPollen: 'Artemisa',
    olivePollen: 'Olivo',
    ragweedPollen: 'Ambrosía',
    precipitation: 'Precipitación',
    precipTotal: 'Total',
    precipRain: 'Lluvia',
    precipShowers: 'Chubascos',
    precipSnow: 'Nieve',
    precipHours: 'Horas con precipitación',
    grainsUnit: 'granos/m³',
  },
};

function t(key) { return STRINGS[lang][key]; }

function wx(code, isDay = true) {
  const w = WEATHER[code] || { icon: 'unknown', en: 'Variable', es: 'Variable' };
  return [weatherIcon((!isDay && w.night) || w.icon), w[lang]];
}

// European AQI bands per Open-Meteo's docs (0-20 Good ... 100+ Extremely Poor).
// Colors are coarser than the 6 bands (Good/Fair share green, Very Poor/Extremely
// Poor share red) since that many distinct hues isn't legible at this size.
const AQI_LEVELS = [
  { max: 20, en: 'Good', es: 'Buena', color: '#6fbf8b' },
  { max: 40, en: 'Fair', es: 'Aceptable', color: '#6fbf8b' },
  { max: 60, en: 'Moderate', es: 'Moderada', color: 'var(--amber)' },
  { max: 80, en: 'Poor', es: 'Mala', color: '#e07a3f' },
  { max: 100, en: 'Very Poor', es: 'Muy mala', color: '#d64545' },
  { max: Infinity, en: 'Extremely Poor', es: 'Extremadamente mala', color: '#d64545' },
];

function aqiInfo(aqi) {
  if (!Number.isFinite(aqi)) return null;
  const level = AQI_LEVELS.find((l) => aqi <= l.max) || AQI_LEVELS[AQI_LEVELS.length - 1];
  return { label: level[lang], color: level.color };
}

function cToF(c) { return (c * 9/5) + 32; }
// A decimal number written the way the app's language does: "0,5" in
// Spanish, "0.5" in English. `minDigits` keeps a fixed number of decimals.
function fmtDecimal(v, maxDigits = 1, minDigits = 0) {
  return new Intl.NumberFormat(t('locale'), {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
    useGrouping: false,
  }).format(v);
}

function fmtTemp(c) {
  const v = unit === 'C' ? c : cToF(c);
  return Math.round(v) + '°';
}

// isoString has no timezone offset — it's already shifted to the location's
// local time by the API's timezone=auto, so it must be read back "as-is"
// (no explicit timeZone here), same convention as the hourly/daily labels below.
function fmtTime(isoString) {
  return new Date(isoString).toLocaleTimeString(t('locale'), { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

// fetch() has no timeout of its own, so a server that accepts the connection
// but never answers would leave the app waiting forever. Covers reading the
// body too, not just the headers.
function fetchJson(url, timeoutMs) {
  const controller = new AbortController();
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`No response after ${timeoutMs} ms`));
      controller.abort();
    }, timeoutMs);
  });
  const request = (async () => {
    const res = await fetch(url, { signal: controller.signal });
    return { ok: res.ok, status: res.status, data: await res.json() };
  })();
  return Promise.race([request, timeout]).finally(() => clearTimeout(timeoutId));
}

function updateClock(tz) {
  const now = new Date();
  try {
    const timeStr = now.toLocaleTimeString(t('locale'), { hour: '2-digit', minute: '2-digit', timeZone: tz });
    const dateStr = now.toLocaleDateString(t('locale'), { day: 'numeric', month: 'short', timeZone: tz });
    clockNow.textContent = `${timeStr} · ${dateStr}`;
  } catch (e) {
    const timeStr = now.toLocaleTimeString(t('locale'), { hour: '2-digit', minute: '2-digit' });
    const dateStr = now.toLocaleDateString(t('locale'), { day: 'numeric', month: 'short' });
    clockNow.textContent = `${timeStr} · ${dateStr}`;
  }
}

function setSky(code, isDay) {
  const isFog = code === 45 || code === 48;
  const isDrizzleRain = (code >= 51 && code <= 67) || (code >= 80 && code <= 82);
  const isSnow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  const isStorm = code >= 95;
  const isCloudy = code === 2 || code === 3;
  const isClear = code === 0 || code === 1;

  let a, b, glow, stars = false;

  if (isDay) {
    if (isClear) { a = '#3a6ea8'; b = '#0d1a2b'; glow = 'var(--amber)'; }
    else if (isCloudy) { a = '#3d5068'; b = '#101826'; glow = '#9fb8d1'; }
    else if (isFog) { a = '#4a5568'; b = '#161d29'; glow = '#c9d3de'; }
    else if (isDrizzleRain) { a = '#314a5f'; b = '#0d1420'; glow = 'var(--cool)'; }
    else if (isSnow) { a = '#44576f'; b = '#141d2b'; glow = '#e3edf7'; }
    else if (isStorm) { a = '#2b2340'; b = '#0a0a12'; glow = '#9b7fe0'; }
    else { a = '#2f4a63'; b = '#0d1a2b'; glow = '#5a7ea0'; }
  } else {
    if (isClear) { a = '#141f36'; b = '#04060c'; glow = '#8fb3e0'; stars = true; }
    else if (isCloudy) { a = '#161e2c'; b = '#05070c'; glow = '#4a5568'; }
    else if (isFog) { a = '#1c2532'; b = '#070a0f'; glow = '#6b7889'; }
    else if (isDrizzleRain) { a = '#101a24'; b = '#04070b'; glow = '#3d6b80'; }
    else if (isSnow) { a = '#182234'; b = '#05080e'; glow = '#7c96b8'; }
    else if (isStorm) { a = '#1a1228'; b = '#040308'; glow = '#6c4fb0'; }
    else { a = '#0e1626'; b = '#04060b'; glow = '#3a4a5e'; }
  }

  const root = document.documentElement;
  root.style.setProperty('--sky-a', a);
  root.style.setProperty('--sky-b', b);
  root.style.setProperty('--sky-glow', glow);
  starsLayer.classList.toggle('visible', stars);
}

// Random background photo (picsum.photos — no API key/signup needed). Not
// tied to weather (the dynamic sky gradient from setSky above still tints on
// top of it) — reshuffled on page load and whenever the tab/PWA regains
// visibility (see the visibilitychange listener near the bottom), so it
// changes both on a full reload and on returning from the background.
// Restricted to a hand-picked set of landscape/nature photo IDs (checked
// individually for no people in frame), since Picsum's random endpoint has
// no theme/keyword filter and pulls from its whole mixed catalog otherwise.
const PHOTO_IDS = [
  10, 28, 29, 69, 81, 89, 110, 120, 130, 230,
  260, 270, 280, 300, 330, 350, 440, 450, 480, 510,
];

function setRandomBackgroundPhoto() {
  const id = PHOTO_IDS[Math.floor(Math.random() * PHOTO_IDS.length)];
  const url = `https://picsum.photos/id/${id}/1600/900`;
  photoLayer.style.backgroundImage = `url("${url}")`;
  requestAnimationFrame(() => photoLayer.classList.add('visible'));
}

// A random robot avatar next to the brand (robohash.org — no API key/signup).
// set1 is robohash's "robots" set specifically (it also has monsters/heads/
// kittens); any random seed string gives a different, but stable, robot.
function setRandomRobot() {
  const seed = Math.random().toString(36).slice(2);
  robotAvatar.style.visibility = 'hidden';

  let settled = false;
  const useFallback = () => {
    if (settled) return;
    settled = true;
    clearTimeout(timeoutId);
    robotAvatar.onload = () => { robotAvatar.style.visibility = 'visible'; };
    robotAvatar.onerror = null;
    robotAvatar.src = ROBOT_FALLBACK_SRC;
  };

  robotAvatar.onload = () => {
    if (settled) return; // the timeout below already switched to the fallback
    settled = true;
    clearTimeout(timeoutId);
    robotAvatar.style.visibility = 'visible';
  };
  robotAvatar.onerror = useFallback;
  const timeoutId = setTimeout(useFallback, ROBOT_TIMEOUT_MS);
  // Node's timer (unlike a browser's) would otherwise keep a test process
  // alive for the full timeout even after the test itself has finished.
  if (typeof timeoutId.unref === 'function') timeoutId.unref();

  robotAvatar.src = `https://robohash.org/${encodeURIComponent(seed)}.png?set=set1&size=64x64`;
}

// ---------- Geocoding autocomplete ----------
// Also drops any search still pending, which would otherwise reopen the list.
function closeSuggestions() {
  clearTimeout(searchDebounce);
  searchRequestId++;
  suggestionsEl.classList.remove('open');
  suggestionsEl.innerHTML = '';
  cityInput.setAttribute('aria-expanded', 'false');
  setActiveSuggestion(-1);
}

function openSuggestions(html) {
  suggestionsEl.innerHTML = html;
  suggestionsEl.classList.add('open');
  cityInput.setAttribute('aria-expanded', 'true');
  setActiveSuggestion(-1);
}

// Focus stays in the input while the arrows move the highlight;
// aria-activedescendant is what tells screen readers where it is.
function setActiveSuggestion(index) {
  activeSuggestion = index;
  suggestionsEl.querySelectorAll('.suggestion-item:not(.empty)').forEach((item, i) => {
    item.classList.toggle('active', i === index);
    item.setAttribute('aria-selected', String(i === index));
  });
  if (index >= 0) cityInput.setAttribute('aria-activedescendant', `suggestion-${index}`);
  else cityInput.removeAttribute('aria-activedescendant');
}

cityInput.addEventListener('input', () => {
  setFavoritesMenuOpen(false);
  clearTimeout(searchDebounce);
  setActiveSuggestion(-1);
  const q = cityInput.value.trim();
  if (q.length < 2) {
    closeSuggestions();
    return;
  }
  searchDebounce = setTimeout(() => fetchSuggestions(q), 350);
});

cityInput.addEventListener('keydown', (e) => {
  if (!suggestionsEl.classList.contains('open')) return;
  const items = suggestionsEl.querySelectorAll('.suggestion-item:not(.empty)');
  if (items.length === 0) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault(); // would move the text cursor
    setActiveSuggestion((activeSuggestion + 1) % items.length);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    setActiveSuggestion(activeSuggestion <= 0 ? items.length - 1 : activeSuggestion - 1);
  } else if (e.key === 'Enter') {
    // Without a highlighted one, Enter picks the first. But while a new search
    // is pending the list still shows the previous query's results: not those.
    if (activeSuggestion >= 0) items[activeSuggestion].click();
    else if (suggestionsQuery === cityInput.value.trim()) items[0].click();
  }
});

document.addEventListener('click', (e) => {
  if (!suggestionsEl.contains(e.target) && e.target !== cityInput) {
    closeSuggestions();
  }
  if (!favoritesMenu.contains(e.target) && !favoritesBtn.contains(e.target)) {
    setFavoritesMenuOpen(false);
  }
});

// ---------- Geolocation ----------
if (!('geolocation' in navigator)) {
  geoBtn.style.display = 'none';
}

// Best-effort reverse geocoding via Nominatim (OpenStreetMap) so "use my location"
// can show a real place name. No API key, but usage requires attribution (see
// the footer). Triggered by the geolocation button below, and also by the
// init loading a shared ?lat&lon URL that has no ?name (see getSharedCityFromUrl).
async function reverseGeocode(lat, lon) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=10&accept-language=${lang}`;
    const { ok, data } = await fetchJson(url, SECONDARY_TIMEOUT_MS);
    if (!ok || !data || data.error) return null;
    const name = data.name || data.address?.city || data.address?.town || data.address?.village;
    if (!name) return null;
    return { name, country: data.address?.country || '' };
  } catch (e) {
    console.warn('Reverse geocoding unavailable', e);
    return null;
  }
}

// ~1 km: plenty for a forecast, and it keeps the user's exact position out of
// the address bar, shared links, localStorage and third-party requests.
function roundCoord(v) { return Number(v.toFixed(2)); }

geoBtn.addEventListener('click', () => {
  const requestId = ++weatherRequestId; // so picking a city while this is pending wins over it
  geoBtn.disabled = true;
  mainPanel.innerHTML = `<div class="status-line">${t('locating')}</div>`;
  hourlyPanel.style.display = 'none';
  dailyPanel.style.display = 'none';

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = roundCoord(pos.coords.latitude);
      const lon = roundCoord(pos.coords.longitude);
      const place = await reverseGeocode(lat, lon);
      geoBtn.disabled = false;
      if (requestId !== weatherRequestId) return;
      loadWeather(lat, lon, place ? place.name : t('myLocation'), place ? place.country : '');
    },
    (err) => {
      geoBtn.disabled = false;
      console.error(err);
      if (requestId !== weatherRequestId) return;
      mainPanel.innerHTML = `<div class="status-line error">${t('geoError')}</div>`;
    },
    { timeout: 10000 }
  );
});

async function fetchSuggestions(q) {
  const requestId = ++searchRequestId;
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=${lang}&format=json`;
    const res = await fetch(url);
    if (requestId !== searchRequestId) return; // a newer keystroke already superseded this request
    if (!res.ok) throw new Error(`Geocoding API responded ${res.status}`);
    const data = await res.json();
    if (requestId !== searchRequestId) return; // superseded while reading the body
    suggestionsQuery = q;
    renderSuggestions(data.results || []);
  } catch (e) {
    if (requestId !== searchRequestId) return;
    console.error(e);
    renderSuggestionsError();
  }
}

function renderSuggestions(results) {
  if (results.length === 0) {
    openSuggestions(`<div class="suggestion-item empty" role="option" aria-disabled="true">${t('noResults')}</div>`);
    return;
  }
  openSuggestions(results.map((r, i) => `
    <div class="suggestion-item" id="suggestion-${i}" role="option" aria-selected="false" data-lat="${r.latitude}" data-lon="${r.longitude}" data-name="${escapeHtml(r.name)}" data-country="${escapeHtml(r.country || '')}">
      <span>${escapeHtml(r.name)}${r.admin1 ? ', ' + escapeHtml(r.admin1) : ''}</span>
      <span class="sub">${escapeHtml(r.country || '')}</span>
    </div>
  `).join(''));

  suggestionsEl.querySelectorAll('.suggestion-item').forEach(item => {
    item.addEventListener('click', () => {
      const { lat, lon, name, country } = item.dataset;
      closeSuggestions();
      cityInput.value = '';
      loadWeather(parseFloat(lat), parseFloat(lon), name, country);
    });
  });
}

function renderSuggestionsError() {
  openSuggestions(`<div class="suggestion-item empty" role="option" aria-disabled="true">${t('searchError')}</div>`);
}

// ---------- Favorite cities (persisted in localStorage) ----------
function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((c) => c && Number.isFinite(c.lat) && Number.isFinite(c.lon))
      : [];
  } catch (e) {
    console.warn('Could not read favorite cities from localStorage', e);
    return [];
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteCities));
  } catch (e) {
    console.warn('Could not save favorite cities to localStorage', e);
  }
}

function isFavorite(lat, lon) {
  return favoriteCities.some(c => c.lat === lat && c.lon === lon);
}

function toggleFavorite(name, country, lat, lon) {
  if (isFavorite(lat, lon)) {
    favoriteCities = favoriteCities.filter(c => c.lat !== lat || c.lon !== lon);
  } else {
    favoriteCities.unshift({ name, country, lat, lon });
  }
  saveFavorites();
  renderFavorites();
  const favBtn = mainPanel.querySelector('.fav-btn');
  if (favBtn) favBtn.classList.toggle('active', isFavorite(lat, lon));
}

function moveFavorite(index, direction) {
  const newIndex = index + direction;
  if (newIndex < 0 || newIndex >= favoriteCities.length) return;
  const [item] = favoriteCities.splice(index, 1);
  favoriteCities.splice(newIndex, 0, item);
  saveFavorites();
  renderFavorites();
  // The render replaced the button just pressed: keep focus on the same city,
  // so it can be moved several places in a row (or back, at either end).
  const buttons = Array.from(favoritesMenu.children[newIndex].querySelectorAll('.reorder-btn'));
  const same = buttons.find((b) => b.dataset.dir === String(direction));
  (same.disabled ? buttons.find((b) => b !== same) : same).focus();
}

function renderFavorites() {
  favoritesBtn.classList.toggle('active', favoriteCities.length > 0);

  if (favoriteCities.length === 0) {
    favoritesMenu.innerHTML = `<div class="suggestion-item empty">${t('noFavorites')}</div>`;
    return;
  }

  favoritesMenu.innerHTML = favoriteCities.map((c, i) => `
    <div class="suggestion-item" data-lat="${c.lat}" data-lon="${c.lon}" data-name="${escapeHtml(c.name)}" data-country="${escapeHtml(c.country || '')}">
      <button type="button" class="fav-item-info">
        <span>${escapeHtml(c.name)}</span>
        <span class="sub">${escapeHtml(c.country || '')}</span>
      </button>
      <span class="fav-item-actions">
        <button class="reorder-btn" data-dir="-1" aria-label="${t('moveUp')}"${i === 0 ? ' disabled' : ''}>${CHEVRON_UP_SVG}</button>
        <button class="reorder-btn" data-dir="1" aria-label="${t('moveDown')}"${i === favoriteCities.length - 1 ? ' disabled' : ''}>${CHEVRON_DOWN_SVG}</button>
      </span>
    </div>
  `).join('');
  favoritesMenu.querySelectorAll('.suggestion-item').forEach(item => {
    item.addEventListener('click', () => {
      const { lat, lon, name, country } = item.dataset;
      setFavoritesMenuOpen(false);
      favoritesBtn.focus(); // the focused item is now hidden
      loadWeather(parseFloat(lat), parseFloat(lon), name, country);
    });
  });
  favoritesMenu.querySelectorAll('.reorder-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = btn.closest('.suggestion-item');
      const index = Array.from(favoritesMenu.children).indexOf(item);
      moveFavorite(index, parseInt(btn.dataset.dir, 10));
    });
  });
}

// Shared full-screen blur backdrop: stays visible as long as *any* overlay
// that uses it (favorites menu, AQI detail modal, precipitation detail
// modal) is open.
function refreshBackdrop() {
  const anyOpen = favoritesMenu.classList.contains('open')
    || aqiModal.style.display !== 'none'
    || precipModal.style.display !== 'none';
  menuBackdrop.classList.toggle('visible', anyOpen);
}

function setFavoritesMenuOpen(open) {
  favoritesMenu.classList.toggle('open', open);
  favoritesBtn.setAttribute('aria-expanded', String(open));
  refreshBackdrop();
}

// Trigger buttons for each modal, so focus can return to them on close —
// keyboard/screen-reader users would otherwise land back at the top of the
// page instead of where they opened the modal from.
let aqiModalTrigger = null;
let precipModalTrigger = null;

function setAqiModalOpen(open) {
  aqiModal.style.display = open ? 'flex' : 'none';
  refreshBackdrop();
  if (open) {
    aqiModalClose.focus();
  } else if (aqiModalTrigger) {
    aqiModalTrigger.focus();
    aqiModalTrigger = null;
  }
}

function setPrecipModalOpen(open) {
  precipModal.style.display = open ? 'flex' : 'none';
  refreshBackdrop();
  if (open) {
    precipModalClose.focus();
  } else if (precipModalTrigger) {
    precipModalTrigger.focus();
    precipModalTrigger = null;
  }
}

menuBackdrop.addEventListener('click', () => {
  setFavoritesMenuOpen(false);
  setAqiModalOpen(false);
  setPrecipModalOpen(false);
});

aqiModalClose.addEventListener('click', () => setAqiModalOpen(false));
precipModalClose.addEventListener('click', () => setPrecipModalOpen(false));

// .detail-modal is a full-screen wrapper (needed so its content box can be
// centered), which sits above #menuBackdrop — a click in its empty area
// never reaches the backdrop's own click-to-close handler, so each one needs
// its own. e.target === the modal itself means the click landed on the
// wrapper, not on (or inside) .detail-modal-content.
aqiModal.addEventListener('click', (e) => {
  if (e.target === aqiModal) setAqiModalOpen(false);
});
precipModal.addEventListener('click', (e) => {
  if (e.target === precipModal) setPrecipModalOpen(false);
});

// On document rather than on each modal: clicking the modal's text moves focus
// to <body>, and a keydown there never reaches the modal.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    // The close button is the only control in a modal: don't let Tab wander
    // off to the page behind it.
    const closeBtn = aqiModal.style.display === 'flex' ? aqiModalClose
      : precipModal.style.display === 'flex' ? precipModalClose : null;
    if (closeBtn) {
      e.preventDefault();
      closeBtn.focus();
    }
    return;
  }
  if (e.key !== 'Escape') return;
  if (suggestionsEl.classList.contains('open')) closeSuggestions();
  if (favoritesMenu.classList.contains('open')) {
    setFavoritesMenuOpen(false);
    favoritesBtn.focus();
  }
  if (aqiModal.style.display === 'flex') setAqiModalOpen(false);
  if (precipModal.style.display === 'flex') setPrecipModalOpen(false);
});

function fmtPollutant(v) {
  return v != null ? `${Math.round(v)} µg/m³` : '—';
}

function fmtGrains(v) {
  return v != null ? `${Math.round(v)} ${t('grainsUnit')}` : '—';
}

function openAqiModal() {
  if (!lastData || !lastData.airQuality) return;
  const aq = lastData.airQuality;
  const info = aqiInfo(aq.european_aqi);
  if (!info) return;

  // Pollen is only reported by Open-Meteo for the European CAMS domain — every
  // field comes back null outside it, so only show the section when at least
  // one of them is real data (off-season pollen is 0, not null).
  const pollenFields = [
    ['alderPollen', aq.alder_pollen],
    ['birchPollen', aq.birch_pollen],
    ['grassPollen', aq.grass_pollen],
    ['mugwortPollen', aq.mugwort_pollen],
    ['olivePollen', aq.olive_pollen],
    ['ragweedPollen', aq.ragweed_pollen],
  ];
  const pollenHtml = pollenFields.some(([, v]) => v != null)
    ? `
      <div class="detail-section-title">${t('pollenTitle')}</div>
      ${pollenFields.map(([key, v]) => `<div class="detail-row"><span class="detail-label">${t(key)}</span><span class="detail-value">${fmtGrains(v)}</span></div>`).join('')}
    `
    : '';

  aqiModalTitle.textContent = t('airQuality');
  aqiModalClose.setAttribute('aria-label', t('closeAria'));
  aqiModalBody.innerHTML = `
    <div class="aqi-category" style="color:${info.color}">${info.label}</div>
    <div class="detail-row"><span class="detail-label">${t('europeanAqi')}</span><span class="detail-value">${Math.round(aq.european_aqi)}</span></div>
    <div class="detail-row"><span class="detail-label">${t('usAqi')}</span><span class="detail-value">${aq.us_aqi != null ? Math.round(aq.us_aqi) : '—'}</span></div>
    <div class="detail-row"><span class="detail-label">PM2.5</span><span class="detail-value">${fmtPollutant(aq.pm2_5)}</span></div>
    <div class="detail-row"><span class="detail-label">PM10</span><span class="detail-value">${fmtPollutant(aq.pm10)}</span></div>
    <div class="detail-row"><span class="detail-label">NO&#8322;</span><span class="detail-value">${fmtPollutant(aq.nitrogen_dioxide)}</span></div>
    <div class="detail-row"><span class="detail-label">O&#8323;</span><span class="detail-value">${fmtPollutant(aq.ozone)}</span></div>
    <div class="detail-row"><span class="detail-label">SO&#8322;</span><span class="detail-value">${fmtPollutant(aq.sulphur_dioxide)}</span></div>
    <div class="detail-row"><span class="detail-label">CO</span><span class="detail-value">${fmtPollutant(aq.carbon_monoxide)}</span></div>
    ${pollenHtml}
  `;
  setAqiModalOpen(true);
}

function fmtMm(v) {
  return v != null ? `${fmtDecimal(v)} mm` : '—';
}

function openPrecipModal() {
  if (!lastData) return;
  const daily = lastData.data.daily;
  const snow = daily.snowfall_sum[0];
  const hours = daily.precipitation_hours[0];

  precipModalTitle.textContent = t('precipitation');
  precipModalClose.setAttribute('aria-label', t('closeAria'));
  precipModalBody.innerHTML = `
    <div class="detail-row"><span class="detail-label">${t('precipTotal')}</span><span class="detail-value">${fmtMm(daily.precipitation_sum[0])}</span></div>
    <div class="detail-row"><span class="detail-label">${t('precipRain')}</span><span class="detail-value">${fmtMm(daily.rain_sum[0])}</span></div>
    <div class="detail-row"><span class="detail-label">${t('precipShowers')}</span><span class="detail-value">${fmtMm(daily.showers_sum[0])}</span></div>
    <div class="detail-row"><span class="detail-label">${t('precipSnow')}</span><span class="detail-value">${snow != null ? `${fmtDecimal(snow)} cm` : '—'}</span></div>
    <div class="detail-row"><span class="detail-label">${t('precipHours')}</span><span class="detail-value">${hours != null ? Math.round(hours) : '—'}</span></div>
  `;
  setPrecipModalOpen(true);
}

favoritesBtn.addEventListener('click', (e) => {
  closeSuggestions();
  const open = !favoritesMenu.classList.contains('open');
  setFavoritesMenuOpen(open);
  // detail is 0 when the click came from the keyboard. The menu isn't next to
  // its button in the tab order, so go straight to the first city.
  const first = favoritesMenu.querySelector('.fav-item-info');
  if (open && e.detail === 0 && first) first.focus();
});

// ---------- Last viewed city (persisted in localStorage, used as the start-up city) ----------
function loadLastCity() {
  try {
    const raw = localStorage.getItem(LAST_CITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && Number.isFinite(parsed.lat) && Number.isFinite(parsed.lon) ? parsed : null;
  } catch (e) {
    console.warn('Could not read last city from localStorage', e);
    return null;
  }
}

function saveLastCity(name, country, lat, lon) {
  try {
    localStorage.setItem(LAST_CITY_KEY, JSON.stringify({ name, country, lat, lon }));
  } catch (e) {
    console.warn('Could not save last city to localStorage', e);
  }
}

// ---------- Last forecast (persisted, so the app still shows something offline) ----------
function saveLastWeather({ data, airQuality, name, country, lat, lon, loadedAt }) {
  try {
    localStorage.setItem(LAST_WEATHER_KEY, JSON.stringify({ data, airQuality, name, country, lat, lon, loadedAt }));
  } catch (e) {
    console.warn('Could not save the forecast to localStorage', e); // e.g. storage full: offline mode just won't work
  }
}

// Only for the same place (lat/lon match exactly: geolocation is rounded, so
// it repeats) and while the forecast still covers the next hours.
function loadLastWeather(lat, lon) {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_WEATHER_KEY));
    if (!saved || !saved.data || saved.lat !== lat || saved.lon !== lon) return null;
    if (!(Date.now() - saved.loadedAt < OFFLINE_MAX_AGE_MS)) return null;
    return saved;
  } catch (e) {
    return null;
  }
}

function formatUpdatedAt(timestamp) {
  const d = new Date(timestamp);
  const sameDay = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString(t('locale'), { hour: '2-digit', minute: '2-digit' });
  return sameDay ? time : `${d.toLocaleDateString(t('locale'), { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
}

// ---------- Share city via URL ----------
function cityUrlParams(name, country, lat, lon) {
  const params = new URLSearchParams();
  params.set('lat', lat);
  params.set('lon', lon);
  if (name) params.set('name', name);
  if (country) params.set('country', country);
  return params;
}

function updateUrlForCity(name, country, lat, lon) {
  try {
    const newUrl = `${window.location.pathname}?${cityUrlParams(name, country, lat, lon).toString()}`;
    window.history.replaceState(null, '', newUrl);
  } catch (e) {
    console.warn('Could not update the URL', e);
  }
}

function getSharedCityFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const lat = parseFloat(params.get('lat'));
  const lon = parseFloat(params.get('lon'));
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;
  return { lat, lon, name: params.get('name') || '', country: params.get('country') || '' };
}

function copyShareUrlToClipboard(btn, shareUrl) {
  if (!(navigator.clipboard && navigator.clipboard.writeText)) return;
  navigator.clipboard.writeText(shareUrl).then(() => {
    btn.innerHTML = CHECK_SVG;
    setTimeout(() => { btn.innerHTML = SHARE_SVG; }, 1200);
  }).catch(() => {});
}

function shareCity(btn, name, country, lat, lon) {
  const shareUrl = `${window.location.origin}${window.location.pathname}?${cityUrlParams(name, country, lat, lon).toString()}`;

  if (navigator.share) {
    navigator.share({ title: 'climoscope', text: name, url: shareUrl }).catch((e) => {
      // AbortError means the user dismissed the native share sheet themselves
      // — respect that instead of silently falling back to the clipboard.
      if (e && e.name === 'AbortError') return;
      copyShareUrlToClipboard(btn, shareUrl);
    });
    return;
  }
  copyShareUrlToClipboard(btn, shareUrl);
}

// ---------- Unit preference (persisted in localStorage) ----------
function loadUnit() {
  try {
    const raw = localStorage.getItem(UNIT_KEY);
    return raw === 'F' ? 'F' : 'C';
  } catch (e) {
    console.warn('Could not read unit preference from localStorage', e);
    return 'C';
  }
}

function saveUnit() {
  try {
    localStorage.setItem(UNIT_KEY, unit);
  } catch (e) {
    console.warn('Could not save unit preference to localStorage', e);
  }
}

// ---------- Language preference (persisted in localStorage) ----------
// The saved choice if there is one; on a first visit, Spanish when the device
// prefers it, English otherwise.
function loadLang() {
  try {
    const raw = localStorage.getItem(LANG_KEY);
    if (raw === 'es' || raw === 'en') return raw;
  } catch (e) {
    console.warn('Could not read language preference from localStorage', e);
  }
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const preferred = (nav.languages && nav.languages[0]) || nav.language || '';
  return preferred.toLowerCase().startsWith('es') ? 'es' : 'en';
}

function saveLang() {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch (e) {
    console.warn('Could not save language preference to localStorage', e);
  }
}

// ---------- Unit toggle ----------
unitToggle.addEventListener('click', () => {
  unit = unit === 'C' ? 'F' : 'C';
  unitToggle.textContent = '°' + unit;
  unitToggle.setAttribute('aria-pressed', String(unit === 'F'));
  saveUnit();
  if (lastData) renderAll(lastData);
});

// ---------- Language toggle ----------
function applyStaticText() {
  document.documentElement.lang = lang;
  langToggle.textContent = lang.toUpperCase();
  langToggle.setAttribute('aria-label', t('langAria'));
  langToggle.setAttribute('aria-pressed', String(lang === 'es'));
  unitToggle.textContent = '°' + unit;
  unitToggle.setAttribute('aria-label', t('unitAria'));
  unitToggle.setAttribute('aria-pressed', String(unit === 'F'));
  cityInput.placeholder = t('placeholder');
  cityInput.setAttribute('aria-label', t('searchAria'));
  suggestionsEl.setAttribute('aria-label', t('searchAria'));
  geoBtn.setAttribute('aria-label', t('geoAria'));
  document.querySelector('#hourlyPanel .section-title').textContent = t('hoursTitle');
  document.querySelector('#dailyPanel .section-title').textContent = t('daysTitle');
  favoritesBtn.setAttribute('aria-label', t('favoritesAria'));
  document.getElementById('footerText').textContent = t('footer');
  if (!lastData) {
    mainPanel.innerHTML = `<div class="status-line">${t('startMessage')}</div>`;
  }
}

langToggle.addEventListener('click', () => {
  lang = lang === 'en' ? 'es' : 'en';
  saveLang();
  applyStaticText();
  renderFavorites();
  if (lastData) renderAll(lastData);
});

// ---------- Main fetch + render ----------
// `background` refreshes the city already on screen: no loading state, and if
// it fails the weather already shown stays there.
async function loadWeather(lat, lon, name, country, { background = false } = {}) {
  const requestId = ++weatherRequestId;
  if (!background) {
    mainPanel.innerHTML = `<div class="status-line">${t('loading')}</div>`;
    hourlyPanel.style.display = 'none';
    dailyPanel.style.display = 'none';
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,weathercode,is_day,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,apparent_temperature` +
      `&hourly=temperature_2m,weathercode,precipitation_probability,uv_index,is_day,visibility` +
      `&minutely_15=precipitation,snowfall&past_minutely_15=1&forecast_minutely_15=12` +
      `&daily=temperature_2m_max,temperature_2m_min,weathercode,sunrise,sunset,precipitation_probability_max,` +
      `precipitation_sum,rain_sum,showers_sum,snowfall_sum,precipitation_hours,daylight_duration` +
      `&timezone=auto&forecast_days=7`;
    const airQualityUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
      `&current=european_aqi,us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,` +
      `alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen&timezone=auto`;

    // Air quality is a bonus metric: fetched alongside the forecast but never allowed
    // to fail (or stall) the whole request — if it errors out or takes too long we
    // just show '—' for that metric.
    const [res, airRes] = await Promise.all([
      fetchJson(url, FORECAST_TIMEOUT_MS),
      fetchJson(airQualityUrl, SECONDARY_TIMEOUT_MS).catch((e) => {
        console.warn('Air quality unavailable', e);
        return null;
      }),
    ]);
    if (requestId !== weatherRequestId) return; // a newer city selection already superseded this request

    const data = res.data;
    if (!res.ok || data.error) {
      throw new Error(data.reason || `Forecast API responded ${res.status}`);
    }

    // Holds the whole `current` object (not just european_aqi) so the detail
    // modal (opened later, on click) has the pollutant breakdown available.
    const airData = airRes && airRes.ok ? airRes.data : null;
    const airQuality = airData && !airData.error && airData.current ? airData.current : null;

    lastData = { data, airQuality, name, country, lat, lon, requestId, loadedAt: Date.now() };
    saveLastWeather(lastData);
    if (!background) {
      saveLastCity(name, country, lat, lon);
      updateUrlForCity(name, country, lat, lon);
    }
    renderAll(lastData);
  } catch (e) {
    if (requestId !== weatherRequestId) return;
    console.error(e);
    if (background) {
      lastData.requestId = requestId; // still the city on screen: lets refreshWeatherIfStale try again
      return;
    }
    const saved = loadLastWeather(lat, lon);
    if (saved) {
      // Keeps the saved name: a geolocation that failed now names the place "My location".
      lastData = { ...saved, requestId, offline: true };
      renderAll(lastData);
      return;
    }
    mainPanel.innerHTML = `<div class="status-line error">${t('weatherError')}</div>`;
  }
}

// An installed PWA can sit in the background for days without reloading.
// Only runs when lastData came from the latest request: otherwise another
// load, refresh or geolocation is in progress (or just failed and its error is
// on screen), and this must not take its place.
function refreshWeatherIfStale() {
  if (!lastData || lastData.requestId !== weatherRequestId) return;
  if (!lastData.offline && Date.now() - lastData.loadedAt < WEATHER_MAX_AGE_MS) return;
  const { lat, lon, name, country } = lastData;
  loadWeather(lat, lon, name, country, { background: true });
}

// hourly.time comes back from Open-Meteo already in the city's local time but
// with no UTC offset ("2024-07-01T20:00"). `new Date(...)` parses that as the
// *device's* local time, so comparing it against `new Date()` (also device
// time) picks the wrong index whenever the device isn't in the city's
// timezone. Reconstruct "now" as the city would format it instead, and match
// that string directly; fall back to the old device-time comparison if the
// timezone is missing/invalid.
// "Now" in the city's timezone as Open-Meteo writes it ("2024-07-01T20:15"),
// with the minutes rounded down to `stepMinutes`.
function cityNowKey(tz, stepMinutes) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date());
  const g = (type) => parts.find((p) => p.type === type).value;
  const minute = String(Math.floor(Number(g('minute')) / stepMinutes) * stepMinutes).padStart(2, '0');
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${minute}`;
}

// Precipitation in the next 2 hours, from Open-Meteo's 15-minute data. Each
// value is the total of the 15 minutes BEFORE its time. In most of Spain these
// values are interpolated from the hourly forecast, so the message gives an
// approximate time ("around 14:30"), never "in 20 minutes". Returns { text, snow },
// or null when it stays
// dry, or when the data doesn't cover the next 2 hours (e.g. an old offline copy).
const WET_MM = 0.1; // per 15 minutes; below this it's a few drops
function rainNowcast(minutely, tz) {
  if (!minutely || !minutely.time || !minutely.precipitation) return null;
  let now;
  try { now = cityNowKey(tz, 15); } catch (e) { return null; }
  const i = minutely.time.indexOf(now);
  if (i < 0) return null;
  const next = [];
  for (let j = i + 1; j <= i + 8; j++) { // the 8 quarters of an hour from now on
    if (j >= minutely.time.length || minutely.precipitation[j] == null) return null;
    next.push({ end: minutely.time[j], mm: minutely.precipitation[j], snow: (minutely.snowfall || [])[j] > 0 });
  }
  const wet = next.map((q) => q.mm >= WET_MM);
  if (!wet.includes(true)) return null;

  const snow = next.some((q, k) => wet[k] && q.snow);
  const fmt = (date) => date.toLocaleTimeString(t('locale'), { hour: '2-digit', minute: '2-digit' });
  const say = (key, date) => ({ snow, text: t((snow ? 'snow' : 'rain') + key).replace('{time}', date ? fmt(date) : '') });
  if (wet[0]) {
    const dry = wet.indexOf(false);
    return dry < 0 ? say('All') : say('Until', new Date(next[dry - 1].end));
  }
  const start = new Date(new Date(next[wet.indexOf(true)].end).getTime() - 15 * 60 * 1000);
  return say('From', start);
}

// Thunderstorm now or in the next 12 hours, from the hourly weather codes
// (95: thunderstorm; 96 and 99: with hail). Null when none is forecast.
const STORM_HOURS = 12;
function stormNotice(hourly, currentHourIdx) {
  const codes = hourly.weathercode || [];
  const last = Math.min(currentHourIdx + STORM_HOURS, codes.length - 1);
  let start = -1;
  for (let i = currentHourIdx; i <= last; i++) if (codes[i] >= 95) { start = i; break; }
  if (start < 0) return null;
  let hail = false; // any hail while the storm lasts
  for (let i = start; i < codes.length && codes[i] >= 95; i++) hail = hail || codes[i] >= 96;
  const key = (hail ? 'stormHail' : 'storm') + (start === currentHourIdx ? 'Now' : 'From');
  return t(key).replace('{time}', fmtTime(hourly.time[start]));
}

// Fog now or in the next 6 hours: visibility under 1 km, the WMO definition of
// fog. Null when it stays clear or the data has no visibility.
const FOG_M = 1000;
function fogNotice(hourly, currentHourIdx) {
  const vis = hourly.visibility;
  if (!vis) return null;
  const window = [];
  for (let i = currentHourIdx; i <= currentHourIdx + 6 && i < hourly.time.length; i++) window.push(i);
  const start = window.find((i) => vis[i] != null && vis[i] < FOG_M);
  if (start === undefined) return null;
  // Lowest visibility while the fog lasts
  let lowest = vis[start];
  for (let i = start + 1; i < hourly.time.length && vis[i] != null && vis[i] < FOG_M; i++) lowest = Math.min(lowest, vis[i]);
  const shown = `${Math.max(50, Math.round(lowest / 50) * 50)} m`;
  return start === currentHourIdx
    ? t('fogNow').replace('{vis}', shown)
    : t('fogFrom').replace('{time}', fmtTime(hourly.time[start])).replace('{vis}', shown);
}

// ---------- Sea (coastal places only) ----------
// From Open-Meteo's marine API. It prefers the nearest sea cell, which for an
// inland city can be a coast far away: the sea row only shows when that cell
// is within SEA_MAX_KM. Fetched after the weather, like the normals, and kept
// in memory for SEA_MAX_AGE_MS. Not for navigation (Open-Meteo says so too).
const SEA_MAX_KM = 15;
const SEA_MAX_AGE_MS = 30 * 60 * 1000;
const seaCache = new Map(); // "lat,lon" -> { sea: {...} | null, at }
const seaPending = new Set();

function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

async function fetchSea(lat, lon) {
  const url = `https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lon}` +
    '&current=wave_height,wave_period,sea_surface_temperature&timezone=auto';
  const { ok, data } = await fetchJson(url, SECONDARY_TIMEOUT_MS);
  if (!ok || !data || data.error || !data.current) return null;
  if (data.latitude == null || distanceKm(lat, lon, data.latitude, data.longitude) > SEA_MAX_KM) return null;
  const { wave_height: waves, wave_period: period, sea_surface_temperature: water } = data.current;
  return waves == null && water == null ? null : { waves, period, water };
}

// Saved sea conditions for the place, or null (inland, unavailable, or still
// being fetched: once ready, the weather is drawn again if it's the same place).
function seaFor(lat, lon) {
  const key = `${lat},${lon}`;
  const saved = seaCache.get(key);
  if (saved && Date.now() - saved.at < SEA_MAX_AGE_MS) return saved.sea;
  if (!seaPending.has(key)) {
    seaPending.add(key);
    fetchSea(lat, lon)
      .then((sea) => {
        seaCache.set(key, { sea, at: Date.now() });
        if (sea && lastData && lastData.lat === lat && lastData.lon === lon) renderAll(lastData);
      })
      .catch((e) => console.warn('Sea conditions unavailable', e))
      .finally(() => seaPending.delete(key));
  }
  return saved ? saved.sea : null;
}

function seaRowHtml(sea) {
  if (!sea) return '';
  const metric = (value, label) => (value == null ? '' : `
      <div class="metric"><div class="val">${value}</div><div class="lbl">${label}</div></div>`);
  return `
    <div class="sun-row sea-row" title="${escapeHtml(t('seaHint'))}">
      ${metric(sea.waves == null ? null : `${fmtDecimal(sea.waves, 1, 1)} m`, t('waves'))}
      ${metric(sea.period == null ? null : `${Math.round(sea.period)} s`, t('wavePeriod'))}
      ${metric(sea.water == null ? null : fmtTemp(sea.water), t('seaTemp'))}
    </div>`;
}

// ---------- Forecast spread (how sure each day's high is) ----------
// From Open-Meteo's ensemble API: the ICON model run many times with slightly
// different starting conditions. For each day, ± is half the range between
// the 10th and 90th percentile of the members' highs: small when they agree,
// large when the forecast is uncertain. Fetched after the weather and kept in
// memory for SPREAD_MAX_AGE_MS, since the ensemble only updates a few times a day.
const SPREAD_MODEL = 'dwd_icon_seamless_eps';
const SPREAD_MAX_AGE_MS = 3 * 60 * 60 * 1000;
const SPREAD_MIN_SHOWN = 2; // degrees, in the unit shown: smaller is just noise
const spreadCache = new Map(); // "lat,lon" -> { spread: { members, byDay } | null, at }
const spreadPending = new Set();

function percentile(sorted, p) {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}

async function fetchSpread(lat, lon) {
  const url = `https://ensemble-api.open-meteo.com/v1/ensemble?latitude=${lat}&longitude=${lon}` +
    `&daily=temperature_2m_max&models=${SPREAD_MODEL}&timezone=auto&forecast_days=7`;
  const { ok, data } = await fetchJson(url, 10000);
  if (!ok || !data || data.error || !data.daily || !data.daily.time) return null;
  // One array per member (the naming of each member's key isn't relied on:
  // every daily array whose name starts with temperature_2m_max counts).
  const members = Object.entries(data.daily)
    .filter(([key, values]) => key.startsWith('temperature_2m_max') && Array.isArray(values))
    .map(([, values]) => values);
  if (members.length < 10) return null;
  const byDay = {};
  data.daily.time.forEach((day, i) => {
    const values = members.map((m) => m[i]).filter((v) => v != null).sort((a, b) => a - b);
    if (values.length >= 10) byDay[day] = (percentile(values, 0.9) - percentile(values, 0.1)) / 2;
  });
  return { members: members.length, byDay };
}

function spreadFor(lat, lon) {
  const key = `${lat},${lon}`;
  const saved = spreadCache.get(key);
  if (saved && Date.now() - saved.at < SPREAD_MAX_AGE_MS) return saved.spread;
  if (!spreadPending.has(key)) {
    spreadPending.add(key);
    fetchSpread(lat, lon)
      .then((spread) => {
        spreadCache.set(key, { spread, at: Date.now() });
        if (spread && lastData && lastData.lat === lat && lastData.lon === lon) renderAll(lastData);
      })
      .catch((e) => console.warn('Forecast spread unavailable', e))
      .finally(() => spreadPending.delete(key));
  }
  return saved ? saved.spread : null;
}

// "±3", or '' when the members agree (or there's no data for that day)
function fmtSpread(spread, day) {
  const v = spread && spread.byDay[day];
  if (v == null) return '';
  const shown = Math.round(unit === 'C' ? v : v * 9 / 5);
  return shown >= SPREAD_MIN_SHOWN ? `±${shown}` : '';
}

// ---------- Normal for the season ----------
// "Normal" is the average high for this date ±7 days over the last 10 years,
// from Open-Meteo's historical API (ERA5 reanalysis, ~10-25 km cells: an
// approximation, especially on coasts and mountains). It changes little from
// one day to the next, so it's computed once per place and date and kept in
// localStorage, which also makes it available offline.
const NORMAL_YEARS = 10;
const NORMAL_WINDOW_DAYS = 7;
const NORMALS_MAX_SAVED = 30;
const normalsPending = new Set();

function normalKeyFor(lat, lon, tz) {
  try {
    const today = cityNowKey(tz, 60).slice(0, 10);
    return { key: `${lat.toFixed(2)},${lon.toFixed(2)},${today.slice(5)}`, today };
  } catch (e) {
    return null;
  }
}

function loadNormals() {
  try {
    return JSON.parse(localStorage.getItem(NORMALS_KEY)) || {};
  } catch (e) {
    return {};
  }
}

function saveNormal(key, max) {
  const normals = loadNormals();
  normals[key] = { max, savedAt: Date.now() };
  const keep = Object.entries(normals).sort((a, b) => b[1].savedAt - a[1].savedAt).slice(0, NORMALS_MAX_SAVED);
  try {
    localStorage.setItem(NORMALS_KEY, JSON.stringify(Object.fromEntries(keep)));
  } catch (e) {
    console.warn('Could not save the normal temperature to localStorage', e);
  }
}

const isoDay = (date) => date.toISOString().slice(0, 10);
const addDays = (date, days) => new Date(date.getTime() + days * 86400000);

async function fetchNormalMax(lat, lon, today) {
  const [year, month, day] = today.split('-').map(Number);
  const first = addDays(new Date(Date.UTC(year - NORMAL_YEARS, month - 1, day)), -NORMAL_WINDOW_DAYS);
  const last = addDays(new Date(Date.UTC(year - 1, month - 1, day)), NORMAL_WINDOW_DAYS);
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}` +
    `&start_date=${isoDay(first)}&end_date=${isoDay(last)}&daily=temperature_2m_max&timezone=auto`;
  const { ok, data } = await fetchJson(url, 10000);
  if (!ok || !data || data.error || !data.daily) throw new Error('Historical data unavailable');

  const byDay = new Map(data.daily.time.map((d, i) => [d, data.daily.temperature_2m_max[i]]));
  const values = [];
  for (let y = year - NORMAL_YEARS; y < year; y++) {
    const center = new Date(Date.UTC(y, month - 1, day));
    for (let k = -NORMAL_WINDOW_DAYS; k <= NORMAL_WINDOW_DAYS; k++) {
      const v = byDay.get(isoDay(addDays(center, k)));
      if (v != null) values.push(v);
    }
  }
  // Needs at least half the years' worth of days to be meaningful
  if (values.length < (NORMAL_YEARS / 2) * (2 * NORMAL_WINDOW_DAYS + 1)) throw new Error('Not enough historical data');
  return values.reduce((a, b) => a + b, 0) / values.length;
}

// The saved normal high, or null while it's being fetched (once ready, the
// weather on screen is drawn again with it, if it's still the same place).
function normalMaxFor(lat, lon, tz) {
  const k = normalKeyFor(lat, lon, tz);
  if (!k) return null;
  const saved = loadNormals()[k.key];
  if (saved) return saved.max;
  if (!normalsPending.has(k.key)) {
    normalsPending.add(k.key);
    fetchNormalMax(lat, lon, k.today)
      .then((max) => {
        saveNormal(k.key, max);
        if (lastData && lastData.lat === lat && lastData.lon === lon) renderAll(lastData);
      })
      .catch((e) => console.warn('Normal temperature unavailable', e))
      .finally(() => normalsPending.delete(k.key));
  }
  return null;
}

// Today's high minus the normal one, as a short line; null if not available.
function vsNormalText(todayMax, normalMax) {
  if (todayMax == null || normalMax == null) return null;
  const diff = todayMax - normalMax;
  const shown = Math.round(Math.abs(unit === 'C' ? diff : diff * 9 / 5));
  if (shown < 2) return t('normalSame');
  return t(diff > 0 ? 'normalWarmer' : 'normalColder').replace('{d}', `${shown}°`);
}

function fmtDuration(seconds) {
  const minutes = Math.round(seconds / 60);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`; // short: it shares a row with sunrise and sunset
}

// "+1 min" / "−25 s": how much longer or shorter tomorrow's daylight is.
function fmtDaylightChange(seconds) {
  const abs = Math.abs(seconds);
  if (abs < 1) return t('daylightSame');
  const sign = seconds > 0 ? '+' : '−';
  return abs >= 60 ? `${sign}${Math.round(abs / 60)} min` : `${sign}${Math.round(abs)} s`;
}

function currentHourIdxFor(times, tz) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit',
    }).formatToParts(new Date());
    const g = (type) => parts.find((p) => p.type === type).value;
    const key = `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:00`;
    const i = times.findIndex((t) => t.startsWith(key));
    if (i >= 0) return i;
  } catch (e) { /* unknown timezone or no Intl data: fall through */ }
  return Math.max(0, times.findIndex((t) => new Date(t) >= new Date()));
}

// Temperature line and rain-probability bars under the hourly columns. Its
// x positions follow the columns' fixed width and gap in style.css
// (.hour-col 52px + 4px): change both together.
const HOUR_PITCH = 56;
const CHART = { height: 86, dryHeight: 52, lineTop: 18, lineBottom: 44, rainBottom: 70, rainMax: 14, rainLabel: 83 };

function hourlyChart(temps, precipProbs) {
  const n = temps.length;
  if (n === 0) return '';
  // The space for the rain bars is only kept when rain is possible at some hour.
  const height = precipProbs.some((p) => p > 0) ? CHART.height : CHART.dryHeight;
  const width = HOUR_PITCH * n - 4;
  const x = (i) => HOUR_PITCH * i + 26;
  const max = Math.max(...temps);
  const min = Math.min(...temps);
  const range = Math.max(max - min, 1); // flat day: line in the middle, not divided by 0
  const flat = max === min;
  const y = (temp) => flat
    ? (CHART.lineTop + CHART.lineBottom) / 2
    : CHART.lineBottom - ((temp - min) / range) * (CHART.lineBottom - CHART.lineTop);
  const points = temps.map((temp, i) => [x(i), Number(y(temp).toFixed(1))]);

  // Smooth curve with flat tangents at each point, so it never overshoots
  // above the warmest hour or below the coldest.
  const path = points.map(([px, py], i) => {
    if (i === 0) return `M${px} ${py}`;
    const [qx, qy] = points[i - 1];
    const mid = (qx + px) / 2;
    return `C${mid} ${qy} ${mid} ${py} ${px} ${py}`;
  }).join(' ');

  const rain = precipProbs.map((p, i) => {
    if (!(p > 0)) return '';
    const h = Math.max(2, (p / 100) * CHART.rainMax);
    return `<rect class="chart-rain" x="${x(i) - 10}" y="${(CHART.rainBottom - h).toFixed(1)}" width="20" height="${h.toFixed(1)}" rx="2"/>` +
      `<text class="chart-precip" x="${x(i)}" y="${CHART.rainLabel}">${p}%</text>`;
  }).join('');

  const dots = points.map(([px, py], i) =>
    `<circle class="chart-dot${i === 0 ? ' now' : ''}" cx="${px}" cy="${py}" r="${i === 0 ? 3.5 : 2.5}"/>` +
    `<text class="chart-temp" x="${px}" y="${py - 8}">${fmtTemp(temps[i])}</text>`).join('');

  return `
    <svg class="hourly-chart" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
      <defs>
        <linearGradient id="tempGradient" gradientUnits="userSpaceOnUse" x1="0" y1="${CHART.lineBottom}" x2="0" y2="${CHART.lineTop}">
          <stop offset="0" stop-color="var(--cool)"/>
          <stop offset="1" stop-color="var(--amber)"/>
        </linearGradient>
      </defs>
      ${rain}
      <path class="chart-line" d="${path}"/>
      ${dots}
    </svg>`;
}

// Most repeated icon in a list of weather codes, as its most repeated code.
// Ties go to the higher (more severe) code.
function predominantCode(codes) {
  const iconOf = (code) => (WEATHER[code] || {}).icon;
  const count = (code, same) => codes.filter((c) => same(c, code)).length;
  const sameIcon = (a, b) => iconOf(a) === iconOf(b);
  const sameCode = (a, b) => a === b;
  return [...codes].sort((a, b) => count(b, sameIcon) - count(a, sameIcon)
    || (sameIcon(a, b) ? count(b, sameCode) - count(a, sameCode) : 0)
    || b - a)[0];
}

// Open-Meteo's daily weathercode is the most severe of the day, so an hour of
// fog at dawn labels the whole day as foggy. Use what predominates in daylight
// instead, except that thunderstorms always show, and rain or snow do when they
// take up at least a quarter of the daylight hours.
function dailyCodeFor(day, hourly, fallback) {
  const hours = hourly.time
    .map((time, i) => ({ time, code: hourly.weathercode[i], isDay: !hourly.is_day || hourly.is_day[i] !== 0 }))
    .filter((h) => h.time.startsWith(day) && h.code != null);
  const daylight = hours.filter((h) => h.isDay);
  const codes = (daylight.length ? daylight : hours).map((h) => h.code); // no daylight at all: polar night
  if (codes.length === 0) return fallback;

  const storm = codes.filter((c) => c >= 95);
  if (storm.length) return Math.max(...storm);
  const wet = codes.filter((c) => c >= 51);
  if (wet.length >= codes.length / 4) return predominantCode(wet);
  return predominantCode(codes.filter((c) => c < 51));
}

function renderAll({ data, airQuality, name, country, lat, lon, offline, loadedAt }) {
  const cur = data.current;
  const daily = data.daily;
  const hourly = data.hourly;
  const [, desc] = wx(cur.weathercode);

  setSky(cur.weathercode, cur.is_day !== 0);
  updateClock(data.timezone);

  // Compass rotation for wind direction. Coerced to a number before going
  // into the inline SVG's `rotate(...)` attribute below — defense in depth,
  // since Open-Meteo always returns a number here today.
  const windDeg = Number(cur.wind_direction_10m) || 0;

  // Current-hour index, reused below both for the UV reading and the hourly strip
  const currentHourIdx = currentHourIdxFor(hourly.time, data.timezone);
  const uvIndex = hourly.uv_index ? hourly.uv_index[currentHourIdx] : null;
  const aqi = airQuality ? aqiInfo(airQuality.european_aqi) : null;

  const vsNormal = offline ? null : vsNormalText(daily.temperature_2m_max[0], normalMaxFor(lat, lon, data.timezone));
  const fog = fogNotice(hourly, currentHourIdx);
  const sea = offline ? null : seaFor(lat, lon);
  const storm = stormNotice(hourly, currentHourIdx);
  const nowcast = rainNowcast(data.minutely_15, data.timezone);
  const notices = [
    storm && { icon: 'storm', text: storm }, // the most serious: first
    nowcast && { icon: nowcast.snow ? 'snow' : 'rain', text: nowcast.text },
    fog && { icon: 'fog', text: fog },
  ].filter(Boolean);
  const nowcastLine = notices
    .map((n) => `<div class="nowcast" role="status">${weatherIcon(n.icon)}<span>${escapeHtml(n.text)}</span></div>`)
    .join('');

  const daylight = daily.daylight_duration || [];
  const daylightMetric = daylight[0] != null ? `
      <div class="metric">
        <div class="val">${fmtDuration(daylight[0])}</div>
        <div class="lbl">${t('daylight')}</div>
        ${daylight[1] != null ? `<div class="sub">${t('daylightTomorrow').replace('{delta}', fmtDaylightChange(daylight[1] - daylight[0]))}</div>` : ''}
      </div>` : '';

  const offlineNote = offline
    ? `<div class="offline-note" role="status">${escapeHtml(t('offlineNote').replace('{when}', formatUpdatedAt(loadedAt)))}</div>`
    : '';

  mainPanel.innerHTML = `${offlineNote}
    <div class="primary">
      <div class="place">
        <span class="place-name-row">
          <span>${escapeHtml(name)}</span>
          <button class="fav-btn${isFavorite(lat, lon) ? ' active' : ''}" aria-label="${t('favoriteAria')}">${STAR_SVG}</button>
          <button class="share-btn" aria-label="${t('shareAria')}">${SHARE_SVG}</button>
        </span>
        <span class="country">${escapeHtml(country || '')}</span>
      </div>
      <div class="temp-block">
        <div class="temp">${fmtTemp(cur.temperature_2m)}</div>
        <div class="desc">${desc}</div>
        ${vsNormal ? `<div class="vs-normal" title="${escapeHtml(t('normalHint'))}">${escapeHtml(vsNormal)}</div>` : ''}
      </div>
    </div>
    ${nowcastLine}
    <div class="metrics">
      <div class="metric">
        <div class="val">${fmtTemp(cur.apparent_temperature)}</div>
        <div class="lbl">${t('feelsLike')}</div>
      </div>
      <div class="metric">
        <div class="val">${Math.round(cur.relative_humidity_2m)}%</div>
        <div class="lbl">${t('humidity')}</div>
      </div>
      <div class="metric">
        <div class="val">${Math.round(cur.wind_speed_10m)} km/h</div>
        <div class="lbl">${t('wind')}</div>
      </div>
      <div class="metric">
        <div class="val">${Math.round(cur.wind_gusts_10m)} km/h</div>
        <div class="lbl">${t('gusts')}</div>
      </div>
      <div class="metric compass-wrap">
        <svg width="34" height="34" viewBox="0 0 34 34">
          <circle cx="17" cy="17" r="15" fill="none" stroke="var(--panel-line)" stroke-width="1.5"/>
          <g transform="rotate(${windDeg} 17 17)">
            <path d="M17 5 L21 17 L17 14 L13 17 Z" fill="var(--amber)"/>
          </g>
        </svg>
      </div>
      <div class="metric">
        <div class="val">${uvIndex != null ? Math.round(uvIndex) : '—'}</div>
        <div class="lbl">${t('uvIndex')}</div>
      </div>
      <div class="metric">
        <button type="button" class="val aqi-val clickable-metric"${aqi ? ` style="color:${aqi.color}" title="${aqi.label}"` : ''}>${aqi ? Math.round(airQuality.european_aqi) : '—'}</button>
        <div class="lbl">${t('airQuality')}</div>
      </div>
      <div class="metric">
        <div class="val">${Math.round(cur.pressure_msl)} hPa</div>
        <div class="lbl">${t('pressure')}</div>
      </div>
      <div class="metric">
        <button type="button" class="val precip-val clickable-metric">${fmtMm(daily.precipitation_sum[0])}</button>
        <div class="lbl">${t('precipitation')}</div>
      </div>
    </div>
    <div class="sun-row">
      <div class="metric">
        <div class="val">${fmtTime(daily.sunrise[0])}</div>
        <div class="lbl">${t('sunrise')}</div>
      </div>${daylightMetric}
      <div class="metric">
        <div class="val">${fmtTime(daily.sunset[0])}</div>
        <div class="lbl">${t('sunset')}</div>
      </div>
    </div>
    ${seaRowHtml(sea)}
  `;
  mainPanel.querySelector('.fav-btn').addEventListener('click', () => toggleFavorite(name, country, lat, lon));
  mainPanel.querySelector('.share-btn').addEventListener('click', (e) => shareCity(e.currentTarget, name, country, lat, lon));
  if (aqi) {
    mainPanel.querySelector('.aqi-val').addEventListener('click', (e) => { aqiModalTrigger = e.currentTarget; openAqiModal(); });
  }
  mainPanel.querySelector('.precip-val').addEventListener('click', (e) => { precipModalTrigger = e.currentTarget; openPrecipModal(); });
  // A background refresh can re-render with a modal open: focus must return to
  // the new button on close, the old one is no longer in the page.
  if (aqiModalTrigger) aqiModalTrigger = mainPanel.querySelector('.aqi-val');
  if (precipModalTrigger) precipModalTrigger = mainPanel.querySelector('.precip-val');

  // Hourly: next 24h starting from current hour
  const startIdx = currentHourIdx;
  const hoursSlice = hourly.time.slice(startIdx, startIdx + 24);
  const temps = hourly.temperature_2m.slice(startIdx, startIdx + 24);
  const codes = hourly.weathercode.slice(startIdx, startIdx + 24);
  const isDay = (hourly.is_day || []).slice(startIdx, startIdx + 24);
  const precipProbs = hourly.precipitation_probability.slice(startIdx, startIdx + 24);

  const cols = hoursSlice.map((time, i) => {
    const d = new Date(time);
    const timeLabel = i === 0 ? t('now') : d.toLocaleTimeString(t('locale'), { hour: '2-digit' });
    const [hIcon, hDesc] = wx(codes[i], isDay[i] !== 0);
    // Temperature and chance of rain are drawn in the chart below, which screen
    // readers skip: the hidden copy here keeps them in the column they belong to.
    return `
      <div class="hour-col">
        <div class="h-time">${timeLabel}</div>
        <div class="h-icon" role="img" aria-label="${hDesc}">${hIcon}</div>
        <span class="sr-only">${fmtTemp(temps[i])}${precipProbs[i] > 0 ? `, ${precipProbs[i]}%` : ''}</span>
      </div>
    `;
  }).join('');
  hourlyScroll.innerHTML = `<div class="hourly-track"><div class="hourly-cols">${cols}</div>${hourlyChart(temps, precipProbs)}</div>`;
  hourlyPanel.style.display = 'block';

  // Daily 7-day. A forecast saved on an earlier day (offline) starts with days
  // already gone: skip them, so the first row is always today.
  const today = (hourly.time[currentHourIdx] || '').slice(0, 10);
  const firstDay = Math.max(0, daily.time.findIndex((day) => day >= today));
  const days = daily.time.slice(firstDay);
  const dayMax = daily.temperature_2m_max.slice(firstDay);
  const dayMin = daily.temperature_2m_min.slice(firstDay);
  const dayCodes = daily.weathercode.slice(firstDay);
  const dayPrecip = daily.precipitation_probability_max.slice(firstDay);
  const weekMaxT = Math.max(...dayMax);
  const weekMinT = Math.min(...dayMin);
  const weekRange = Math.max(weekMaxT - weekMinT, 1);

  const spread = offline ? null : spreadFor(lat, lon);
  const spreads = days.map((day) => fmtSpread(spread, day));
  const anySpread = spreads.some(Boolean); // the ± column only exists when some day uses it, in every row (they must line up)

  dailyList.innerHTML = days.map((day, i) => {
    const d = new Date(day + 'T00:00:00');
    const dayLabel = i === 0 ? t('today') : d.toLocaleDateString(t('locale'), { weekday: 'short' });
    const [dIcon, dDesc] = wx(dailyCodeFor(day, hourly, dayCodes[i]));
    const left = ((dayMin[i] - weekMinT) / weekRange) * 100;
    const width = ((dayMax[i] - dayMin[i]) / weekRange) * 100;
    return `
      <div class="day-row">
        <div class="d-name">${dayLabel}</div>
        <div class="d-icon" role="img" aria-label="${dDesc}">${dIcon}</div>
        <div class="d-precip">${dayPrecip[i] > 0 ? dayPrecip[i] + '%' : ''}</div>
        <div class="d-range">
          <span class="d-min">${fmtTemp(dayMin[i])}</span>
          <div class="bar-track"><div class="bar-fill" style="left:${left}%; width:${Math.max(width,6)}%"></div></div>
          <span class="d-max">${fmtTemp(dayMax[i])}</span>
          ${anySpread ? `<span class="d-spread">${spreads[i]}</span>` : ''}
        </div>
      </div>
    `;
  }).join('');
  dailyNote.textContent = anySpread ? t('spreadNote').replace('{n}', spread.members) : '';
  dailyPanel.style.display = 'block';
}

// ---------- Init ----------
setRandomBackgroundPhoto(); // fire this first so the photo request starts as early as possible
setRandomRobot();
applyStaticText();
renderFavorites();
const sharedCity = getSharedCityFromUrl();
if (sharedCity) {
  if (sharedCity.name) {
    loadWeather(sharedCity.lat, sharedCity.lon, sharedCity.name, sharedCity.country);
  } else {
    const requestId = ++weatherRequestId;
    reverseGeocode(sharedCity.lat, sharedCity.lon).then((place) => {
      if (requestId !== weatherRequestId) return; // a city was picked in the meantime
      loadWeather(sharedCity.lat, sharedCity.lon, place ? place.name : t('myLocation'), place ? place.country : '');
    });
  }
} else {
  const lastCity = loadLastCity();
  if (lastCity) {
    loadWeather(lastCity.lat, lastCity.lon, lastCity.name, lastCity.country);
  } else {
    loadWeather(40.4168, -3.7038, 'Madrid', 'Spain');
  }
}
setInterval(() => {
  if (lastData) updateClock(lastData.data.timezone);
  if (document.visibilityState === 'visible') refreshWeatherIfStale();
}, 30000);

// ---------- PWA update banner ----------
function showUpdateBanner() {
  if (updateBanner.style.display === 'flex') return;
  updateBannerText.textContent = t('updateAvailable');
  updateBannerBtn.textContent = t('reloadBtn');
  updateBanner.style.display = 'flex';
}

updateBannerBtn.addEventListener('click', () => {
  window.location.reload();
});

// The service worker is network-first, so the app shell already refreshes
// itself on the network on every load — a new sw.js version is NOT what
// signals "there's an update", since sw.js itself rarely changes. What the
// user actually needs to know is that the page, its styles or its code changed
// on the server while this tab has been sitting open with the OLD ones. Detect
// that directly by comparing their ETags against what was live when the page
// loaded, instead of relying on service-worker versioning.
const APP_FILES = ['./', 'css/style.css', 'js/app.js'];
let appVersion = null; // ETags of APP_FILES when the page loaded

async function checkForAppUpdate() {
  try {
    // HEAD: only the headers are needed, and the service worker ignores it, so
    // the answer never comes from its cache.
    const responses = await Promise.all(APP_FILES.map((file) => fetch(file, { method: 'HEAD', cache: 'no-store' })));
    const etags = responses.map((res) => res.ok && (res.headers.get('etag') || res.headers.get('last-modified')));
    if (!etags.every(Boolean)) return;
    const version = etags.join(' ');
    if (appVersion === null) {
      appVersion = version;
    } else if (version !== appVersion) {
      showUpdateBanner();
    }
  } catch (e) {
    // offline or blocked — silently skip this check, try again next time
  }
}

// Back online: replace the saved forecast straight away instead of waiting for the next 30 s tick.
window.addEventListener('online', refreshWeatherIfStale);

checkForAppUpdate();
setInterval(checkForAppUpdate, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    refreshWeatherIfStale();
    checkForAppUpdate();
    setRandomBackgroundPhoto();
  }
});

if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });

  // Kept as a secondary signal: fires if sw.js itself is ever updated.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) showUpdateBanner();
  });
}
