/**
 * World Weather & Elevation Explorer
 * Vanilla JavaScript Core Engine
 */

// --- Central API Configurations ---
const API = {
  weather: 'https://api.open-meteo.com/v1/forecast',
  elevation: 'https://api.open-meteo.com/v1/elevation',
  geocoding: 'https://geocoding-api.open-meteo.com/v1/search',
  reverseGeocode: 'https://nominatim.openstreetmap.org/reverse'
};

// --- WMO Weather Code Mapping ---
const WMO_CODES = {
  0: { label: 'Clear Sky', dayEmoji: '☀️', nightEmoji: '🌙', class: 'clear' },
  1: { label: 'Mainly Clear', dayEmoji: '🌤️', nightEmoji: '🌙', class: 'clear' },
  2: { label: 'Partly Cloudy', dayEmoji: '⛅', nightEmoji: '☁️', class: 'clear' },
  3: { label: 'Overcast', dayEmoji: '☁️', nightEmoji: '☁️', class: 'rainy' },
  45: { label: 'Foggy', dayEmoji: '🌫️', nightEmoji: '🌫️', class: 'rainy' },
  48: { label: 'Rime Fog', dayEmoji: '🌫️', nightEmoji: '🌫️', class: 'rainy' },
  51: { label: 'Light Drizzle', dayEmoji: '🌦️', nightEmoji: '🌧️', class: 'rainy' },
  53: { label: 'Moderate Drizzle', dayEmoji: '🌦️', nightEmoji: '🌧️', class: 'rainy' },
  55: { label: 'Dense Drizzle', dayEmoji: '🌧️', nightEmoji: '🌧️', class: 'rainy' },
  56: { label: 'Light Freezing Drizzle', dayEmoji: '❄️', nightEmoji: '❄️', class: 'snowy' },
  57: { label: 'Dense Freezing Drizzle', dayEmoji: '❄️', nightEmoji: '❄️', class: 'snowy' },
  61: { label: 'Slight Rain', dayEmoji: '🌦️', nightEmoji: '🌧️', class: 'rainy' },
  63: { label: 'Moderate Rain', dayEmoji: '🌧️', nightEmoji: '🌧️', class: 'rainy' },
  65: { label: 'Heavy Rain', dayEmoji: '🌧️', nightEmoji: '🌧️', class: 'rainy' },
  66: { label: 'Light Freezing Rain', dayEmoji: '❄️', nightEmoji: '❄️', class: 'snowy' },
  67: { label: 'Heavy Freezing Rain', dayEmoji: '❄️', nightEmoji: '❄️', class: 'snowy' },
  71: { label: 'Slight Snowfall', dayEmoji: '🌨️', nightEmoji: '🌨️', class: 'snowy' },
  73: { label: 'Moderate Snowfall', dayEmoji: '❄️', nightEmoji: '❄️', class: 'snowy' },
  75: { label: 'Heavy Snowfall', dayEmoji: '❄️', nightEmoji: '❄️', class: 'snowy' },
  77: { label: 'Snow Grains', dayEmoji: '❄️', nightEmoji: '❄️', class: 'snowy' },
  80: { label: 'Light Showers', dayEmoji: '🌦️', nightEmoji: '🌧️', class: 'rainy' },
  81: { label: 'Moderate Showers', dayEmoji: '🌧️', nightEmoji: '🌧️', class: 'rainy' },
  82: { label: 'Violent Showers', dayEmoji: '⛈️', nightEmoji: '⛈️', class: 'stormy' },
  85: { label: 'Light Snow Showers', dayEmoji: '🌨️', nightEmoji: '🌨️', class: 'snowy' },
  86: { label: 'Heavy Snow Showers', dayEmoji: '❄️', nightEmoji: '❄️', class: 'snowy' },
  95: { label: 'Thunderstorm', dayEmoji: '⛈️', nightEmoji: '⛈️', class: 'stormy' },
  96: { label: 'Thunderstorm & Hail', dayEmoji: '⛈️', nightEmoji: '⛈️', class: 'stormy' },
  99: { label: 'Heavy Thunderstorm', dayEmoji: '⛈️', nightEmoji: '⛈️', class: 'stormy' }
};

// --- Application State ---
let map = null;
let currentMarker = null;
let currentAbortController = null;
let liveClockInterval = null;
let activeWeatherCache = null;
let activeElevationCache = null;
let activeLocationName = 'Custom Location';
let activeCountry = '';
let activeCoordinates = { lat: 0.0, lng: 0.0 };
let myLocationCoords = null;
let searchDebounceTimer = null;
let lastUpdateTime = null;
let pollingInterval = null;
let selectedSuggestionIndex = -1;

// Default Application Settings
let settings = {
  tempUnit: 'C',
  windUnit: 'kmh',
  elevationUnit: 'm',
  mapAppearance: 'dark',
  animations: 'on'
};

// Storage Arrays
let favorites = [];
let recentLocations = [];

// --- Initialize App ---
document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  loadFavorites();
  loadRecentLocations();
  initMap();
  bindEvents();
  loadURLLocation();
});

// --- Settings Management ---
function loadSettings() {
  const saved = localStorage.getItem('weatherExplorerSettings');
  if (saved) {
    try {
      settings = { ...settings, ...JSON.parse(saved) };
    } catch (e) {
      console.error('Settings parse error, resetting standard settings', e);
    }
  }
  applySettingsUI();
}

function saveSettings() {
  localStorage.setItem('weatherExplorerSettings', JSON.stringify(settings));
}

function applySettingsUI() {
  // Sync button states in Settings drawer
  document.querySelectorAll('#setting-temp .toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.value === settings.tempUnit);
  });
  document.querySelectorAll('#setting-wind .toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.value === settings.windUnit);
  });
  document.querySelectorAll('#setting-elevation .toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.value === settings.elevationUnit);
  });
  document.querySelectorAll('#setting-theme .toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.value === settings.mapAppearance);
  });
  document.querySelectorAll('#setting-animations .toggle-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.value === settings.animations);
  });

  // Apply visual settings classes to body
  document.body.classList.toggle('no-animations', settings.animations === 'off');
  
  if (map) {
    const mapContainer = document.getElementById('map');
    mapContainer.classList.toggle('map-dark-theme', settings.mapAppearance === 'dark');
  }

  // If we already have data loaded, recalculate and re-render the widgets instantly
  if (activeWeatherCache) {
    updateWeatherUI();
    updateForecastUI();
  }
  if (activeElevationCache !== null) {
    updateElevationUI(activeElevationCache);
  }
}

