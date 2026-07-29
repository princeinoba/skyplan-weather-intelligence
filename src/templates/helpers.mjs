import { escapeHTML } from "../lib/text-core.mjs";
import { locationLabel } from "../lib/location-core.mjs";
import { formatWeatherTimestamp } from "../lib/date-core.mjs";

export function weatherIcon(condition, { size = 72, className = "weather-icon" } = {}) {
  const icon = condition?.icon || "unknown";
  const label = condition?.label || "Weather conditions";
  return `<img class="${escapeHTML(className)}" src="/assets/icons/weather-${escapeHTML(icon)}.svg" width="${size}" height="${size}" alt="${escapeHTML(label)}">`;
}

export function formatDate(value, timezone = "UTC", options = {}) {
  return escapeHTML(formatWeatherTimestamp(value, timezone, options));
}

export function formatLocalDay(value, timezone = "UTC", options = {}) {
  return escapeHTML(formatWeatherTimestamp(value, timezone, options, { noonForDateOnly: true }));
}

export function locationText(location) {
  return escapeHTML(locationLabel(location));
}

export function metricCard({ label, value, detail = "", level = "neutral", icon = "metric" }) {
  return `<article class="metric-card" data-level="${escapeHTML(level)}"><div class="metric-card__icon" aria-hidden="true">${escapeHTML(icon)}</div><div><p class="metric-card__label">${escapeHTML(label)}</p><p class="metric-card__value">${escapeHTML(value ?? "—")}</p>${detail ? `<p class="metric-card__detail">${escapeHTML(detail)}</p>` : ""}</div></article>`;
}

export function renderCurrent(report) {
  const { current, location, units } = report;
  return `<article class="current-card surface-card" data-current-card>
    <div class="current-card__header">
      <div>
        <p class="eyebrow">Current conditions</p>
        <h2>${locationText(location)}</h2>
        <p class="muted">Updated ${formatDate(current.time, location.timezone, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
      </div>
      <span class="source-badge">${escapeHTML(report.providerStatus === "live" ? "Live forecast" : "Sample preview")}</span>
    </div>
    <div class="current-card__body">
      <div class="current-visual">${weatherIcon(current.condition, { size: 112, className: "weather-icon weather-icon--hero" })}<div><p class="current-temperature">${escapeHTML(current.temperature)}<span>${escapeHTML(units.temperature)}</span></p><p class="condition-label">${escapeHTML(current.condition.label)}</p><p class="muted">Feels like ${escapeHTML(current.apparentTemperature)}${escapeHTML(units.temperature)}</p></div></div>
      <div class="current-summary"><p>${escapeHTML(report.insights.summary)}</p><p class="planning-note"><strong>${escapeHTML(report.insights.travelRisk.label)}.</strong> ${escapeHTML(report.insights.travelRisk.factors.length ? report.insights.travelRisk.factors.join(", ") : "No major weather hazard is evident in the near-term forecast.")}</p></div>
    </div>
  </article>`;
}

export function renderMetrics(report) {
  const { current, daily, units } = report;
  const today = daily[0] ?? {};
  return [
    metricCard({ label: "Feels like", value: `${current.apparentTemperature}${units.temperature}`, detail: `${current.humidity}% humidity`, icon: "◎" }),
    metricCard({ label: "Wind", value: `${current.windSpeed} ${units.windSpeed}`, detail: `Gusts ${current.windGusts} ${units.windSpeed} · ${current.windDirectionLabel}`, icon: "↝" }),
    metricCard({ label: "Air quality", value: current.airQualityIndex === null ? "Unavailable" : `AQI ${current.airQualityIndex}`, detail: current.airQuality.label, level: current.airQuality.level, icon: "◌" }),
    metricCard({ label: "UV index", value: current.uvIndex === null ? "Unavailable" : current.uvIndex, detail: current.uv.label, level: current.uv.level, icon: "☼" }),
    metricCard({ label: "Sunrise", value: today.sunrise ? formatDate(today.sunrise, report.location.timezone, { hour: "numeric", minute: "2-digit" }) : "—", detail: today.sunset ? `Sunset ${formatDate(today.sunset, report.location.timezone, { hour: "numeric", minute: "2-digit" })}` : "", icon: "◒" }),
    metricCard({ label: "Pressure", value: current.pressure === null ? "—" : `${current.pressure} hPa`, detail: `${current.cloudCover}% cloud cover`, icon: "⌁" })
  ].join("");
}

export function renderHourly(report, count = 24) {
  return report.hourly.slice(0, count).map((hour, index) => `<article class="hour-card${index === 0 ? " is-current" : ""}">
    <p class="hour-card__time">${index === 0 ? "Now" : formatDate(hour.time, report.location.timezone, { hour: "numeric" })}</p>
    ${weatherIcon(hour.condition, { size: 44, className: "weather-icon weather-icon--hour" })}
    <p class="hour-card__temp">${escapeHTML(hour.temperature)}${escapeHTML(report.units.temperature)}</p>
    <p class="hour-card__rain"><span aria-hidden="true">●</span> ${escapeHTML(hour.precipitationProbability ?? 0)}%</p>
    <p class="hour-card__wind">${escapeHTML(hour.windSpeed)} ${escapeHTML(report.units.windSpeed)}</p>
  </article>`).join("");
}

