import { STORAGE_KEYS, normalizeLastLocation, normalizeSavedState, normalizeUnits, normalizeWeatherCache } from "./lib/storage-core.mjs";

export function readJSON(key) {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : null; }
  catch { return null; }
}

export function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

export function getUnits() {
  try { return normalizeUnits(localStorage.getItem(STORAGE_KEYS.units)); }
  catch { return "metric"; }
}

export function setUnits(units) {
  const normalized = normalizeUnits(units);
  try { localStorage.setItem(STORAGE_KEYS.units, normalized); }
  catch {}
  return normalized;
}

export function getSavedLocations() {
  return normalizeSavedState(readJSON(STORAGE_KEYS.saved)).items;
}

export function setSavedLocations(items) {
  const state = normalizeSavedState({ version: 1, items });
  writeJSON(STORAGE_KEYS.saved, state);
  window.dispatchEvent(new CustomEvent("skyplan:saved", { detail: state.items }));
  return state.items;
}

export function addSavedLocation(location) {
  const items = getSavedLocations();
  if (items.some(item => item.id === location.id)) return { items, added: false };
  const next = setSavedLocations([...items, location].slice(0, 8));
  return { items: next, added: true };
}

export function removeSavedLocation(id) {
  return setSavedLocations(getSavedLocations().filter(item => item.id !== id));
}

export function setLastLocation(location) {
  writeJSON(STORAGE_KEYS.lastLocation, { version: 1, location });
}

export function getLastLocation() {
  return normalizeLastLocation(readJSON(STORAGE_KEYS.lastLocation));
}

export function setWeatherCache(location, units, report) {
  writeJSON(STORAGE_KEYS.weatherCache, { version: 1, location, units, fetchedAt: new Date().toISOString(), report });
}

export function getWeatherCache() {
  return normalizeWeatherCache(readJSON(STORAGE_KEYS.weatherCache));
}
