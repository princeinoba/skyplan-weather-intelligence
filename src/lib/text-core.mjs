export const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
export const round = (value, digits = 0) => Number.isFinite(Number(value)) ? Number(Number(value).toFixed(digits)) : null;

export function normalizeText(value, { max = 500, min = 0 } = {}) {
  if (typeof value !== "string") return "";
  const normalized = value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  return normalized.length >= min ? normalized : "";
}

export function slugify(value) {
  return normalizeText(value, { max: 120 }).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function uniqueStrings(values, { maxItems = 10, itemMax = 80 } = {}) {
  if (!Array.isArray(values)) return [];
  const result = [];
  const seen = new Set();
  for (const item of values) {
    const normalized = normalizeText(item, { max: itemMax });
    const key = normalized.toLowerCase();
    if (!normalized || seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
    if (result.length >= maxItems) break;
  }
  return result;
}

export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>'"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

export function safeNumber(value, { minimum = -Infinity, maximum = Infinity, fallback = null } = {}) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < minimum || numeric > maximum) return fallback;
  return numeric;
}
