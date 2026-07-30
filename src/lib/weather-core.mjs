import { aqiCategory, describeWeatherCode, isFrozenPrecipitationCode, isSnowCode, isThunderstormCode, isWetCode, uvCategory, windDirectionLabel } from "./weather-codes.mjs";
import { normalizeLocation } from "./location-core.mjs";
import { clamp, round } from "./text-core.mjs";

export const WEATHER_UNIT_SYSTEMS = Object.freeze({
  metric: { temperature: "°C", windSpeed: "km/h", precipitation: "mm", visibility: "km" },
  imperial: { temperature: "°F", windSpeed: "mph", precipitation: "in", visibility: "mi" }
});

const arrayValue = (object, key, index) => Array.isArray(object?.[key]) ? object[key][index] : null;
const numeric = value => Number.isFinite(Number(value)) ? Number(value) : null;

function nearestHourlyStartIndex(hourly, currentTime) {
  const times = Array.isArray(hourly?.time) ? hourly.time : [];
  if (!times.length) return 0;
  const target = Date.parse(currentTime);
  if (!Number.isFinite(target)) return 0;
  const index = times.findIndex(time => Date.parse(time) >= target);
  return index >= 0 ? index : 0;
}

function normalizeHourly(forecast, startIndex, unitSystem, count = 36) {
  const hourly = forecast.hourly ?? {};
  const result = [];
  const end = Math.min((hourly.time?.length ?? 0), startIndex + count);
  for (let index = startIndex; index < end; index += 1) {
    const isDay = Number(arrayValue(hourly, "is_day", index)) === 1;
    const condition = describeWeatherCode(arrayValue(hourly, "weather_code", index), isDay);
    const visibilityRaw = numeric(arrayValue(hourly, "visibility", index));
    const visibility = visibilityRaw === null ? null : unitSystem === "imperial" ? round(visibilityRaw / 1609.344, 1) : round(visibilityRaw / 1000, 1);
    result.push({
      time: arrayValue(hourly, "time", index),
      temperature: round(arrayValue(hourly, "temperature_2m", index), 1),
      apparentTemperature: round(arrayValue(hourly, "apparent_temperature", index), 1),
      humidity: round(arrayValue(hourly, "relative_humidity_2m", index)),
      precipitationProbability: round(arrayValue(hourly, "precipitation_probability", index)),
      precipitation: round(arrayValue(hourly, "precipitation", index), 2),
      weatherCode: condition.code,
      condition,
      cloudCover: round(arrayValue(hourly, "cloud_cover", index)),
      visibility,
      windSpeed: round(arrayValue(hourly, "wind_speed_10m", index), 1),
      windGusts: round(arrayValue(hourly, "wind_gusts_10m", index), 1),
      isDay
    });
  }
  return result;
}

function normalizeDaily(forecast, count = 10) {
  const daily = forecast.daily ?? {};
  const length = Math.min(count, daily.time?.length ?? 0);
  return Array.from({ length }, (_, index) => {
    const condition = describeWeatherCode(arrayValue(daily, "weather_code", index), true);
    const uv = round(arrayValue(daily, "uv_index_max", index), 1);
    return {
      date: arrayValue(daily, "time", index),
      weatherCode: condition.code,
      condition,
      temperatureMax: round(arrayValue(daily, "temperature_2m_max", index), 1),
      temperatureMin: round(arrayValue(daily, "temperature_2m_min", index), 1),
      apparentTemperatureMax: round(arrayValue(daily, "apparent_temperature_max", index), 1),
      apparentTemperatureMin: round(arrayValue(daily, "apparent_temperature_min", index), 1),
      sunrise: arrayValue(daily, "sunrise", index),
      sunset: arrayValue(daily, "sunset", index),
      daylightDuration: round(arrayValue(daily, "daylight_duration", index)),
      sunshineDuration: round(arrayValue(daily, "sunshine_duration", index)),
      uvIndexMax: uv,
      uv: uvCategory(uv),
      precipitationSum: round(arrayValue(daily, "precipitation_sum", index), 2),
      rainSum: round(arrayValue(daily, "rain_sum", index), 2),
      snowfallSum: round(arrayValue(daily, "snowfall_sum", index), 2),
      precipitationHours: round(arrayValue(daily, "precipitation_hours", index), 1),
      precipitationProbabilityMax: round(arrayValue(daily, "precipitation_probability_max", index)),
      windSpeedMax: round(arrayValue(daily, "wind_speed_10m_max", index), 1),
      windGustsMax: round(arrayValue(daily, "wind_gusts_10m_max", index), 1),
      windDirectionDominant: round(arrayValue(daily, "wind_direction_10m_dominant", index)),
      windDirectionLabel: windDirectionLabel(arrayValue(daily, "wind_direction_10m_dominant", index))
    };
  });
}