// --- Map Initialization ---
function initMap() {
  // Centered at default global coordinates, low zoom
  map = L.map('map', {
    zoomControl: false, // We use custom styled controls
    minZoom: 2,
    maxZoom: 18
  }).setView([20, 0], 2);

  // Standard OpenStreetMap Tile Layer
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  // Setup initial map class for dark theme
  const mapContainer = document.getElementById('map');
  mapContainer.classList.toggle('map-dark-theme', settings.mapAppearance === 'dark');

  // Map click listener
  map.on('click', handleMapClick);

  // Add subtle moveend hook for Precision Mode update center coordinates if visible
  map.on('moveend', () => {
    const crosshair = document.getElementById('map-crosshair');
    if (crosshair && !crosshair.classList.contains('hidden')) {
      // Precision Mode active, update values temporarily without querying API automatically
      const center = map.getCenter();
      updateCoordinatesDisplay(center.lat, center.lng);
    }
  });
}

function handleMapClick(e) {
  // If Precision Mode is active, click selection is bypassed in favor of center button
  const crosshair = document.getElementById('map-crosshair');
  if (crosshair && !crosshair.classList.contains('hidden')) return;

  const lat = parseFloat(e.latlng.lat.toFixed(4));
  const lng = parseFloat(e.latlng.lng.toFixed(4));
  
  selectLocation(lat, lng);
}

// --- Dynamic Pin Rendering ---
function updateMarker(lat, lng, label) {
  const customIcon = L.divIcon({
    className: 'custom-map-marker',
    html: '<div class="marker-pulse"></div><div class="marker-pin"></div>',
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });

  if (currentMarker) {
    currentMarker.setLatLng([lat, lng]);
  } else {
    currentMarker = L.marker([lat, lng], { icon: customIcon }).addTo(map);
  }

  // Bind a nice popup detailing the current coordinates & name
  const tempText = activeWeatherCache ? `${formatTemperature(activeWeatherCache.current.temperature_2m)}` : '';
  const descText = activeWeatherCache ? getWeatherCodeInfo(activeWeatherCache.current.weather_code, activeWeatherCache.current.is_day).label : '';
  
  let popupContent = `<div style="font-family: var(--font-sans); color: #fff; padding: 2px;">
    <h5 style="margin: 0; font-size: 13px; font-weight:600;">📍 ${label || 'Selected Location'}</h5>
    <p style="margin: 4px 0 0 0; font-size: 11px; color: var(--text-secondary);">${lat.toFixed(4)}°, ${lng.toFixed(4)}°</p>
    ${tempText ? `<p style="margin: 4px 0 0 0; font-size: 12px; font-weight:600; color:var(--accent-color);">${tempText} - ${descText}</p>` : ''}
  </div>`;

  currentMarker.bindPopup(popupContent, {
    closeButton: false,
    className: 'custom-leaflet-popup'
  });
}

