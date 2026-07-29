import { DEFAULT_LOCATION } from "./locations.mjs";

const pad = value => String(value).padStart(2, "0");
const baseDay = Date.UTC(2026, 6, 29);
const isoDay = dayOffset => new Date(baseDay + dayOffset * 86_400_000).toISOString().slice(0, 10);
const isoHour = (dayOffset, hour) => `${isoDay(dayOffset)}T${pad(hour)}:00`;

const temperaturePattern = [17, 17, 16, 16, 16, 17, 18, 19, 20, 21, 22, 23, 24, 24, 24, 25, 25, 24, 23, 22, 21, 20, 19, 18];
const weatherPattern = [1, 1, 2, 2, 2, 3, 61, 61, 80, 3, 2, 1, 1, 1, 2, 2, 3, 3, 2, 1, 1, 2, 2, 3];
const precipPattern = [5, 5, 10, 12, 18, 25, 62, 72, 58, 28, 15, 8, 5, 4, 8, 12, 18, 22, 14, 8, 6, 10, 12, 16];

export const DEMO_LOCATION = Object.freeze({ ...DEFAULT_LOCATION, elevation: 70 });

export function createDemoForecastRaw() {
  const hours = Array.from({ length: 60 }, (_, index) => {
    const dayOffset = Math.floor(index / 24);
    const hour = index % 24;
    return { dayOffset, hour };
  });

  const dailyCodes = [2, 61, 3, 1, 80, 2, 95, 2, 1, 3];
  const dailyHighs = [25, 22, 24, 27, 23, 24, 21, 23, 26, 24];
  const dailyLows = [17, 16, 15, 16, 15, 14, 13, 14, 15, 15];
  const dailyPrecip = [28, 75, 22, 8, 62, 18, 78, 30, 10, 25];

  return {
    latitude: DEMO_LOCATION.latitude,
    longitude: DEMO_LOCATION.longitude,
    elevation: DEMO_LOCATION.elevation,
    generationtime_ms: 0.42,
    utc_offset_seconds: -14400,
    timezone: DEMO_LOCATION.timezone,
    timezone_abbreviation: "EDT",
    current_units: {
      time: "iso8601",
      interval: "seconds",
      temperature_2m: "°C",
      relative_humidity_2m: "%",
      apparent_temperature: "°C",
      is_day: "",
      precipitation: "mm",
      weather_code: "wmo code",
      cloud_cover: "%",
      surface_pressure: "hPa",
      wind_speed_10m: "km/h",
      wind_direction_10m: "°",
      wind_gusts_10m: "km/h"
    },
    current: {
      time: "2026-07-29T14:00",
      interval: 900,
      temperature_2m: 24,
      relative_humidity_2m: 61,
      apparent_temperature: 25,
      is_day: 1,
      precipitation: 0,
      weather_code: 2,
      cloud_cover: 46,
      surface_pressure: 1008,
      wind_speed_10m: 16,
      wind_direction_10m: 238,
      wind_gusts_10m: 29
    },
    hourly_units: {
      time: "iso8601",
      temperature_2m: "°C",
      apparent_temperature: "°C",
      relative_humidity_2m: "%",
      precipitation_probability: "%",
      precipitation: "mm",
      weather_code: "wmo code",
      cloud_cover: "%",
      visibility: "m",
      wind_speed_10m: "km/h",
      wind_gusts_10m: "km/h",
      is_day: ""
    },
    hourly: {
      time: hours.map(({ dayOffset, hour }) => isoHour(dayOffset, hour)),
      temperature_2m: hours.map(({ dayOffset, hour }) => temperaturePattern[hour] - dayOffset),
      apparent_temperature: hours.map(({ dayOffset, hour }) => temperaturePattern[hour] - dayOffset + (hour > 10 && hour < 18 ? 1 : 0)),
      relative_humidity_2m: hours.map(({ hour }) => 78 - Math.round((temperaturePattern[hour] - 18) * 3)),
      precipitation_probability: hours.map(({ dayOffset, hour }) => Math.min(96, precipPattern[hour] + dayOffset * 8)),
      precipitation: hours.map(({ dayOffset, hour }) => (weatherPattern[hour] >= 51 && weatherPattern[hour] <= 82 ? Number((0.3 + dayOffset * 0.2).toFixed(1)) : 0)),
      weather_code: hours.map(({ dayOffset, hour }) => dayOffset === 1 && hour > 5 && hour < 10 ? 61 : weatherPattern[hour]),
      cloud_cover: hours.map(({ hour }) => weatherPattern[hour] === 1 ? 22 : weatherPattern[hour] === 2 ? 48 : 78),
      visibility: hours.map(({ hour }) => weatherPattern[hour] >= 51 ? 8500 : 24000),
      wind_speed_10m: hours.map(({ dayOffset, hour }) => 10 + ((hour * 3 + dayOffset) % 12)),
      wind_gusts_10m: hours.map(({ dayOffset, hour }) => 18 + ((hour * 5 + dayOffset) % 18)),
      is_day: hours.map(({ hour }) => hour >= 6 && hour <= 20 ? 1 : 0)
    },
    daily_units: {
      time: "iso8601",
      weather_code: "wmo code",
      temperature_2m_max: "°C",
      temperature_2m_min: "°C",
      apparent_temperature_max: "°C",
      apparent_temperature_min: "°C",
      sunrise: "iso8601",
      sunset: "iso8601",
      daylight_duration: "s",
      sunshine_duration: "s",
      uv_index_max: "",
      precipitation_sum: "mm",
      rain_sum: "mm",
      snowfall_sum: "cm",
      precipitation_hours: "h",
      precipitation_probability_max: "%",
      wind_speed_10m_max: "km/h",
      wind_gusts_10m_max: "km/h",
      wind_direction_10m_dominant: "°"
    },
    daily: {
      time: Array.from({ length: 10 }, (_, index) => isoDay(index)),
      weather_code: dailyCodes,
      temperature_2m_max: dailyHighs,
      temperature_2m_min: dailyLows,
      apparent_temperature_max: dailyHighs.map((value, index) => value + (index % 3 === 0 ? 1 : 0)),
      apparent_temperature_min: dailyLows.map(value => value - 1),
      sunrise: Array.from({ length: 10 }, (_, index) => `${isoDay(index)}T05:41`),
      sunset: Array.from({ length: 10 }, (_, index) => `${isoDay(index)}T20:35`),
      daylight_duration: Array(10).fill(53640),
      sunshine_duration: [28400, 14600, 22100, 34400, 17400, 26200, 11200, 23800, 32600, 24800],
      uv_index_max: [6.4, 3.8, 5.2, 7.1, 4.4, 5.7, 3.1, 5.4, 6.8, 5.1],
      precipitation_sum: [0.4, 8.7, 1.2, 0, 5.8, 0.7, 12.4, 1.8, 0, 1.1],
      rain_sum: [0.4, 8.7, 1.2, 0, 5.8, 0.7, 12.4, 1.8, 0, 1.1],
      snowfall_sum: Array(10).fill(0),
      precipitation_hours: [1, 8, 2, 0, 6, 1, 9, 2, 0, 2],
      precipitation_probability_max: dailyPrecip,
      wind_speed_10m_max: [20, 24, 19, 16, 22, 18, 29, 21, 17, 19],
      wind_gusts_10m_max: [33, 39, 31, 27, 36, 30, 48, 34, 28, 32],
      wind_direction_10m_dominant: [240, 218, 270, 165, 210, 255, 225, 248, 180, 260]
    }
  };
}

export function createDemoAirQualityRaw() {
  return {
    latitude: DEMO_LOCATION.latitude,
    longitude: DEMO_LOCATION.longitude,
    generationtime_ms: 0.2,
    utc_offset_seconds: -14400,
    timezone: DEMO_LOCATION.timezone,
    timezone_abbreviation: "EDT",
    current_units: {
      time: "iso8601",
      us_aqi: "USAQI",
      european_aqi: "EAQI",
      pm10: "μg/m³",
      pm2_5: "μg/m³",
      ozone: "μg/m³",
      nitrogen_dioxide: "μg/m³",
      uv_index: ""
    },
    current: {
      time: "2026-07-29T14:00",
      us_aqi: 42,
      european_aqi: 22,
      pm10: 14.2,
      pm2_5: 7.8,
      ozone: 68,
      nitrogen_dioxide: 15.4,
      uv_index: 5.8
    }
  };
}
