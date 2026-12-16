# Changelog

All notable changes to this project are documented in this file, generated
from the git history. Format loosely follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versioning follows [SemVer](https://semver.org/).

## [1.12.3] - 2026-12-16

### Fixed
- Decimals now follow the app's language: "0,5 mm" in Spanish, "0.5 mm" in English (precipitation, snow and waves)

## [1.12.2] - 2026-12-16

### Fixed
- On phones, the last detail (precipitation) sat alone on the left of its row; it's now centered

## [1.12.1] - 2026-12-12

### Fixed
- Since 1.7.0 the page was much wider than the screen (hidden screen-reader text in the next-hours strip escaped it), so iOS shrank the whole app to fit, most visibly in the installed app

## [1.12.0] - 2026-12-12

### Added
- Forecast uncertainty: in the 7-day list, a "±3" next to a day's high says how much it could vary, according to the 40 scenarios of the ICON ensemble model. Only shown when it's 2° or more

## [1.11.0] - 2026-12-12

### Added
- Sea conditions for coastal places: wave height, wave period and water temperature, from Open-Meteo's marine API. Only shown when the nearest sea data is within 15 km; approximate and not for navigation

## [1.10.0] - 2026-12-12

### Added
- Thunderstorm notice: when the forecast has a thunderstorm now or in the next 12 hours, a line under the current weather says roughly when, and whether hail is possible

## [1.9.1] - 2026-12-12

### Fixed
- On iPhone-sized screens, the comparison with normal (and long city names) pushed the temperature past the edge of the panel

## [1.9.0] - 2026-12-12

### Added
- "Above or below normal": under the current weather, today's high compared with the average for these dates over the last 10 years, from Open-Meteo's historical data. It's fetched once per place and day, and kept for offline use

## [1.8.0] - 2026-12-12

### Added
- Fog notice: when visibility drops under 1 km now or in the next 6 hours, a line under the current weather says when and how far you can see
- Daylight: how long the day is, between sunrise and sunset, and how much longer or shorter tomorrow will be

## [1.7.0] - 2026-12-12

### Added
- The next-hours strip has a temperature chart: a curve with each hour's temperature over it, and bars for the chance of rain

## [1.6.1] - 2026-12-12

### Changed
- On a first visit the app starts in Spanish if the device prefers it; a language picked with the button still wins

## [1.6.0] - 2026-12-12

### Added
- Rain or snow in the next 2 hours: a line under the current weather says roughly when it will start or stop ("Rain expected around 14:30"). Only shown when it's going to rain or snow. Times are approximate: outside Central Europe and North America, Open-Meteo derives the 15-minute data from the hourly forecast

## [1.5.0] - 2026-12-12

### Added
- Offline mode: if the weather can't be loaded, the app shows the last forecast it downloaded for that place, with a note saying when it was updated, and replaces it as soon as the connection is back

### Changed
- The fonts are served from the app itself instead of Google Fonts: Google no longer receives visitors' IP addresses, and the fonts also work offline

## [1.4.15] - 2026-12-10

### Added
- Keyboard navigation: arrow keys move through the search suggestions, favorites can be opened, picked and reordered, Escape closes either list, and the focused button is clearly outlined

### Fixed
- The "new version available" banner only noticed changes in the app's code, not in its page or styles

## [1.4.14] - 2026-12-10

### Changed
- The 7-day forecast shows the weather that predominates during daylight instead of the most severe of the day, so an hour of fog at dawn no longer marks the whole day. Thunderstorms always show, and rain or snow do when they last at least a quarter of the daylight hours

## [1.4.13] - 2026-12-10

### Changed
- Weather icons are now a single line-drawn set instead of a mix of system emoji and one custom fog icon

### Fixed
- Icons, temperatures and bars in the 7-day forecast didn't line up between rows

## [1.4.12] - 2026-12-10

### Fixed
- Pressing Enter before the new search results arrived loaded a city from the previous search
- The suggestions list could reopen after picking a city if another search was still pending
- The hourly strip showed sun icons at night
- Copying the share link twice in a row left the checkmark stuck on the button
- Escape stopped closing the detail modals after clicking on their text
- The service worker stored a copy of the page for every city opened; it now keeps just one

## [1.4.11] - 2026-12-10

### Fixed
- The weather on screen is now refreshed in the background once it's over 15 minutes old (while the app is visible, or on returning to it) — an installed PWA could keep showing yesterday's weather next to today's clock
- "Use my location" rounds the coordinates to 2 decimals (~1 km), so shared links no longer reveal the exact position
- Picking a city while geolocation (or naming a shared link without `name`) was still pending got overwritten by the late response or its error
- An air quality, forecast or Nominatim request that never answers no longer leaves the app stuck loading: they now time out

## [1.4.10] - 2026-10-01

### Changed
- Fog weather icon enlarged to match the visual size of the other (emoji) weather icons

## [1.4.9] - 2026-09-30

### Fixed
- The site failed to load (blank page): 1.4.8 accidentally shipped an empty `index.html`. Restored; 1.4.8 should be skipped

## [1.4.8] - 2026-09-30

### Fixed
- Fog/freezing fog weather icon showed up as a flat gray square (the 🌫️ emoji has no pictogram on some platforms) and looked like a broken image next to the other icons — replaced with an inline SVG

## [1.4.7] - 2026-09-29

### Changed
- All scrollbars (page, detail modals, hourly strip) now share one thin, rounded, app-themed style via a single global rule, instead of only the hourly strip and detail modals having it

## [1.4.6] - 2026-09-19

### Added
- A static fallback icon for the masthead robot avatar, shown if RoboHash doesn't respond within 4s or errors out — some networks can't reach robohash.org at all, and the spot next to the logo no longer stays empty indefinitely in that case

## [1.4.5] - 2026-09-19

### Fixed
- Temperature and weather description were right-aligned against the panel's edge instead of centered under each other

## [1.4.4] - 2026-09-19

### Changed
- The air quality and precipitation detail modals' scrollbar (shown when the content overflows) restyled to match the app instead of the browser's default gray scrollbar — same thin, rounded, panel-colored style already used by the hourly forecast strip

## [1.4.3] - 2026-09-19

### Added
- `aria-pressed` on the unit and language toggles, `aria-expanded` on the favorites button, and a translated `aria-label` on the unit toggle (was relying on its visible "°C"/"°F" text alone)

### Changed
- Footer and the "climoscope" brand text gained the same text-shadow the clock already had, for legibility over bright patches of the random background photo
- Sharing: if `navigator.share` fails for a real reason, it now falls back to copying the link (previously only happened when `navigator.share` didn't exist at all); explicitly cancelling the native share sheet is still treated as "do nothing", not a failure
- A stale weather response can no longer render if an even newer city selection resolves first (re-checked the request-id guard after all the response's `await`s, not just before them)
- Minor: a corrupted `climoscope:lastCity` in localStorage now falls back to the Madrid default instead of trying to load an invalid city on startup; a missing/non-standard `is_day` from the API is treated as daytime instead of night; wind direction and humidity are coerced to numbers before being interpolated into rendered markup

## [1.4.2] - 2026-09-19

### Fixed
- Share button (desktop, clipboard-copy path): copying a link left the button permanently empty after the checkmark's 1.2s timeout instead of restoring the icon
- Air quality metric showing misleading values when the air-quality API responds without a usable European AQI: `null` rendered as "0 Good", a missing field rendered as "NaN Extremely Poor" — now shows "—" and the detail modal doesn't open
- A malformed `favorites` entry in localStorage (e.g. hand-edited or from an older format) could crash the entire app on load instead of just being skipped
- "Now" in the hourly strip, and the UV index reading, used the device's local hour instead of the viewed city's — wrong by hours when browsing a city outside your own timezone (e.g. checking Tokyo's weather from Madrid)
- Autocomplete: clearing the search box while a suggestions request was still in flight no longer reopens the dropdown with results for the abandoned query; pressing Enter right after picking a city no longer silently reloads a stale, already-selected suggestion
- Air quality and precipitation detail cards are real `<button>`s now (were `<div>`s with a click handler), so they're reachable and operable by keyboard/screen readers; both detail modals close on Escape and manage focus (move into the modal on open, return to the triggering button on close), and gained `role="dialog"`/`aria-modal`/`aria-labelledby`

## [1.4.1] - 2026-09-18

### Fixed
- Robot avatar showing a broken-image "?" icon when RoboHash is slow or fails to respond — now stays hidden until it actually loads

## [1.4.0] - 2026-09-18

### Added
- A random robot avatar next to the logo, just for fun (via [RoboHash](https://robohash.org/), no API key)

## [1.3.1] - 2026-09-18

### Fixed
- Pollen unit ("grains/m³") in the air quality modal now translates to Spanish ("granos/m³")

## [1.3.0] - 2026-09-18

### Added
- Precipitation card (today's total) with a detail modal breaking it down into rain, showers, snow, and hours with precipitation

### Changed
- Air quality modal's CSS generalized into shared, reusable "detail modal" styles (used by both it and the new precipitation modal)
- Updated README screenshot to reflect the current app (background photo, redesigned metrics grid, favorites/geolocation controls)

## [1.2.1] - 2026-09-18

### Added
- Version number shown in the footer, linking to this changelog on GitHub

### Changed
- Smaller footer font size on mobile
- Footer text simplified (dropped "no sign-up, no API key")

## [1.2.0] - 2026-09-18

### Added
- Favorites menu redesigned: a star button next to the search bar opens a dropdown (replacing the always-visible row below it), with a blurred backdrop while it's open
- Up/down buttons to reorder favorites
- Air quality detail modal: click the air quality number for the exact category, European AQI, US AQI, pollutant levels (PM2.5, PM10, NO₂, O₃, SO₂, CO), and pollen counts (Europe only, hidden elsewhere)
- Date shown next to the clock

### Changed
- Clock/date text sharpened (brighter color, layered shadow) for legibility over the background photo

### Fixed
- iOS Safari zooming the whole page in when tapping the search input (its font-size was under the 16px threshold that triggers it)

## [1.1.1] - 2026-09-18

### Fixed
- Favorite, share, and geolocation icons replaced with inline SVGs instead of emoji: emoji render with their own fixed colors regardless of CSS, so the hover-to-amber styling every other button gets had no visible effect on them, and they could look inconsistent across OS emoji fonts
- Star icon appearing vertically misaligned next to the share icon (optical-centering nudge — a 5-point star's visual weight sits lower than its bounding box's geometric center)

## [1.1.0] - 2026-09-18

### Added
- Air quality metric color-coded by European AQI category (Good/Fair/Moderate/Poor/Very Poor/Extremely Poor), with the exact category shown as a tooltip
- Random landscape background photo, from a curated no-people photo set via Picsum Photos (no API key) — reshuffled on page load and whenever the PWA regains visibility from the background

### Changed
- Background photo starts loading earlier (DNS preconnect, reordered init) so it appears sooner

### Fixed
- Background photo (and the night starfield) leaving a gap at the bottom on mobile, caused by `100vh` not tracking the browser's dynamic address bar — switched to `100dvh`

## [1.0.0] - 2026-09-15

First feature-complete, tested release.

### Added
- °C/°F unit and EN/ES language preferences, persisted in `localStorage` and applied from the first render
- Remembers the last viewed city and reopens on it (falls back to Madrid on first visit)
- Share a city via URL (`?lat=&lon=&name=&country=`): the address bar always reflects the current city, plus a share button that uses the Web Share API or copies the link
- "New version available" reload banner for the installed PWA
- Automated test suite (Node's built-in test runner, no dependencies)

### Changed
- Hourly forecast's horizontal scrollbar restyled to match the app
- More breathing room above the footer

### Fixed
- Favorite chips truncate instead of overflowing when a city name is too long
- Update-banner detection: was tied to the service worker's own version (which almost never changes, since it's network-first), so it never fired; now compares `js/app.js`'s ETag instead

## [0.3.0] - 2026-09-10

### Added
- PWA support: manifest, service worker, install icons
- UV index and air quality (European AQI) metrics
- Sunrise/sunset, and rain probability in both the hourly and 7-day forecasts
- Wind gusts and atmospheric pressure metrics
- Favorites section for cities
- Browser geolocation ("use my location"), reverse-geocoded to a place name via Nominatim

### Changed
- Service worker switched from cache-first to network-first, so app-shell updates always reach installed PWAs
- Removed the recent-cities section (redundant once favorites existed)
- Desktop layout now widens fluidly with the viewport instead of a single fixed breakpoint
- Hourly temperature bars use a cool-to-amber gradient instead of a flat color

### Fixed
- Search row and daily-forecast row overflowing on narrow (mobile/PWA) screens

## [0.2.0] - 2026-09-03

### Changed
- Widened the app container on desktop viewports

## [0.1.0] - 2026-08-28

Initial release.

### Added
- climoscope: a minimalist weather app in vanilla HTML/CSS/JS, using the Open-Meteo API for geocoding and forecasts
- English-by-default UI with an EN/ES language toggle
- Vercel deployment and Vercel Analytics
- MIT license and inline SVG favicon
- Footer author credit and a README screenshot

### Changed
- Richer dynamic background (per-condition glow accent and a night starfield)

### Fixed
- Bottom page padding being ignored on tall pages (root cause: `body` had a fixed rather than minimum height), then tuned down to a moderate value once fixed