// --- Coordinate Formatting ---
function formatCoordinates(lat, lng) {
  const latStr = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`;
  const lngStr = `${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`;
  return { latStr, lngStr };
}

function updateCoordinatesDisplay(lat, lng) {
  const formatted = formatCoordinates(lat, lng);
  const valLat = document.getElementById('val-latitude');
  const valLng = document.getElementById('val-longitude');
  if (valLat) valLat.textContent = formatted.latStr;
  if (valLng) valLng.textContent = formatted.lngStr;
}

// --- Central Selection Coordinator ---
async function selectLocation(lat, lng, optionalName = '', optionalCountry = '') {
  // Validate coordinates inputs
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    triggerToast('Invalid coordinate ranges.', 'error');
    return;
  }

  // Stop old pending requests
  if (currentAbortController) {
    currentAbortController.abort();
  }
  currentAbortController = new AbortController();
  const signal = currentAbortController.signal;

  activeCoordinates = { lat, lng };

  // UI state transitions
  fadeEmptyState();
  showLoading();
  updateCoordinatesDisplay(lat, lng);
  
  // Close suggestion box
  hideSuggestions();
  
  // Clean live ticking intervals during loading
  if (liveClockInterval) {
    clearInterval(liveClockInterval);
  }

  // Open the side info panel drawer
  const infoPanel = document.getElementById('info-panel');
  infoPanel.classList.remove('hidden');
  
  // Fly map to coordinates if we clicked far away or searched
  const currentZoom = map.getZoom();
  map.setView([lat, lng], Math.max(currentZoom, 7), { animate: true, duration: 1 });

  // Update marker before fetching details
  updateMarker(lat, lng, optionalName || 'Loading...');

  // Setup temporary values
  activeLocationName = optionalName || 'Custom Location';
  activeCountry = optionalCountry || '';
  updateHeaderTitle(activeLocationName, activeCountry);

  try {
    // Parallelize weather, elevation, and Nominatim reverse geocode fetches
    const results = await Promise.allSettled([
      fetchWeather(lat, lng, signal),
      fetchElevation(lat, lng, signal),
      reverseGeocode(lat, lng, signal)
    ]);

    // Handle Aborted states safely
    if (signal.aborted) return;

    // 1. Weather Result
    const weatherRes = results[0];
    if (weatherRes.status === 'fulfilled' && weatherRes.value) {
      activeWeatherCache = weatherRes.value;
      lastUpdateTime = new Date();
      updateWeatherUI();
      updateForecastUI();
      // Setup timezone & clock
      updateLocalTime(activeWeatherCache.timezone, activeWeatherCache.utc_offset_seconds);
      startPollingRefresh(lat, lng);
    } else {
      showWeatherError();
    }

    // 2. Elevation Result
    const elevationRes = results[1];
    if (elevationRes.status === 'fulfilled' && elevationRes.value !== null) {
      activeElevationCache = elevationRes.value;
      updateElevationUI(elevationRes.value);
    } else {
      showElevationError();
    }

    // 3. Reverse Geocode Result
    const geocodeRes = results[2];
    if (geocodeRes.status === 'fulfilled' && geocodeRes.value) {
      const geo = geocodeRes.value;
      activeLocationName = geo.name;
      activeCountry = geo.country;
      updateHeaderTitle(activeLocationName, activeCountry);
      // Move history queue
      addRecentLocation(activeLocationName, activeCountry, lat, lng);
    } else {
      if (!optionalName) {
        activeLocationName = 'Custom Location';
        activeCountry = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        updateHeaderTitle(activeLocationName, activeCountry);
      }
    }

    // Refresh custom marker popup with fetched weather details
    updateMarker(lat, lng, activeLocationName);

    // Sync distance display if geolocation was previously authorized
    updateDistanceDisplay();

    // Sync URLs
    updateURL(lat, lng);

    // Sync save state buttons
    updateFavoriteButtonUI();

    // Mark loading wrappers complete
    hideLoading();

  } catch (err) {
    if (err.name !== 'AbortError') {
      console.error('Parallel requests failure', err);
      triggerToast('Unable to fetch complete location data.', 'error');
    }
  }
}

// --- Fetch APIs Wrappers ---
async function fetchWeather(lat, lng, signal) {
  const url = `${API.weather}?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility,is_day&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=auto`;
  
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Weather API error status');
  return await response.json();
}

async function fetchElevation(lat, lng, signal) {
  const url = `${API.elevation}?latitude=${lat}&longitude=${lng}`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Elevation API error status');
  const data = await response.json();
  return (data && data.elevation !== undefined) ? data.elevation[0] : null;
}

async function reverseGeocode(lat, lng, signal) {
  // Free nominatim usage requires proper identifier
  const url = `${API.reverseGeocode}?format=json&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1`;
  
  const response = await fetch(url, {
    headers: { 'User-Agent': 'WorldWeatherElevationExplorer/1.0 (contact: sohail@weather.local)' },
    signal
  });
  
  if (!response.ok) return null;
  const data = await response.json();
  if (data && data.address) {
    // Resolve clean name labels
    const addr = data.address;
    const name = addr.city || addr.town || addr.village || addr.suburb || addr.municipality || addr.county || addr.state || 'Custom Location';
    const country = addr.country || '';
    return { name, country };
  }
  return null;
}

// --- UI Updates: Title & Header ---
function updateHeaderTitle(name, country) {
  const panelName = document.getElementById('panel-location-name');
  const panelSub = document.getElementById('panel-location-sub');
  
  if (panelName) panelName.textContent = name;
  if (panelSub) panelSub.textContent = country || `${activeCoordinates.lat.toFixed(4)}°, ${activeCoordinates.lng.toFixed(4)}°`;
}

// --- UI Updates: Weather Hero Widget ---
function updateWeatherUI() {
  if (!activeWeatherCache) return;

  const current = activeWeatherCache.current;
  const wmoInfo = getWeatherCodeInfo(current.weather_code, current.is_day);

  // Dynamic values
  document.getElementById('hero-weather-icon').textContent = wmoInfo.emoji;
  document.getElementById('hero-temp-val').textContent = formatTemperatureValue(current.temperature_2m);
  document.getElementById('hero-weather-desc').textContent = wmoInfo.label;
  document.getElementById('hero-feels-like').textContent = formatTemperatureValue(current.apparent_temperature);
  
  // Format update timestamps
  updateRefreshTimestampDisplay();

  // Dynamic Weather Color Background Class
  const heroSection = document.getElementById('weather-hero-section');
  heroSection.className = 'card weather-hero-card skeleton-container'; // Reset and keep skeleton container
  heroSection.classList.add(wmoInfo.class);

  // Detail boxes updates
  document.getElementById('detail-humidity').textContent = `${current.relative_humidity_2m}%`;
  document.getElementById('detail-clouds').textContent = `${current.cloud_cover}%`;
  document.getElementById('detail-pressure').textContent = `${Intl.NumberFormat().format(Math.round(current.pressure_msl))} hPa`;
  
  // Visibility formatting
  const visKm = current.visibility / 1000;
  document.getElementById('detail-visibility').textContent = `${Intl.NumberFormat().format(visKm)} km`;
  
  // Precipitation
  document.getElementById('detail-precip').textContent = `${current.precipitation} mm`;

  // Wind speed units mapping
  const windVal = formatWind(current.wind_speed_10m);
  const gustVal = formatWind(current.wind_gusts_10m);
  document.getElementById('detail-wind').textContent = windVal;
  document.getElementById('detail-wind-dir').textContent = `${current.wind_direction_10m}° (${getWindCardinal(current.wind_direction_10m)})`;
  document.getElementById('detail-wind-gusts').textContent = gustVal;

  // UV index extraction matching current hour
  let uvVal = '0 Low';
  if (activeWeatherCache.hourly && activeWeatherCache.hourly.time) {
    const nowLocal = new Date();
    // find closest matching index in hourly
    let matchIdx = 0;
    let minDiff = Infinity;
    for (let i = 0; i < activeWeatherCache.hourly.time.length; i++) {
      const t = new Date(activeWeatherCache.hourly.time[i]);
      const diff = Math.abs(nowLocal - t);
      if (diff < minDiff) {
        minDiff = diff;
        matchIdx = i;
      }
    }
    const rawUV = activeWeatherCache.hourly.uv_index[matchIdx];
    uvVal = `${rawUV} ${getUVLabel(rawUV)}`;
  }
  document.getElementById('detail-uv').textContent = uvVal;

  // Sunset & Sunrise Widget details
  const daily = activeWeatherCache.daily;
  if (daily && daily.sunrise && daily.sunset) {
    const localSunriseStr = formatSunTime(daily.sunrise[0], activeWeatherCache.timezone);
    const localSunsetStr = formatSunTime(daily.sunset[0], activeWeatherCache.timezone);
    document.getElementById('val-sunrise').textContent = localSunriseStr;
    document.getElementById('val-sunset').textContent = localSunsetStr;

    // Calculate length
    const sr = new Date(daily.sunrise[0]);
    const ss = new Date(daily.sunset[0]);
    const diffMs = ss - sr;
    const diffHours = Math.floor(diffMs / 3600000);
    const diffMins = Math.floor((diffMs % 3600000) / 60000);
    document.getElementById('val-day-length').textContent = `${diffHours}h ${diffMins}m`;

    // Golden hour status indicator (approx 1 hour after sunrise or 1 hour before sunset)
    const nowTime = new Date();
    const isGoldenHour = checkGoldenHour(nowTime, sr, ss);
    const valGolden = document.getElementById('val-golden-hour');
    const containerGolden = document.getElementById('golden-hour-container');
    if (valGolden) {
      valGolden.textContent = isGoldenHour ? 'Active' : 'Inactive';
      containerGolden.classList.toggle('active-golden', isGoldenHour);
    }
  }
}

// --- Dynamic Conversion Helpers ---
function formatTemperatureValue(valCelsius) {
  if (settings.tempUnit === 'F') {
    return Math.round(valCelsius * 9/5 + 32);
  }
  return Math.round(valCelsius);
}

function formatTemperature(valCelsius) {
  return `${formatTemperatureValue(valCelsius)}°${settings.tempUnit}`;
}

function formatWind(speedKmh) {
  if (settings.windUnit === 'mph') {
    return `${Math.round(speedKmh * 0.621371)} mph`;
  } else if (settings.windUnit === 'ms') {
    return `${Math.round(speedKmh / 3.6)} m/s`;
  } else if (settings.windUnit === 'knots') {
    return `${Math.round(speedKmh * 0.539957)} knots`;
  }
  return `${Math.round(speedKmh)} km/h`;
}

function getWindCardinal(deg) {
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(deg / 22.5) % 16;
  return directions[index];
}

function getUVLabel(uv) {
  if (uv <= 2) return 'Low';
  if (uv <= 5) return 'Mod';
  if (uv <= 7) return 'High';
  if (uv <= 10) return 'V. High';
  return 'Extreme';
}

function checkGoldenHour(now, sunrise, sunset) {
  const oneHour = 60 * 60 * 1000;
  const afterSunrise = now >= sunrise && now <= new Date(sunrise.getTime() + oneHour);
  const beforeSunset = now >= new Date(sunset.getTime() - oneHour) && now <= sunset;
  return afterSunrise || beforeSunset;
}

function formatSunTime(isoStr, tzName) {
  try {
    const date = new Date(isoStr);
    const formatter = new Intl.DateTimeFormat([], {
      timeZone: tzName,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
    return formatter.format(date);
  } catch (e) {
    return '--:--';
  }
}

// --- WMO Emojis Decoders ---
function getWeatherCodeInfo(code, isDay) {
  const mapping = WMO_CODES[code] || { label: 'Unknown Condition', dayEmoji: '⛅', nightEmoji: '☁️', class: 'clear' };
  return {
    label: mapping.label,
    emoji: isDay ? mapping.dayEmoji : mapping.nightEmoji,
    class: mapping.class + (isDay ? '-day' : '-night')
  };
}

// --- UI Updates: Elevation Widget ---
function updateElevationUI(elevationMeters) {
  const elevationVal = document.getElementById('val-elevation');
  const elevationUnit = document.getElementById('val-elevation-unit');
  const contextLabel = document.getElementById('elevation-context');
  const elevationIcon = document.getElementById('elevation-icon');

  let displayVal = elevationMeters;
  let unitLabel = 'm';

  // Toggle units
  if (settings.elevationUnit === 'ft') {
    displayVal = Math.round(elevationMeters * 3.28084);
    unitLabel = 'ft';
  } else {
    displayVal = Math.round(elevationMeters);
  }

  elevationVal.textContent = Intl.NumberFormat().format(displayVal);
  elevationUnit.textContent = unitLabel;

  // Ocean/Sea Level detection
  const isNearZero = Math.abs(elevationMeters) <= 1;
  const isSea = isNearZero && (activeLocationName === 'Custom Location' || activeLocationName === '' || activeLocationName.includes('Ocean') || activeLocationName.includes('Sea'));

  if (isSea) {
    contextLabel.textContent = 'Sea Level / Ocean';
    elevationIcon.textContent = '🌊';
  } else {
    contextLabel.textContent = elevationMeters < 0 ? 'Below Sea Level' : 'Above Sea Level';
    elevationIcon.textContent = '⛰️';
  }

  // Draw Elevation Visualizer SVG Terrain
  const path = document.getElementById('visualizer-terrain-path');
  const dot = document.getElementById('visualizer-indicator-dot');
  
  if (path && dot) {
    // Map elevation level (-100m to 4000m) into a height range inside SVG (height=30)
    // Sea level is line y=26. Max height y=4.
    const minVal = -50;
    const maxVal = 3000;
    const clampedVal = Math.max(minVal, Math.min(maxVal, elevationMeters));
    
    // Percent height ratio
    const ratio = (clampedVal - minVal) / (maxVal - minVal);
    const targetY = 26 - (ratio * 20); // range between Y: 26 and Y: 6
    
    // Draw visual bezier curve
    path.setAttribute('d', `M 0 26 Q 50 ${targetY} 100 26`);
    dot.setAttribute('cy', targetY.toString());
  }
}

// --- UI Updates: Timezone & Clock Widget ---
function updateLocalTime(timezoneName, offsetSeconds) {
  const clock = document.getElementById('val-local-time');
  const dateLabel = document.getElementById('val-local-date');
  const tzNameLabel = document.getElementById('val-timezone-name');
  const tzOffsetLabel = document.getElementById('val-timezone-offset');

  tzNameLabel.textContent = timezoneName;
  
  // Format Offset (e.g. UTC+05:00)
  const offsetHours = offsetSeconds / 3600;
  const absOffset = Math.abs(offsetHours);
  const offsetH = Math.floor(absOffset);
  const offsetM = Math.round((absOffset - offsetH) * 60);
  const sign = offsetHours >= 0 ? '+' : '-';
  const paddedH = String(offsetH).padStart(2, '0');
  const paddedM = String(offsetM).padStart(2, '0');
  tzOffsetLabel.textContent = `UTC${sign}${paddedH}:${paddedM}`;

  // Tick clock
  const updateClock = () => {
    try {
      const timeStr = new Intl.DateTimeFormat([], {
        timeZone: timezoneName,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }).format(new Date());

      const dateStr = new Intl.DateTimeFormat([], {
        timeZone: timezoneName,
        weekday: 'long',
        month: 'long',
        day: 'numeric'
      }).format(new Date());

      clock.textContent = timeStr;
      dateLabel.textContent = dateStr;
    } catch (e) {
      clock.textContent = '--:--';
      dateLabel.textContent = '--';
    }
  };

  updateClock();
  liveClockInterval = setInterval(updateClock, 30000); // Check time every 30s
}

// --- UI Updates: Hourly & 7-Day Forecast ---
function updateForecastUI() {
  if (!activeWeatherCache) return;

  // 1. Render 24 Hours list
  const hourly = activeWeatherCache.hourly;
  const hourlyRow = document.getElementById('hourly-forecast-list');
  hourlyRow.innerHTML = ''; // Reset

  const nowLocal = new Date();
  let hourlyPoints = []; // coordinates mapping temperatures for sparkline
  
  // Find current hour index inside hourly array
  let startIndex = 0;
  let minDiff = Infinity;
  for (let i = 0; i < hourly.time.length; i++) {
    const t = new Date(hourly.time[i]);
    const diff = Math.abs(nowLocal - t);
    if (diff < minDiff) {
      minDiff = diff;
      startIndex = i;
    }
  }

  // Get next 24 elements from startIndex
  for (let k = 0; k < 24; k++) {
    const idx = startIndex + k;
    if (idx >= hourly.time.length) break;

    const timeVal = new Date(hourly.time[idx]);
    const tempVal = hourly.temperature_2m[idx];
    const code = hourly.weather_code[idx];
    const precipProb = hourly.precipitation_probability[idx];
    const windVal = hourly.wind_speed_10m[idx];
    const hourLabel = k === 0 ? 'Now' : timeVal.toLocaleTimeString([], { hour: 'numeric' });

    // Weather condition matching
    // Approx is_day based on daily sunrise/sunset timings or simpler hours estimation
    const isDayHour = timeVal.getHours() > 6 && timeVal.getHours() < 19;
    const wmo = getWeatherCodeInfo(code, isDayHour);

    const card = document.createElement('div');
    card.className = 'hourly-card';
    card.innerHTML = `
      <span class="hour">${hourLabel}</span>
      <span class="emoji" title="${wmo.label}">${wmo.emoji}</span>
      <span class="temp">${formatTemperatureValue(tempVal)}°</span>
      ${precipProb > 0 ? `<span class="precip-prob">💧${precipProb}%</span>` : '<span class="precip-prob" style="opacity:0">0%</span>'}
      <span class="wind">${formatWind(windVal).split(' ')[0]}</span>
    `;

    hourlyRow.appendChild(card);
    hourlyPoints.push(tempVal);
  }

  // 2. Render SVG Temp Spark Chart
  const svg = document.getElementById('hourly-temp-svg');
  const wrapper = document.getElementById('hourly-chart-container');
  
  if (svg && hourlyPoints.length > 0) {
    wrapper.classList.remove('hidden');
    svg.innerHTML = ''; // reset svg
    
    const minT = Math.min(...hourlyPoints);
    const maxT = Math.max(...hourlyPoints);
    const range = maxT - minT === 0 ? 1 : maxT - minT;
    
    // Width corresponds to total hourly elements size: cardWidth=82px (72px + 10px gap)
    const cardWidth = 82;
    const totalW = 24 * cardWidth;
    svg.setAttribute('viewBox', `0 0 ${totalW} 40`);
    
    // Draw SVG polyline points
    let pointsStr = '';
    for (let p = 0; p < hourlyPoints.length; p++) {
      const x = p * cardWidth + 41; // Center index offset inside card width
      const val = hourlyPoints[p];
      const y = 35 - ((val - minT) / range * 25); // Range from y=10 to y=35
      pointsStr += `${x},${y} `;
    }

    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('points', pointsStr.trim());
    poly.setAttribute('class', 'hourly-trend-line');
    svg.appendChild(poly);
  }

  // 3. Render 7 Days Forecast
  const daily = activeWeatherCache.daily;
  const dailyList = document.getElementById('daily-forecast-list');
  dailyList.innerHTML = ''; // Reset

  if (daily && daily.time) {
    for (let d = 0; d < daily.time.length; d++) {
      const dateVal = new Date(daily.time[d]);
      const maxTemp = daily.temperature_2m_max[d];
      const minTemp = daily.temperature_2m_min[d];
      const code = daily.weather_code[d];
      const precip = daily.precipitation_probability_max[d];
      const wmo = getWeatherCodeInfo(code, true);

      // Determine day label
      let dayName = dateVal.toLocaleDateString([], { weekday: 'short' });
      if (d === 0) dayName = 'Today';

      const row = document.createElement('div');
      row.className = 'daily-row';
      row.innerHTML = `
        <span class="day-name">${dayName}</span>
        <span class="emoji" title="${wmo.label}">${wmo.emoji}</span>
        <span class="desc">${wmo.label}${precip > 0 ? ` (${precip}%)` : ''}</span>
        <div class="temp-range">
          <span class="high-temp">${formatTemperatureValue(maxTemp)}°</span>
          <span class="low-temp">${formatTemperatureValue(minTemp)}°</span>
        </div>
      `;
      dailyList.appendChild(row);
    }
  }
}

// --- Autocomplete Geocoding Search ---
async function searchLocations(query) {
  const loader = document.getElementById('search-loading');
  if (loader) loader.classList.remove('hidden');

  try {
    const url = `${API.geocoding}?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Search error status');
    
    const data = await response.json();
    
    if (loader) loader.classList.add('hidden');
    
    if (data && data.results) {
      showSuggestions(data.results);
    } else {
      showSuggestions([]); // empty state
    }
  } catch (err) {
    if (loader) loader.classList.add('hidden');
    console.error('Search suggestions fail', err);
  }
}