function deriveOutdoorWindow(hourly, unitSystem) {
  if (!Array.isArray(hourly) || hourly.length < 3) return null;
  let best = null;
  for (let index = 0; index <= Math.min(hourly.length - 3, 33); index += 1) {
    const window = hourly.slice(index, index + 3);
    if (window.some(hour => !hour.time)) continue;
    const daylightPenalty = window.reduce((sum, hour) => sum + (hour.isDay ? 0 : 12), 0);
    const precipitationPenalty = window.reduce((sum, hour) => sum + (hour.precipitationProbability ?? 0) + (hour.precipitation ?? 0) * 25, 0);
    const comfortableWindGust = unitSystem === "imperial" ? 16 : 25;
    const windPenalty = window.reduce((sum, hour) => sum + Math.max(0, (hour.windGusts ?? 0) - comfortableWindGust), 0);
    const temperaturePenalty = window.reduce((sum, hour) => {
      const temperature = hour.apparentTemperature ?? hour.temperature;
      if (!Number.isFinite(temperature)) return sum + 5;
      const comfortCenter = unitSystem === "imperial" ? 68 : 20;
      return sum + Math.abs(temperature - comfortCenter) * 1.5;
    }, 0);
    const hazardPenalty = window.reduce((sum, hour) => sum + hour.condition.severity * 20, 0);
    const score = 100 - daylightPenalty - precipitationPenalty / 3 - windPenalty - temperaturePenalty - hazardPenalty;
    if (!best || score > best.score) best = { start: window[0].time, end: window[2].time, score: round(score, 1), hours: window };
  }
  return best;
}

function deriveTravelRisk(hourly, unitSystem) {
  const next18 = hourly.slice(0, 18);
  const frozen = next18.some(hour => isFrozenPrecipitationCode(hour.weatherCode));
  const snow = next18.some(hour => isSnowCode(hour.weatherCode) && (hour.precipitationProbability ?? 0) >= 30);
  const thunder = next18.some(hour => isThunderstormCode(hour.weatherCode));
  const lowVisibilityThreshold = unitSystem === "imperial" ? 1.25 : 2;
  const highWindGustThreshold = unitSystem === "imperial" ? 35 : 55;
  const highWindSpeedThreshold = unitSystem === "imperial" ? 25 : 40;
  const lowVisibility = next18.some(hour => Number.isFinite(hour.visibility) && hour.visibility < lowVisibilityThreshold);
  const highWind = next18.some(hour => (hour.windGusts ?? 0) >= highWindGustThreshold || (hour.windSpeed ?? 0) >= highWindSpeedThreshold);
  const wet = next18.some(hour => isWetCode(hour.weatherCode) && (hour.precipitationProbability ?? 0) >= 60);
  const factors = [
    frozen && "freezing precipitation",
    snow && "snow",
    thunder && "thunderstorms",
    lowVisibility && "low visibility",
    highWind && "strong wind",
    wet && "heavy or likely precipitation"
  ].filter(Boolean);
  const level = frozen || thunder || lowVisibility ? "high" : snow || highWind || wet ? "elevated" : "lower";
  return {
    level,
    factors,
    label: level === "high" ? "Higher forecast risk" : level === "elevated" ? "Elevated forecast risk" : "Lower forecast risk",
    disclaimer: "A forecast can identify lower-risk windows, but it cannot guarantee safe travel. Check official alerts and road conditions before departure."
  };
}

function deriveSummary(current, daily, hourly) {
  const today = daily[0];
  const maxPrecip = Math.max(0, ...hourly.slice(0, 24).map(hour => hour.precipitationProbability ?? 0));
  const parts = [
    `${current.condition.label} now at ${current.temperature}${current.temperatureUnit}, feeling like ${current.apparentTemperature}${current.temperatureUnit}.`,
    today ? `Today's range is ${today.temperatureMin}${current.temperatureUnit} to ${today.temperatureMax}${current.temperatureUnit}.` : "",
    maxPrecip >= 60 ? `Precipitation is likely within the next 24 hours, peaking near ${maxPrecip}%.` : maxPrecip >= 30 ? `There is a moderate precipitation chance within the next 24 hours, peaking near ${maxPrecip}%.` : `Precipitation risk stays relatively low during the next 24 hours.`
  ].filter(Boolean);
  return parts.join(" ");
}

