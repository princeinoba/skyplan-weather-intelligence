import { escapeHTML } from "./lib/text-core.mjs";
import { formatWeatherTimestamp } from "./lib/date-core.mjs";

const icon = (condition, size = 44, className = "weather-icon") => `<img class="${className}" src="/assets/icons/weather-${escapeHTML(condition?.icon || "unknown")}.svg" width="${size}" height="${size}" alt="${escapeHTML(condition?.label || "Weather conditions")}">`;
const format = (value, timezone, options) => formatWeatherTimestamp(value, timezone, options);
const dayFormat = (value, timezone, options) => formatWeatherTimestamp(value, timezone, options, { noonForDateOnly: true });

export function renderCurrent(report) {
  const { current, location, units } = report;
  return `<article class="current-card surface-card" data-current-card><div class="current-card__header"><div><p class="eyebrow">Current conditions</p><h2>${escapeHTML([location.name, location.admin1, location.country].filter(Boolean).join(", "))}</h2><p class="muted">Updated ${escapeHTML(format(current.time, location.timezone, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))}</p></div><span class="source-badge">${report.providerStatus === "live" ? "Live forecast" : "Cached or sample data"}</span></div><div class="current-card__body"><div class="current-visual">${icon(current.condition, 112, "weather-icon weather-icon--hero")}<div><p class="current-temperature">${escapeHTML(current.temperature)}<span>${escapeHTML(units.temperature)}</span></p><p class="condition-label">${escapeHTML(current.condition.label)}</p><p class="muted">Feels like ${escapeHTML(current.apparentTemperature)}${escapeHTML(units.temperature)}</p></div></div><div class="current-summary"><p>${escapeHTML(report.insights.summary)}</p><p class="planning-note"><strong>${escapeHTML(report.insights.travelRisk.label)}.</strong> ${escapeHTML(report.insights.travelRisk.factors.length ? report.insights.travelRisk.factors.join(", ") : "No major weather hazard is evident in the near-term forecast.")}</p></div></div></article>`;
}

function metric(label, value, detail, level, symbol) {
  return `<article class="metric-card" data-level="${escapeHTML(level || "neutral")}"><div class="metric-card__icon" aria-hidden="true">${symbol}</div><div><p class="metric-card__label">${escapeHTML(label)}</p><p class="metric-card__value">${escapeHTML(value ?? "—")}</p>${detail ? `<p class="metric-card__detail">${escapeHTML(detail)}</p>` : ""}</div></article>`;
}

export function renderMetrics(report) {
  const current = report.current; const today = report.daily[0] || {};
  return [
    metric("Feels like", `${current.apparentTemperature}${report.units.temperature}`, `${current.humidity}% humidity`, "neutral", "◎"),
    metric("Wind", `${current.windSpeed} ${report.units.windSpeed}`, `Gusts ${current.windGusts} ${report.units.windSpeed} · ${current.windDirectionLabel}`, "neutral", "↝"),
    metric("Air quality", current.airQualityIndex == null ? "Unavailable" : `AQI ${current.airQualityIndex}`, current.airQuality.label, current.airQuality.level, "◌"),
    metric("UV index", current.uvIndex == null ? "Unavailable" : current.uvIndex, current.uv.label, current.uv.level, "☼"),
    metric("Sunrise", today.sunrise ? format(today.sunrise, report.location.timezone, { hour: "numeric", minute: "2-digit" }) : "—", today.sunset ? `Sunset ${format(today.sunset, report.location.timezone, { hour: "numeric", minute: "2-digit" })}` : "", "neutral", "◒"),
    metric("Pressure", current.pressure == null ? "—" : `${current.pressure} hPa`, `${current.cloudCover}% cloud cover`, "neutral", "⌁")
  ].join("");
}