function showSuggestions(results) {
  const dropdown = document.getElementById('suggestions-dropdown');
  dropdown.innerHTML = ''; // reset
  selectedSuggestionIndex = -1;

  if (results.length === 0) {
    dropdown.innerHTML = '<li class="drawer-empty-state">No matching locations found</li>';
    dropdown.classList.remove('hidden');
    return;
  }

  results.forEach((item, index) => {
    const li = document.createElement('li');
    li.setAttribute('role', 'option');
    li.setAttribute('id', `suggestion-opt-${index}`);
    
    // Country flag emoji mapping if available
    const flag = getFlagEmoji(item.country_code);
    const countryLabel = [item.admin1, item.country].filter(Boolean).join(', ');

    li.innerHTML = `
      <div class="suggestion-name">${flag ? `${flag} ` : ''}${item.name}</div>
      <div class="suggestion-admin">${countryLabel}</div>
    `;

    li.addEventListener('click', () => {
      selectLocation(item.latitude, item.longitude, item.name, countryLabel);
    });

    dropdown.appendChild(li);
  });

  dropdown.classList.remove('hidden');
}

function hideSuggestions() {
  const dropdown = document.getElementById('suggestions-dropdown');
  if (dropdown) {
    dropdown.classList.add('hidden');
    dropdown.innerHTML = '';
  }
  selectedSuggestionIndex = -1;
}