export function renderDaily(report, count = 10) {
  return report.daily.slice(0, count).map((day, index) => `<article class="day-row">
    <div class="day-row__day"><strong>${index === 0 ? "Today" : formatLocalDay(day.date, report.location.timezone, { weekday: "short" })}</strong><span>${formatLocalDay(day.date, report.location.timezone, { month: "short", day: "numeric" })}</span></div>
    <div class="day-row__condition">${weatherIcon(day.condition, { size: 42, className: "weather-icon weather-icon--day" })}<span>${escapeHTML(day.condition.label)}</span></div>
    <div class="day-row__temperature"><strong>${escapeHTML(day.temperatureMax)}${escapeHTML(report.units.temperature)}</strong><span>${escapeHTML(day.temperatureMin)}${escapeHTML(report.units.temperature)}</span></div>
    <div class="day-row__precip"><progress class="precip-bar" max="100" value="${Math.min(100, day.precipitationProbabilityMax ?? 0)}" aria-label="Precipitation probability"></progress><span>${escapeHTML(day.precipitationProbabilityMax ?? 0)}%</span></div>
    <div class="day-row__wind">${escapeHTML(day.windSpeedMax)} ${escapeHTML(report.units.windSpeed)}<span>gust ${escapeHTML(day.windGustsMax)}</span></div>
    <div class="day-row__uv"><span class="level-pill" data-level="${escapeHTML(day.uv.level)}">UV ${escapeHTML(day.uvIndexMax ?? "—")}</span></div>
  </article>`).join("");
}

export function renderInsights(report) {
  const window = report.insights.outdoorWindow;
  return `<div class="insight-grid">
    <article class="insight-card"><p class="eyebrow">Precipitation</p><h3>${escapeHTML(report.insights.maxPrecipitationProbability)}% peak chance</h3><p>${escapeHTML(report.insights.precipitationNext24Hours)} ${escapeHTML(report.units.precipitation)} forecast across the next 24 hours.</p></article>
    <article class="insight-card"><p class="eyebrow">Outdoor planning</p><h3>${window ? formatDate(window.start, report.location.timezone, { weekday: "short", hour: "numeric" }) : "No clear window"}</h3><p>${window ? `The strongest relative three-hour window ends near ${formatDate(window.end, report.location.timezone, { hour: "numeric" })}.` : "Refresh later for a more complete hourly comparison."}</p></article>
    <article class="insight-card"><p class="eyebrow">Travel outlook</p><h3>${escapeHTML(report.insights.travelRisk.label)}</h3><p>${escapeHTML(report.insights.travelRisk.disclaimer)}</p></article>
  </div>`;
}

export function statusBanner(report) {
  const preview = report.providerStatus !== "live";
  return `<div class="status-banner" data-weather-banner data-state="${preview ? "preview" : "live"}"><span class="status-dot" aria-hidden="true"></span><p><strong>${preview ? "Sample preview" : "Live weather"}</strong><span>${preview ? "The page is showing a deterministic Ottawa sample while live weather loads." : `Forecast updated ${formatDate(report.generatedAt, report.location.timezone, { hour: "numeric", minute: "2-digit" })}.`}</span></p><button class="button button--quiet" type="button" data-refresh-weather>Refresh</button></div>`;
}

export function assistantPanel({ fullPage = false } = {}) {
  const wrapperTag = fullPage ? "section" : "aside";
  const wrapperAttributes = fullPage ? 'class="assistant-workspace surface-card" data-assistant' : 'class="assistant-drawer" id="weather-assistant" data-assistant hidden aria-labelledby="assistant-title"';
  return `<${wrapperTag} ${wrapperAttributes}>
    <div class="assistant-header"><div><p class="eyebrow">Tool-grounded planning</p><h2 id="assistant-title">SkyPlan Assistant</h2><p>The assistant reads the same structured forecast shown in the dashboard. Optional AI may rewrite the explanation, but it cannot invent weather data.</p></div>${fullPage ? "" : '<button class="icon-button" type="button" data-close-assistant aria-label="Close planning assistant">×</button>'}</div>
    <div class="assistant-boundary"><strong>Planning boundary</strong><span>Forecast guidance cannot guarantee safe travel, health outcomes, school or childcare decisions. Check official warnings and current local conditions.</span></div>
    <form class="assistant-form" data-assistant-form>
      <fieldset><legend>Use forecast data for</legend><div class="assistant-locations" data-assistant-locations><p class="muted">Load or save a location to select forecast context.</p></div></fieldset>
      <label for="assistant-question-${fullPage ? "page" : "drawer"}">What are you planning?</label>
      <textarea id="assistant-question-${fullPage ? "page" : "drawer"}" name="message" maxlength="500" rows="4" placeholder="Will I need an umbrella tomorrow morning?"></textarea>
      <div class="suggestion-chips" data-assistant-suggestions>
        <button type="button" data-prompt="Will I need an umbrella tomorrow morning?">Umbrella check</button>
        <button type="button" data-prompt="What should children wear tomorrow morning?">Clothing plan</button>
        <button type="button" data-prompt="Which selected location has the better outdoor forecast?">Compare locations</button>
        <button type="button" data-prompt="Find a lower-risk time to drive in the next 18 hours.">Travel outlook</button>
      </div>
      <div class="form-actions"><button class="button button--primary" type="submit">Check the forecast</button><span class="character-count"><span data-assistant-count>0</span>/500</span></div>
    </form>
    <div class="assistant-status" data-assistant-status aria-live="polite"></div>
    <div class="assistant-tool" data-assistant-tool hidden></div>
    <div class="assistant-output" data-assistant-output><div class="empty-state compact"><span class="empty-state__icon" aria-hidden="true">✦</span><h3>Ask a planning question</h3><p>Select one or more locations. The assistant will retrieve the forecast before explaining it.</p></div></div>
  </${wrapperTag}>`;
}