export function normalizeWeatherReport({ forecast, airQuality = null, location, units = "metric", generatedAt = new Date().toISOString(), providerStatus = "live" }) {
  const normalizedLocation = normalizeLocation({ ...location, elevation: forecast?.elevation ?? location?.elevation });
  if (!normalizedLocation || !forecast?.current || !forecast?.hourly || !forecast?.daily) throw new Error("Weather data is incomplete.");
  const unitSystem = units === "imperial" ? "imperial" : "metric";
  const unitLabels = WEATHER_UNIT_SYSTEMS[unitSystem];
  const currentTime = forecast.current.time;
  const startIndex = nearestHourlyStartIndex(forecast.hourly, currentTime);
  const hourly = normalizeHourly(forecast, startIndex, unitSystem, 36);
  const daily = normalizeDaily(forecast, 10);
  const currentCondition = describeWeatherCode(forecast.current.weather_code, Number(forecast.current.is_day) === 1);
  const currentAqi = round(airQuality?.current?.us_aqi);
  const currentUv = round(airQuality?.current?.uv_index ?? daily[0]?.uvIndexMax, 1);
  const current = {
    time: currentTime,
    temperature: round(forecast.current.temperature_2m, 1),
    apparentTemperature: round(forecast.current.apparent_temperature, 1),
    temperatureUnit: unitLabels.temperature,
    humidity: round(forecast.current.relative_humidity_2m),
    precipitation: round(forecast.current.precipitation, 2),
    weatherCode: currentCondition.code,
    condition: currentCondition,
    isDay: Number(forecast.current.is_day) === 1,
    cloudCover: round(forecast.current.cloud_cover),
    pressure: round(forecast.current.surface_pressure),
    windSpeed: round(forecast.current.wind_speed_10m, 1),
    windDirection: round(forecast.current.wind_direction_10m),
    windDirectionLabel: windDirectionLabel(forecast.current.wind_direction_10m),
    windGusts: round(forecast.current.wind_gusts_10m, 1),
    uvIndex: currentUv,
    uv: uvCategory(currentUv),
    airQualityIndex: currentAqi,
    airQuality: aqiCategory(currentAqi),
    pm2_5: round(airQuality?.current?.pm2_5, 1),
    pm10: round(airQuality?.current?.pm10, 1),
    ozone: round(airQuality?.current?.ozone, 1),
    nitrogenDioxide: round(airQuality?.current?.nitrogen_dioxide, 1)
  };
  const next24 = hourly.slice(0, 24);
  const outdoorWindow = deriveOutdoorWindow(hourly, unitSystem);
  const travelRisk = deriveTravelRisk(hourly, unitSystem);
  const maxPrecipitationProbability = Math.max(0, ...next24.map(hour => hour.precipitationProbability ?? 0));
  const rainNext24Hours = round(next24.reduce((sum, hour) => sum + (hour.precipitation ?? 0), 0), 2);
  const snowLikely = next24.some(hour => isSnowCode(hour.weatherCode) && (hour.precipitationProbability ?? 0) >= 30);
  const freezingPrecipitationLikely = next24.some(hour => isFrozenPrecipitationCode(hour.weatherCode));
  return {
    version: 1,
    location: normalizedLocation,
    units: { system: unitSystem, ...unitLabels },
    generatedAt,
    providerStatus,
    source: {
      provider: "Open-Meteo",
      forecastModel: "best_match",
      attribution: "Weather data by Open-Meteo",
      attributionUrl: "https://open-meteo.com/"
    },
    current,
    hourly,
    daily,
    insights: {
      maxPrecipitationProbability,
      precipitationNext24Hours: rainNext24Hours,
      snowLikely,
      freezingPrecipitationLikely,
      outdoorWindow,
      travelRisk,
      summary: deriveSummary(current, daily, hourly)
    },
    warnings: airQuality ? [] : ["Air-quality data was unavailable; the weather forecast is still shown."],
    rawMetadata: {
      timezone: forecast.timezone ?? normalizedLocation.timezone,
      timezoneAbbreviation: forecast.timezone_abbreviation ?? "",
      elevation: round(forecast.elevation, 1),
      generationTimeMs: round((forecast.generationtime_ms ?? 0) + (airQuality?.generationtime_ms ?? 0), 2)
    }
  };
}

export function weatherReportIsUsable(report) {
  return Boolean(report && report.version === 1 && normalizeLocation(report.location) && report.current && Array.isArray(report.hourly) && report.hourly.length >= 6 && Array.isArray(report.daily) && report.daily.length >= 3);
}

export function comfortableTemperatureScore(value, unitSystem) {
  const temperature = Number(value);
  if (!Number.isFinite(temperature)) return 0;
  const center = unitSystem === "imperial" ? 68 : 20;
  const spread = unitSystem === "imperial" ? 30 : 17;
  return clamp(100 - Math.abs(temperature - center) / spread * 100, 0, 100);
}