// Simple country code flag lookup helper
function getFlagEmoji(countryCode) {
  if (!countryCode) return '';
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char =>  127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

// --- Favorites Manager ---
function loadFavorites() {
  const saved = localStorage.getItem('weatherExplorerFavorites');
  if (saved) {
    try {
      favorites = JSON.parse(saved);
    } catch (e) {
      favorites = [];
    }
  }
  renderFavoritesUI();
}

function saveFavorites() {
  localStorage.setItem('weatherExplorerFavorites', JSON.stringify(favorites));
  renderFavoritesUI();
  updateFavoriteButtonUI();
}

function toggleFavorite(name, lat, lng, country) {
  const index = favorites.findIndex(f => f.latitude.toFixed(4) === lat.toFixed(4) && f.longitude.toFixed(4) === lng.toFixed(4));
  
  if (index >= 0) {
    favorites.splice(index, 1);
    triggerToast('Location removed from Favorites', 'success');
  } else {
    favorites.push({
      name,
      latitude: lat,
      longitude: lng,
      country,
      timestamp: Date.now()
    });
    triggerToast('Location saved to Favorites', 'success');
  }
  saveFavorites();
}

function updateFavoriteButtonUI() {
  const btn = document.getElementById('btn-save-favorite');
  if (!btn) return;

  const lat = activeCoordinates.lat;
  const lng = activeCoordinates.lng;
  
  const isFav = favorites.some(f => f.latitude.toFixed(4) === lat.toFixed(4) && f.longitude.toFixed(4) === lng.toFixed(4));
  btn.classList.toggle('active', isFav);
  btn.title = isFav ? 'Remove from Favorites' : 'Add to Favorites';
}

function renderFavoritesUI() {
  const list = document.getElementById('favorites-list');
  const empty = document.getElementById('favorites-empty');
  list.innerHTML = ''; // reset

  if (favorites.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }

  if (empty) empty.style.display = 'none';

  // Sort by recent saves
  favorites.slice().sort((a,b) => b.timestamp - a.timestamp).forEach(item => {
    const li = document.createElement('li');
    li.className = 'drawer-item';
    
    li.innerHTML = `
      <div class="item-details">
        <span class="item-name">⭐ ${item.name}</span>
        <span class="item-coords">${item.latitude.toFixed(4)}°, ${item.longitude.toFixed(4)}°</span>
      </div>
      <button class="item-delete-btn" title="Delete">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
      </button>
    `;

    // Click handler to load location
    li.addEventListener('click', (e) => {
      if (e.target.closest('.item-delete-btn')) {
        e.stopPropagation();
        toggleFavorite(item.name, item.latitude, item.longitude, item.country);
        return;
      }
      selectLocation(item.latitude, item.longitude, item.name, item.country);
      // Close sidebar drawer
      document.getElementById('sidebar-favorites').classList.add('hidden');
      document.getElementById('btn-favorites').classList.remove('active');
    });

    list.appendChild(li);
  });
}

// --- History: Recent Locations ---
function loadRecentLocations() {
  const saved = localStorage.getItem('weatherExplorerRecents');
  if (saved) {
    try {
      recentLocations = JSON.parse(saved);
    } catch (e) {
      recentLocations = [];
    }
  }
  renderRecentsUI();
}

function saveRecentLocations() {
  localStorage.setItem('weatherExplorerRecents', JSON.stringify(recentLocations));
  renderRecentsUI();
}

function addRecentLocation(name, country, lat, lng) {
  // Check duplicates
  const index = recentLocations.findIndex(r => r.latitude.toFixed(4) === lat.toFixed(4) && r.longitude.toFixed(4) === lng.toFixed(4));
  if (index >= 0) {
    // Remove duplicate to bring it to top
    recentLocations.splice(index, 1);
  }

  recentLocations.unshift({
    name,
    country,
    latitude: lat,
    longitude: lng,
    timestamp: Date.now()
  });

  // Keep max 10
  if (recentLocations.length > 10) {
    recentLocations.pop();
  }

  saveRecentLocations();
}

function renderRecentsUI() {
  const list = document.getElementById('recent-locations-list');
  const empty = document.getElementById('recents-empty');
  list.innerHTML = '';

  if (recentLocations.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }

  if (empty) empty.style.display = 'none';

  recentLocations.forEach(item => {
    const li = document.createElement('li');
    li.className = 'drawer-item';
    li.innerHTML = `
      <div class="item-details">
        <span class="item-name">${item.name}</span>
        <span class="item-coords">${item.latitude.toFixed(4)}°, ${item.longitude.toFixed(4)}°</span>
      </div>
    `;

    li.addEventListener('click', () => {
      selectLocation(item.latitude, item.longitude, item.name, item.country);
      document.getElementById('sidebar-favorites').classList.add('hidden');
      document.getElementById('btn-favorites').classList.remove('active');
    });

    list.appendChild(li);
  });
}

// --- Distance Calculation (Haversine Formula) ---
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of the Earth in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function updateDistanceDisplay() {
  const card = document.getElementById('distance-card');
  const val = document.getElementById('val-distance');
  
  if (myLocationCoords && activeCoordinates.lat && activeCoordinates.lng) {
    const dist = calculateDistance(myLocationCoords.lat, myLocationCoords.lng, activeCoordinates.lat, activeCoordinates.lng);
    card.classList.remove('hidden');
    val.textContent = `${Intl.NumberFormat().format(Math.round(dist))} km`;
  } else {
    card.classList.add('hidden');
  }
}

// --- Deep-linking URL States Parser ---
function loadURLLocation() {
  const params = new URLSearchParams(window.location.search);
  const latParam = parseFloat(params.get('lat'));
  const lngParam = parseFloat(params.get('lng'));
  const zoomParam = parseInt(params.get('zoom'));

  if (!isNaN(latParam) && !isNaN(lngParam)) {
    if (latParam >= -90 && latParam <= 90 && lngParam >= -180 && lngParam <= 180) {
      if (!isNaN(zoomParam)) {
        map.setZoom(zoomParam);
      }
      selectLocation(latParam, lngParam);
    }
  }
}

function updateURL(lat, lng) {
  const currentZoom = map.getZoom();
  const url = `${window.location.pathname}?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}&zoom=${currentZoom}`;
  window.history.replaceState({ lat, lng }, '', url);
}

// --- Share and Clipboard APIs ---
function copyCoordinates() {
  const coordsText = `${activeCoordinates.lat.toFixed(4)}, ${activeCoordinates.lng.toFixed(4)}`;
  const textLabel = document.getElementById('copy-btn-text');

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(coordsText)
      .then(() => showCopyFeedback())
      .catch(() => fallbackCopy(coordsText));
  } else {
    fallbackCopy(coordsText);
  }
}

