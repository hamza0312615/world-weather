# 🌍 World Weather & Elevation Explorer

World Weather & Elevation Explorer is a polished, production-quality, single-page web application featuring dynamic geographic discovery. It combines elements of Google Earth, Windy, and Apple Weather inside a modern dark glassmorphism dashboard overlay. Users can search for locations with autocompletion suggestions, pin coordinates on an interactive map, and view real-time meteorological conditions, structural elevation curves, local clock ticks, and multi-day forecasts.

## 🚀 Key Features

*   **Interactive Map Selection**: Powered by Leaflet.js and OpenStreetMap. Click anywhere or toggle **Precision Mode** to target coordinates using a central map crosshair.
*   **Deep Atmospheric Insights**: Displays current temperatures, feels-like temperatures, humidity, wind velocities (including direction and gusts), visibility, and weather codes.
*   **True Elevation Visualizer**: Fetches elevation data from satellite maps and draws a custom CSS/SVG altitude terrain curve (with specific indicators for Sea Level/Oceans).
*   **Ticking Clock & Daylength Indicators**: Integrates native Internationalization API clock synchronization matching the selected location's timezone. Shows sunrise, sunset, total day length, and dynamic **Golden Hour** states.
*   **Dual Forecast Engines**:
    *   *24-Hour Forecast*: A horizontally-scrollable hourly display showing temperatures, weather conditions, precipitation chances, and a visual SVG temperature trendline.
    *   *7-Day Forecast*: A weekday list showing high/low temperature ranges and conditions.
*   **Client-Side Unit Conversions**: Seamlessly switch between units without calling backend APIs again (C/F, meters/feet, kmh/mph/ms/knots). Preference is persisted in browser local storage.
*   **Favorites & Recents history**: Star locations to save them into quick-access trays. Access previous history quickly.
*   **Deep Sharing Integration**: Generates coordinate-based URL deep links (`?lat=x&lng=y&zoom=z`) and integrates with the native Web Share API for mobile devices.

---

## 🛠️ Technology Stack

This application is built with vanilla components for extreme speed, performance, and simplicity:
*   **Structure**: HTML5 Semantic elements.
*   **Styling**: Vanilla CSS3 using custom properties, Glassmorphism, CSS dark tile filters, and media-query breakpoints.
*   **Map System**: [Leaflet.js](https://leafletjs.com/) v1.9.4 & OpenStreetMap tile sets.
*   **APIs**:
    *   [Open-Meteo Forecast API](https://open-meteo.com/en/docs) (Weather & sun cycles)
    *   [Open-Meteo Elevation API](https://open-meteo.com/en/docs/elevation-api) (Terrain altitudes)
    *   [Open-Meteo Geocoding Search API](https://open-meteo.com/en/docs/geocoding-api) (Autocomplete coordinates)
    *   [OpenStreetMap Nominatim Reverse Geocoding API](https://nominatim.org/) (Reverse coordinate resolution)

*No frameworks, Node.js backends, databases, authentication, or API keys are required.*

---

## 📁 Project Structure

```text
/world-weather-explorer
│
├── index.html        # App layout and CDNs imports
├── style.css         # Glassmorphic themes and responsive layouts
├── script.js        # Core event engine, timezone clocks, and API calls
└── README.md         # Documentation
```

---

## ⚙️ How to Run

1.  **Clone or Download** the folder contents.
2.  **Open locally**:
    Because some browsers restrict local file fetches (`file://`) due to CORS policies, launching a lightweight static local server is recommended.
    *   **VS Code**: Use the *Live Server* extension.
    *   **Python**: Open terminal inside the project directory and run:
        ```bash
        python -m http.server 8000
        ```
        Then, open `http://localhost:8000` in your web browser.
    *   **Node/npm**: Run:
        ```bash
        npx serve
        ```

---

## 📡 API References & Terms

*   **Open-Meteo**: Free for non-commercial use. No API key required. [Documentation](https://open-meteo.com/).
*   **OpenStreetMap (OSM)**: Tile sets are licensed under ODbL. [License Information](https://www.openstreetmap.org/copyright).
*   **Nominatim**: Subject to usage policy. Calls are throttled and identify through user-agent headers.

---

## ⚖️ Limitations
*   *Offline capability*: Requires active internet connections to download Map tiles and execute fresh API queries. However, caching controls protect against crashes when connections drop mid-session.
*   *Reverse Geocoding limits*: Public Nominatim reverse search can be occasionally throttled on rapid map click-spam. If geocoding fails, the application falls back safely to coordinates displays.
