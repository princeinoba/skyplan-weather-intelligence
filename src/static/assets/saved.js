import { escapeHTML } from "./modules/lib/text-core.mjs";
import { getSavedLocations, getUnits, removeSavedLocation, setLastLocation, setSavedLocations } from "./modules/storage-client.mjs";

const grid = document.querySelector("[data-saved-grid]");
const count = document.querySelector("[data-saved-count]");
const compareButton = document.querySelector("[data-compare-saved]");
const clearButton = document.querySelector("[data-clear-saved]");
const comparisonSection = document.querySelector("[data-comparison-section]");
const comparisonGrid = document.querySelector("[data-comparison-grid]");
let selected = new Set();

function weatherURL(location) {
  return `/api/weather?${new URLSearchParams({ id: location.id, name: location.name, admin1: location.admin1 || "", country: location.country || "", countryCode: location.countryCode || "", latitude: String(location.latitude), longitude: String(location.longitude), timezone: location.timezone || "auto", units: getUnits() })}`;
}

function render() {
  const items = getSavedLocations();
  selected = new Set([...selected].filter(id => items.some(item => item.id === id)));
  count.textContent = String(items.length); compareButton.disabled = selected.size < 2; clearButton.disabled = items.length === 0;
  if (!items.length) { grid.innerHTML = '<div class="empty-state"><span class="empty-state__icon" aria-hidden="true">☆</span><h3>No saved locations</h3><p>Search from the dashboard and choose “Save location.”</p><a class="button button--primary" href="/">Open dashboard</a></div>'; return; }
  grid.innerHTML = items.map(location => `<article class="saved-card surface-card"><label class="saved-card__select"><input type="checkbox" data-select-location="${escapeHTML(location.id)}" ${selected.has(location.id) ? "checked" : ""}><span>Select for comparison</span></label><div><span class="saved-card__symbol" aria-hidden="true">⌖</span><h2>${escapeHTML(location.name)}</h2><p>${escapeHTML([location.admin1, location.country].filter(Boolean).join(", "))}</p><small>${escapeHTML(location.latitude.toFixed(3))}, ${escapeHTML(location.longitude.toFixed(3))}</small></div><div class="saved-card__actions"><button class="button button--primary" type="button" data-open-location="${escapeHTML(location.id)}">Open dashboard</button><button class="button button--danger" type="button" data-remove-location="${escapeHTML(location.id)}">Remove</button></div></article>`).join("");
  grid.querySelectorAll("[data-select-location]").forEach(input => input.addEventListener("change", () => { if (input.checked && selected.size >= 3) { input.checked = false; window.skyplanToast?.("Compare up to three locations.", "warning"); return; } input.checked ? selected.add(input.dataset.selectLocation) : selected.delete(input.dataset.selectLocation); compareButton.disabled = selected.size < 2; }));
  grid.querySelectorAll("[data-open-location]").forEach(button => button.addEventListener("click", () => { const selectedLocation = items.find(item => item.id === button.dataset.openLocation); if (selectedLocation) { setLastLocation(selectedLocation); window.location.href = "/"; } }));
  grid.querySelectorAll("[data-remove-location]").forEach(button => button.addEventListener("click", () => { removeSavedLocation(button.dataset.removeLocation); render(); window.skyplanToast?.("Location removed."); }));
}

async function compare() {
  const items = getSavedLocations().filter(location => selected.has(location.id));
  if (items.length < 2) return;
  compareButton.disabled = true; compareButton.textContent = "Comparing…"; comparisonSection.hidden = false; comparisonGrid.innerHTML = '<div class="assistant-loading"><span></span><span></span><span></span><p>Retrieving selected forecasts…</p></div>';
  try {
    const reports = await Promise.all(items.map(async location => { const response = await fetch(weatherURL(location)); const payload = await response.json(); if (!response.ok || !payload.report) throw new Error("A selected forecast is unavailable."); return payload.report; }));
    comparisonGrid.innerHTML = reports.map(report => { const today = report.daily[0]; return `<article class="comparison-card surface-card"><div class="comparison-card__header"><div><p class="eyebrow">${escapeHTML(report.current.condition.label)}</p><h3>${escapeHTML(report.location.name)}</h3></div><img src="/assets/icons/weather-${escapeHTML(report.current.condition.icon)}.svg" width="56" height="56" alt="${escapeHTML(report.current.condition.label)}"></div><dl><div><dt>Now</dt><dd>${escapeHTML(report.current.temperature)}${escapeHTML(report.units.temperature)}</dd></div><div><dt>Feels</dt><dd>${escapeHTML(report.current.apparentTemperature)}${escapeHTML(report.units.temperature)}</dd></div><div><dt>High / low</dt><dd>${escapeHTML(today.temperatureMax)}° / ${escapeHTML(today.temperatureMin)}°</dd></div><div><dt>Precipitation</dt><dd>${escapeHTML(today.precipitationProbabilityMax)}%</dd></div><div><dt>Wind gusts</dt><dd>${escapeHTML(today.windGustsMax)} ${escapeHTML(report.units.windSpeed)}</dd></div><div><dt>Travel signal</dt><dd>${escapeHTML(report.insights.travelRisk.label)}</dd></div></dl><button class="button button--secondary" type="button" data-open-compared="${escapeHTML(report.location.id)}">Open</button></article>`; }).join("");
    comparisonGrid.querySelectorAll("[data-open-compared]").forEach(button => button.addEventListener("click", () => { const report = reports.find(item => item.location.id === button.dataset.openCompared); if (report) { setLastLocation(report.location); window.location.href = "/"; } }));
  } catch (error) { comparisonGrid.innerHTML = `<div class="empty-state compact"><h3>Comparison unavailable</h3><p>${escapeHTML(error.message)}</p></div>`; }
  finally { compareButton.disabled = false; compareButton.textContent = "Compare selected"; }
}

compareButton?.addEventListener("click", compare);
clearButton?.addEventListener("click", () => { if (confirm("Remove every saved location from this browser?")) { setSavedLocations([]); selected.clear(); comparisonSection.hidden = true; render(); window.skyplanToast?.("Saved locations cleared."); } });
window.addEventListener("skyplan:units", () => { if (!comparisonSection.hidden && selected.size >= 2) compare(); });
window.addEventListener("skyplan:saved", render);
render();