function fallbackCopy(text) {
  const input = document.createElement('textarea');
  input.value = text;
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.appendChild(input);
  input.select();
  try {
    document.execCommand('copy');
    showCopyFeedback();
  } catch (err) {
    triggerToast('Failed to copy coordinates', 'error');
  }
  document.body.removeChild(input);
}

function showCopyFeedback() {
  const textLabel = document.getElementById('copy-btn-text');
  textLabel.textContent = '✓ Copied!';
  triggerToast('Coordinates copied to Clipboard', 'success');
  setTimeout(() => {
    textLabel.textContent = 'Copy Coordinates';
  }, 2000);
}

function shareLocation() {
  const currentZoom = map.getZoom();
  const shareUrl = `${window.location.origin}${window.location.pathname}?lat=${activeCoordinates.lat.toFixed(4)}&lng=${activeCoordinates.lng.toFixed(4)}&zoom=${currentZoom}`;

  if (navigator.share) {
    navigator.share({
      title: `Weather at ${activeLocationName}`,
      text: `Check out weather & elevation details for ${activeLocationName}`,
      url: shareUrl
    }).catch(err => {
      // Ignore abort errors
      if (err.name !== 'AbortError') {
        copyShareFallback(shareUrl);
      }
    });
  } else {
    copyShareFallback(shareUrl);
  }
}

