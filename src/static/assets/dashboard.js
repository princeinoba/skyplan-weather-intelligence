import { normalizeLocation } from "./modules/lib/location-core.mjs";
import { escapeHTML } from "./modules/lib/text-core.mjs";
import { addSavedLocation, getLastLocation, getSavedLocations, getUnits, getWeatherCache, setLastLocation, setWeatherCache } from "./modules/storage-client.mjs";
import { renderReport, setBanner } from "./modules/weather-renderer.mjs";

const workspace = document.querySelector("[data-weather-workspace]");
const form = document.querySelector("[data-location-form]");
const input = form?.elements.q;
const results = document.querySelector("[data-location-results]");
const saveButton = document.querySelector("[data-save-location]");
const initialLocation = (() => { try { return normalizeLocation(JSON.parse(workspace?.dataset.initialLocation || "null")); } catch { return null; } })();
let currentLocation = getLastLocation() || initialLocation;
let currentReport = null;
let searchTimer = null;
let searchAbort = null;
let weatherAbort = null;

window.skyplanWeatherState = { location: currentLocation, report: null };

function weatherURL(location, units) {
  const params = new URLSearchParams({
    id: location.id,
    name: location.name,
    admin1: location.admin1 || "",
    country: location.country || "",
    countryCode: location.countryCode || "",
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    timezone: location.timezone || "auto",
    units
  });
  if (location.elevation != null) params.set("elevation", String(location.elevation));
  return `/api/weather?${params}`;
}

function updateSaveButton() {
  if (!saveButton || !currentLocation) return;
  const saved = getSavedLocations().some(location => location.id === currentLocation.id);
  saveButton.textContent = saved ? "★ Saved" : "☆ Save location";
  saveButton.disabled = saved;
}

function renderSavedQuick() {
  const container = document.querySelector("[data-saved-quick]"); if (!container) return;
  const items = getSavedLocations();
  if (!items.length) { container.innerHTML = '<p class="muted">No saved locations yet.</p>'; return; }
  container.innerHTML = items.slice(0, 5).map(location => `<button type="button" data-saved-id="${escapeHTML(location.id)}"><span>${escapeHTML(location.name)}</span><small>${escapeHTML(location.admin1 || location.country)}</small></button>`).join("");
  container.querySelectorAll("[data-saved-id]").forEach(button => button.addEventListener("click", () => { const location = items.find(item => item.id === button.dataset.savedId); if (location) selectLocation(location); }));
}

function publishReport(report) {
  currentReport = report;
  currentLocation = report.location;
  window.skyplanWeatherState = { location: currentLocation, report };
  setLastLocation(currentLocation);
  setWeatherCache(currentLocation, report.units.system, report);
  renderReport(report);
  updateSaveButton();
  renderSavedQuick();
  window.dispatchEvent(new CustomEvent("skyplan:weather", { detail: { location: currentLocation, report } }));
}

async function fetchWeather(location, { reason = "load" } = {}) {
  const normalized = normalizeLocation(location); if (!normalized) return;
  currentLocation = normalized; window.skyplanWeatherState.location = normalized; updateSaveButton();
  weatherAbort?.abort(); weatherAbort = new AbortController();
  setBanner({ state: "loading", title: "Loading live weather", message: `Requesting current forecast data for ${normalized.name}…` });
  document.querySelector("[data-weather-workspace]")?.setAttribute("aria-busy", "true");
  try {
    const response = await fetch(weatherURL(normalized, getUnits()), { signal: weatherAbort.signal, headers: { accept: "application/json" } });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.report) throw new Error(payload?.error?.message || "The forecast is unavailable.");
    publishReport(payload.report);
    const status = payload.report.providerStatus === "live" ? "live" : "preview";
    setBanner({ state: status, title: status === "live" ? "Live weather" : "Local verification fixture", message: status === "live" ? `Forecast updated for ${payload.report.location.name}.` : "This development build is using a deterministic weather fixture." });
    if (reason === "search" || reason === "geolocation") window.skyplanToast?.(`${payload.report.location.name} forecast loaded.`);
  } catch (error) {
    if (error.name === "AbortError") return;
    const cached = getWeatherCache();
    const sameLocation = cached?.location?.id === normalized.id && cached.units === getUnits() && cached.isUsableOffline;
    if (sameLocation) {
      publishReport({ ...cached.report, providerStatus: "cached" });
      const minutes = Math.max(1, Math.round(cached.ageMs / 60000));
      setBanner({ state: "cached", title: "Cached weather", message: `Live data failed. Showing a forecast saved about ${minutes} minute${minutes === 1 ? "" : "s"} ago.` });
      window.skyplanToast?.("Live weather failed; a cached forecast is shown.", "warning");
    } else {
      setBanner({ state: "error", title: "Live weather unavailable", message: "The sample preview remains visible. Check the network and try again." });
      window.skyplanToast?.(error.message, "error");
    }
  } finally { document.querySelector("[data-weather-workspace]")?.removeAttribute("aria-busy"); }
}