export function renderHourly(report) {
  return report.hourly.slice(0, 24).map((hour, index) => `<article class="hour-card${index === 0 ? " is-current" : ""}"><p class="hour-card__time">${index === 0 ? "Now" : escapeHTML(format(hour.time, report.location.timezone, { hour: "numeric" }))}</p>${icon(hour.condition, 44, "weather-icon weather-icon--hour")}<p class="hour-card__temp">${escapeHTML(hour.temperature)}${escapeHTML(report.units.temperature)}</p><p class="hour-card__rain"><span aria-hidden="true">●</span> ${escapeHTML(hour.precipitationProbability ?? 0)}%</p><p class="hour-card__wind">${escapeHTML(hour.windSpeed)} ${escapeHTML(report.units.windSpeed)}</p></article>`).join("");
}

export function renderDaily(report) {
  return report.daily.slice(0, 10).map((day, index) => `<article class="day-row"><div class="day-row__day"><strong>${index === 0 ? "Today" : escapeHTML(dayFormat(day.date, report.location.timezone, { weekday: "short" }))}</strong><span>${escapeHTML(dayFormat(day.date, report.location.timezone, { month: "short", day: "numeric" }))}</span></div><div class="day-row__condition">${icon(day.condition, 42, "weather-icon weather-icon--day")}<span>${escapeHTML(day.condition.label)}</span></div><div class="day-row__temperature"><strong>${escapeHTML(day.temperatureMax)}${escapeHTML(report.units.temperature)}</strong><span>${escapeHTML(day.temperatureMin)}${escapeHTML(report.units.temperature)}</span></div><div class="day-row__precip"><progress class="precip-bar" max="100" value="${Math.min(100, day.precipitationProbabilityMax ?? 0)}" aria-label="Precipitation probability"></progress><span>${escapeHTML(day.precipitationProbabilityMax ?? 0)}%</span></div><div class="day-row__wind">${escapeHTML(day.windSpeedMax)} ${escapeHTML(report.units.windSpeed)}<span>gust ${escapeHTML(day.windGustsMax)}</span></div><div class="day-row__uv"><span class="level-pill" data-level="${escapeHTML(day.uv.level)}">UV ${escapeHTML(day.uvIndexMax ?? "—")}</span></div></article>`).join("");
}

export function renderInsights(report) {
  const window = report.insights.outdoorWindow;
  return `<div class="insight-grid"><article class="insight-card"><p class="eyebrow">Precipitation</p><h3>${escapeHTML(report.insights.maxPrecipitationProbability)}% peak chance</h3><p>${escapeHTML(report.insights.precipitationNext24Hours)} ${escapeHTML(report.units.precipitation)} forecast across the next 24 hours.</p></article><article class="insight-card"><p class="eyebrow">Outdoor planning</p><h3>${window ? escapeHTML(format(window.start, report.location.timezone, { weekday: "short", hour: "numeric" })) : "No clear window"}</h3><p>${window ? `The strongest relative three-hour window ends near ${escapeHTML(format(window.end, report.location.timezone, { hour: "numeric" }))}.` : "Refresh later for a more complete hourly comparison."}</p></article><article class="insight-card"><p class="eyebrow">Travel outlook</p><h3>${escapeHTML(report.insights.travelRisk.label)}</h3><p>${escapeHTML(report.insights.travelRisk.disclaimer)}</p></article></div>`;
}

export function renderReport(report) {
  const current = document.querySelector("[data-current-container]");
  const metrics = document.querySelector("[data-metrics]");
  const hourly = document.querySelector("[data-hourly]");
  const daily = document.querySelector("[data-daily]");
  const insights = document.querySelector("[data-insights]");
  if (current) current.innerHTML = renderCurrent(report);
  if (metrics) metrics.innerHTML = renderMetrics(report);
  if (hourly) hourly.innerHTML = renderHourly(report);
  if (daily) daily.innerHTML = renderDaily(report);
  if (insights) insights.innerHTML = renderInsights(report);
}

export function setBanner({ state, title, message }) {
  const banner = document.querySelector("[data-weather-banner]");
  if (!banner) return;
  banner.dataset.state = state;
  const paragraph = banner.querySelector("p");
  if (paragraph) paragraph.innerHTML = `<strong>${escapeHTML(title)}</strong><span>${escapeHTML(message)}</span>`;
}