function copyShareFallback(url) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url)
      .then(() => triggerToast('Share link copied to Clipboard', 'success'))
      .catch(() => triggerToast('Unable to copy share URL', 'error'));
  }
}

// --- Toast Alerts System ---
function triggerToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;

  container.appendChild(toast);

  // Animate slide up & destroy
  setTimeout(() => {
    toast.style.animation = 'slide-up-fade 0.3s var(--transition-smooth) reverse forwards';
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  }, 3000);
}

// --- Skeletons & Fallback States ---
function showLoading() {
  document.getElementById('weather-hero-section').classList.remove('loaded');
  document.getElementById('elevation-widget').classList.remove('loaded');
  document.getElementById('time-widget').classList.remove('loaded');
  document.getElementById('sun-widget').classList.remove('loaded');
}

function hideLoading() {
  document.getElementById('weather-hero-section').classList.add('loaded');
  document.getElementById('elevation-widget').classList.add('loaded');
  document.getElementById('time-widget').classList.add('loaded');
  document.getElementById('sun-widget').classList.add('loaded');
}

function showWeatherError() {
  const heroDesc = document.getElementById('hero-weather-desc');
  const tempVal = document.getElementById('hero-temp-val');
  if (heroDesc) heroDesc.textContent = '⚠️ Weather unavailable';
  if (tempVal) tempVal.textContent = '--';
  document.getElementById('weather-hero-section').classList.add('loaded');
}

function showElevationError() {
  const val = document.getElementById('val-elevation');
  const context = document.getElementById('elevation-context');
  if (val) val.textContent = '--';
  if (context) context.textContent = 'Elevation lookup failed';
  document.getElementById('elevation-widget').classList.add('loaded');
}

function updateRefreshTimestampDisplay() {
  const stamp = document.getElementById('update-timestamp');
  if (!stamp || !lastUpdateTime) return;

  const diffSec = Math.floor((new Date() - lastUpdateTime) / 1000);
  if (diffSec < 60) {
    stamp.textContent = 'Updated just now';
  } else {
    const mins = Math.floor(diffSec / 60);
    stamp.textContent = `Updated ${mins} min ago`;
  }
}

// Refresh clock label timestamp every minute
setInterval(updateRefreshTimestampDisplay, 60000);

// --- Polling refresh timer ---
function startPollingRefresh(lat, lng) {
  if (pollingInterval) {
    clearInterval(pollingInterval);
  }
  
  // Refresh weather every 10 minutes (600,000 ms)
  pollingInterval = setInterval(() => {
    // Only fetch if browser window tab is actively visible to prevent aggressive background polls
    if (document.visibilityState === 'visible') {
      refreshDataOnly();
    }
  }, 600000);
}

async function refreshDataOnly() {
  const refreshBtn = document.getElementById('btn-refresh');
  if (refreshBtn) refreshBtn.classList.add('spinning');

  try {
    const lat = activeCoordinates.lat;
    const lng = activeCoordinates.lng;

    // Parallel fetch weather & elevation
    const results = await Promise.allSettled([
      fetchWeather(lat, lng),
      fetchElevation(lat, lng)
    ]);

    if (results[0].status === 'fulfilled' && results[0].value) {
      activeWeatherCache = results[0].value;
      lastUpdateTime = new Date();
      updateWeatherUI();
      updateForecastUI();
      triggerToast('Weather details refreshed', 'success');
    }

    if (results[1].status === 'fulfilled' && results[1].value !== null) {
      activeElevationCache = results[1].value;
      updateElevationUI(activeElevationCache);
    }
  } catch (err) {
    console.error('Data refresh error', err);
    triggerToast('Refresh failed', 'error');
  } finally {
    if (refreshBtn) refreshBtn.classList.remove('spinning');
  }
}

// --- Empty State fade-out ---
function fadeEmptyState() {
  const emptyState = document.getElementById('empty-state');
  if (emptyState && !emptyState.classList.contains('fade-out')) {
    emptyState.classList.add('fade-out');
  }
}

// --- UI Drawer Toggles ---
function closeAllDrawers() {
  document.getElementById('sidebar-favorites').classList.add('hidden');
  document.getElementById('sidebar-settings').classList.add('hidden');
  document.getElementById('btn-favorites').classList.remove('active');
  document.getElementById('btn-settings').classList.remove('active');
}

function toggleDrawer(drawerId, triggerBtnId) {
  const drawer = document.getElementById(drawerId);
  const btn = document.getElementById(triggerBtnId);
  const isHidden = drawer.classList.contains('hidden');

  closeAllDrawers();

  if (isHidden) {
    drawer.classList.remove('hidden');
    btn.classList.add('active');
  }
}

// --- Geolocation Handle ---
function triggerMyLocation() {
  if (!navigator.geolocation) {
    triggerToast('Geolocation not supported by your browser', 'error');
    return;
  }

  triggerToast('Accessing your position...', 'success');

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const lat = parseFloat(position.coords.latitude.toFixed(4));
      const lng = parseFloat(position.coords.longitude.toFixed(4));
      myLocationCoords = { lat, lng };

      // Update distance card display & select location
      selectLocation(lat, lng, 'My Current Location');
    },
    (error) => {
      console.warn('Geolocation denied', error);
      triggerToast('Location permission denied. Search for your city instead.', 'error');
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

// --- Keyboard Suggestions Navigation ---
function handleSearchKeyboard(e) {
  const dropdown = document.getElementById('suggestions-dropdown');
  if (!dropdown || dropdown.classList.contains('hidden')) return;

  const items = dropdown.querySelectorAll('li');
  if (items.length === 0) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    selectedSuggestionIndex = (selectedSuggestionIndex + 1) % items.length;
    focusSuggestion(items);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    selectedSuggestionIndex = (selectedSuggestionIndex - 1 + items.length) % items.length;
    focusSuggestion(items);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (selectedSuggestionIndex >= 0 && selectedSuggestionIndex < items.length) {
      items[selectedSuggestionIndex].click();
    } else {
      // select first suggestion if exists
      items[0].click();
    }
  } else if (e.key === 'Escape') {
    hideSuggestions();
  }
}

function focusSuggestion(items) {
  items.forEach((item, index) => {
    item.classList.toggle('focused', index === selectedSuggestionIndex);
    if (index === selectedSuggestionIndex) {
      item.scrollIntoView({ block: 'nearest' });
      // Update aria-activedescendant for accessibility
      document.getElementById('search-input').setAttribute('aria-activedescendant', item.id);
    }
  });
}