function selectLocation(location, reason = "search") {
  const normalized = normalizeLocation(location); if (!normalized) return;
  if (results) { results.hidden = true; results.innerHTML = ""; input?.setAttribute("aria-expanded", "false"); }
  if (input) input.value = [normalized.name, normalized.admin1, normalized.country].filter(Boolean).join(", ");
  fetchWeather(normalized, { reason });
}

function renderLocationResults(locations) {
  if (!results || !input) return;
  if (!locations.length) { results.innerHTML = '<div class="location-result-empty">No matching locations. Try a city and region.</div>'; results.hidden = false; input.setAttribute("aria-expanded", "true"); return; }
  results.innerHTML = locations.map((location, index) => `<button type="button" role="option" aria-selected="false" data-location-option="${index}"><span><strong>${escapeHTML(location.name)}</strong><small>${escapeHTML([location.admin1, location.country].filter(Boolean).join(", "))}</small></span><span class="location-coordinates">${escapeHTML(location.latitude.toFixed(2))}, ${escapeHTML(location.longitude.toFixed(2))}</span></button>`).join("");
  results.hidden = false; input.setAttribute("aria-expanded", "true");
  results.querySelectorAll("[data-location-option]").forEach(button => button.addEventListener("click", () => selectLocation(locations[Number(button.dataset.locationOption)])));
}

async function search(query) {
  searchAbort?.abort(); searchAbort = new AbortController();
  results.hidden = false; results.innerHTML = '<div class="location-result-empty">Searching locations…</div>';
  try {
    const response = await fetch(`/api/locations?q=${encodeURIComponent(query)}&count=8`, { signal: searchAbort.signal });
    const payload = await response.json(); if (!response.ok) throw new Error(payload?.error?.message || "Location search failed.");
    renderLocationResults(payload.results || []);
  } catch (error) { if (error.name !== "AbortError") renderLocationResults([]); }
}

input?.addEventListener("input", () => {
  clearTimeout(searchTimer); const query = input.value.trim();
  if (query.length < 2) { results.hidden = true; input.setAttribute("aria-expanded", "false"); return; }
  searchTimer = setTimeout(() => search(query), 260);
});
input?.addEventListener("keydown", event => {
  const options = [...results.querySelectorAll("[role=option]")]; if (!options.length || results.hidden) return;
  const active = options.indexOf(document.activeElement);
  if (event.key === "ArrowDown") { event.preventDefault(); options[Math.min(options.length - 1, active + 1)]?.focus(); }
  if (event.key === "Escape") { results.hidden = true; input.setAttribute("aria-expanded", "false"); }
});
results?.addEventListener("keydown", event => {
  const options = [...results.querySelectorAll("[role=option]")]; const active = options.indexOf(document.activeElement);
  if (event.key === "ArrowDown") { event.preventDefault(); options[(active + 1) % options.length]?.focus(); }
  if (event.key === "ArrowUp") { event.preventDefault(); (active <= 0 ? input : options[active - 1])?.focus(); }
  if (event.key === "Escape") { results.hidden = true; input.focus(); }
});
form?.addEventListener("submit", event => { event.preventDefault(); const first = results.querySelector("[role=option]"); if (first && !results.hidden) first.click(); else if (input.value.trim().length >= 2) search(input.value.trim()); });

document.querySelectorAll("[data-default-location]").forEach(button => button.addEventListener("click", () => { try { selectLocation(JSON.parse(button.dataset.defaultLocation)); } catch {} }));
document.querySelectorAll("[data-refresh-weather]").forEach(button => button.addEventListener("click", () => currentLocation && fetchWeather(currentLocation, { reason: "refresh" })));
saveButton?.addEventListener("click", () => { if (!currentLocation) return; const result = addSavedLocation(currentLocation); updateSaveButton(); renderSavedQuick(); window.skyplanToast?.(result.added ? `${currentLocation.name} saved on this device.` : `${currentLocation.name} is already saved.`); });

document.querySelector("[data-use-location]")?.addEventListener("click", () => {
  if (!navigator.geolocation) { window.skyplanToast?.("Geolocation is not supported in this browser.", "error"); return; }
  setBanner({ state: "loading", title: "Requesting your location", message: "Your browser will ask for permission. Coordinates are used only for this weather request." });
  navigator.geolocation.getCurrentPosition(position => selectLocation({ id: `device-${position.coords.latitude.toFixed(3)}-${position.coords.longitude.toFixed(3)}`, name: "My location", admin1: "", country: "", countryCode: "", latitude: position.coords.latitude, longitude: position.coords.longitude, timezone: "auto", elevation: position.coords.altitude }, "geolocation"), error => { setBanner({ state: "error", title: "Location permission unavailable", message: error.message || "Search for a city instead." }); }, { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 });
});

window.addEventListener("skyplan:units", event => { if (currentLocation) fetchWeather(currentLocation, { reason: "units" }); });
window.addEventListener("skyplan:saved", () => { updateSaveButton(); renderSavedQuick(); });

document.addEventListener("click", event => { if (results && !results.hidden && !form.contains(event.target)) { results.hidden = true; input?.setAttribute("aria-expanded", "false"); } });

renderSavedQuick(); updateSaveButton();
if (currentLocation) fetchWeather(currentLocation, { reason: "initial" });