// --- UI Event Listeners binding ---
function bindEvents() {
  // Logo resets world view
  document.getElementById('header-logo-btn').addEventListener('click', resetToWorldView);

  // Search input typing debounce (350ms)
  const searchInput = document.getElementById('search-input');
  const clearBtn = document.getElementById('search-clear-btn');

  searchInput.addEventListener('input', (e) => {
    const q = e.target.value.trim();
    
    // Toggle clear search button visibility
    clearBtn.classList.toggle('hidden', q.length === 0);

    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
    }

    if (q.length < 2) {
      hideSuggestions();
      return;
    }

    searchDebounceTimer = setTimeout(() => {
      searchLocations(q);
    }, 350);
  });

  searchInput.addEventListener('keydown', handleSearchKeyboard);

  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    clearBtn.classList.add('hidden');
    hideSuggestions();
    searchInput.focus();
  });

  // Close suggestion boxes when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
      hideSuggestions();
    }
  });

  // Floating controls toggles
  document.getElementById('btn-favorites').addEventListener('click', () => {
    toggleDrawer('sidebar-favorites', 'btn-favorites');
  });

  document.getElementById('btn-settings').addEventListener('click', () => {
    toggleDrawer('sidebar-settings', 'btn-settings');
  });

  document.getElementById('btn-my-location').addEventListener('click', triggerMyLocation);

  // Close buttons for drawers
  document.querySelectorAll('.drawer-close-btn').forEach(btn => {
    btn.addEventListener('click', closeAllDrawers);
  });

  // Action Panel closures
  document.getElementById('btn-close-panel').addEventListener('click', () => {
    const panel = document.getElementById('info-panel');
    panel.classList.add('hidden');
    // Remove marker
    if (currentMarker) {
      map.removeLayer(currentMarker);
      currentMarker = null;
    }
  });

  // Refresh manual triggers
  document.getElementById('btn-refresh').addEventListener('click', refreshDataOnly);

  // Favorites save trigger
  document.getElementById('btn-save-favorite').addEventListener('click', () => {
    toggleFavorite(activeLocationName, activeCoordinates.lat, activeCoordinates.lng, activeCountry);
  });

  // Copy coordinates trigger
  document.getElementById('btn-copy-coords').addEventListener('click', copyCoordinates);

  // Share coordinates trigger
  document.getElementById('btn-share').addEventListener('click', shareLocation);

  // Setting buttons changes
  document.querySelectorAll('.toggle-group .toggle-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const value = e.target.dataset.value;
      const group = e.target.closest('.toggle-group').id;

      if (group === 'setting-temp') {
        settings.tempUnit = value;
      } else if (group === 'setting-wind') {
        settings.windUnit = value;
      } else if (group === 'setting-elevation') {
        settings.elevationUnit = value;
      } else if (group === 'setting-theme') {
        settings.mapAppearance = value;
      } else if (group === 'setting-animations') {
        settings.animations = value;
      }

      saveSettings();
      applySettingsUI();
    });
  });

  // Empty state search trigger
  document.getElementById('empty-state-search-btn').addEventListener('click', () => {
    document.getElementById('search-input').focus();
  });

  // Map extra custom buttons
  document.getElementById('map-control-reset').addEventListener('click', resetToWorldView);
  
  // Precision Mode Crosshair Trigger
  const crosshairBtn = document.getElementById('map-control-crosshair');
  const crosshairOverlay = document.getElementById('map-crosshair');
  crosshairBtn.addEventListener('click', () => {
    const isActive = crosshairOverlay.classList.contains('hidden');
    crosshairOverlay.classList.toggle('hidden', !isActive);
    crosshairBtn.classList.toggle('active', isActive);

    if (isActive) {
      fadeEmptyState();
      // Center coordinates update on active
      const center = map.getCenter();
      updateCoordinatesDisplay(center.lat, center.lng);
      triggerToast('Precision Mode Active. Center map to select location.', 'success');
    }
  });

  document.getElementById('map-crosshair-select').addEventListener('click', () => {
    const center = map.getCenter();
    const lat = parseFloat(center.lat.toFixed(4));
    const lng = parseFloat(center.lng.toFixed(4));
    
    // Close Precision Mode
    crosshairOverlay.classList.add('hidden');
    crosshairBtn.classList.remove('active');
    
    selectLocation(lat, lng);
  });

  // Drag handles bottom sheet (Mobile draggable panel indication)
  const infoPanel = document.getElementById('info-panel');
  const handler = document.querySelector('.bottom-sheet-handler');
  let startY = 0;
  let startHeight = 0;

  handler.addEventListener('touchstart', (e) => {
    startY = e.touches[0].clientY;
    startHeight = parseInt(document.defaultView.getComputedStyle(infoPanel).height, 10);
    // Remove transitions temporarily while dragging
    infoPanel.style.transition = 'none';
  });

  handler.addEventListener('touchmove', (e) => {
    const deltaY = e.touches[0].clientY - startY;
    // Calculate new height, clamp between 20vh and 85vh
    const newHeight = startHeight - deltaY;
    const vh = window.innerHeight;
    
    if (newHeight > 0.15 * vh && newHeight < 0.85 * vh) {
      infoPanel.style.height = `${newHeight}px`;
    }
  });

  handler.addEventListener('touchend', () => {
    // Restore transition styles
    infoPanel.style.transition = '';
    
    // Auto snaps height levels: snap either to 30vh (collapsed summary) or 75vh (full detail)
    const currentHeight = parseInt(infoPanel.style.height, 10);
    const vh = window.innerHeight;
    
    if (currentHeight < 0.45 * vh) {
      infoPanel.style.height = '35vh';
    } else {
      infoPanel.style.height = '70vh';
    }
  });
}

function resetToWorldView() {
  map.setView([20, 0], 2);
  
  // Hide panel
  document.getElementById('info-panel').classList.add('hidden');
  
  // Restore empty state
  const emptyState = document.getElementById('empty-state');
  emptyState.classList.remove('fade-out');

  // Clear query parameters
  window.history.replaceState({}, '', window.location.pathname);

  if (currentMarker) {
    map.removeLayer(currentMarker);
    currentMarker = null;
  }

  // Clear polling timers
  if (pollingInterval) {
    clearInterval(pollingInterval);
  }

  closeAllDrawers();
}

// --- Browser Online / Offline monitoring ---
window.addEventListener('online', () => {
  triggerToast('You are back online.', 'success');
  // Auto refresh
  if (activeCoordinates.lat && activeCoordinates.lng) {
    refreshDataOnly();
  }
});

window.addEventListener('offline', () => {
  triggerToast("You're offline. Caching features are active.", 'error');
});
