const definitions = [
  { codes: [0], key: "clear", label: "Clear sky", iconDay: "clear-day", iconNight: "clear-night", severity: 0 },
  { codes: [1], key: "mainly-clear", label: "Mainly clear", iconDay: "clear-day", iconNight: "clear-night", severity: 0 },
  { codes: [2], key: "partly-cloudy", label: "Partly cloudy", iconDay: "partly-cloudy-day", iconNight: "partly-cloudy-night", severity: 0 },
  { codes: [3], key: "overcast", label: "Overcast", iconDay: "overcast", iconNight: "overcast", severity: 0 },
  { codes: [45, 48], key: "fog", label: "Fog", iconDay: "fog", iconNight: "fog", severity: 2 },
  { codes: [51, 53, 55], key: "drizzle", label: "Drizzle", iconDay: "drizzle", iconNight: "drizzle", severity: 1 },
  { codes: [56, 57], key: "freezing-drizzle", label: "Freezing drizzle", iconDay: "freezing-rain", iconNight: "freezing-rain", severity: 4 },
  { codes: [61, 63, 65], key: "rain", label: "Rain", iconDay: "rain", iconNight: "rain", severity: 2 },
  { codes: [66, 67], key: "freezing-rain", label: "Freezing rain", iconDay: "freezing-rain", iconNight: "freezing-rain", severity: 5 },
  { codes: [71, 73, 75, 77], key: "snow", label: "Snow", iconDay: "snow", iconNight: "snow", severity: 3 },
  { codes: [80, 81, 82], key: "rain-showers", label: "Rain showers", iconDay: "showers", iconNight: "showers", severity: 2 },
  { codes: [85, 86], key: "snow-showers", label: "Snow showers", iconDay: "snow", iconNight: "snow", severity: 3 },
  { codes: [95], key: "thunderstorm", label: "Thunderstorm", iconDay: "thunderstorm", iconNight: "thunderstorm", severity: 4 },
  { codes: [96, 99], key: "hail-thunderstorm", label: "Thunderstorm with hail", iconDay: "thunderstorm", iconNight: "thunderstorm", severity: 5 }
];

const lookup = new Map(definitions.flatMap(definition => definition.codes.map(code => [code, definition])));

export function describeWeatherCode(value, isDay = true) {
  const code = Number(value);
  const definition = lookup.get(code) ?? { key: "unknown", label: "Conditions unavailable", iconDay: "unknown", iconNight: "unknown", severity: 1 };
  return {
    code: Number.isFinite(code) ? code : null,
    key: definition.key,
    label: definition.label,
    icon: isDay ? definition.iconDay : definition.iconNight,
    severity: definition.severity
  };
}

export const isFrozenPrecipitationCode = code => [56, 57, 66, 67].includes(Number(code));
export const isSnowCode = code => [71, 73, 75, 77, 85, 86].includes(Number(code));
export const isThunderstormCode = code => [95, 96, 99].includes(Number(code));
export const isWetCode = code => [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 85, 86, 95, 96, 99].includes(Number(code));

export function windDirectionLabel(degrees) {
  const value = Number(degrees);
  if (!Number.isFinite(value)) return "—";
  const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return directions[Math.round(((value % 360) + 360) % 360 / 45) % 8];
}

export function uvCategory(value) {
  const uv = Number(value);
  if (!Number.isFinite(uv)) return { label: "Unavailable", level: "unknown", guidance: "Check a current local UV source before planning prolonged sun exposure." };
  if (uv < 3) return { label: "Low", level: "low", guidance: "Routine protection is usually sufficient for most people." };
  if (uv < 6) return { label: "Moderate", level: "moderate", guidance: "Consider shade, protective clothing and sunscreen during extended exposure." };
  if (uv < 8) return { label: "High", level: "high", guidance: "Reduce midday exposure and use protective clothing, shade and sunscreen." };
  if (uv < 11) return { label: "Very high", level: "very-high", guidance: "Extra protection is important; minimize unprotected midday exposure." };
  return { label: "Extreme", level: "extreme", guidance: "Avoid unprotected exposure and seek shade during peak UV hours." };
}

export function aqiCategory(value) {
  const aqi = Number(value);
  if (!Number.isFinite(aqi)) return { label: "Unavailable", level: "unknown", guidance: "Air-quality data could not be loaded." };
  if (aqi <= 50) return { label: "Good", level: "good", guidance: "Air quality is generally considered satisfactory." };
  if (aqi <= 100) return { label: "Moderate", level: "moderate", guidance: "Unusually sensitive people may consider reducing prolonged outdoor exertion." };
  if (aqi <= 150) return { label: "Unhealthy for sensitive groups", level: "sensitive", guidance: "Sensitive groups may need to reduce prolonged or heavy outdoor activity." };
  if (aqi <= 200) return { label: "Unhealthy", level: "unhealthy", guidance: "Consider reducing prolonged outdoor exertion, especially for sensitive groups." };
  if (aqi <= 300) return { label: "Very unhealthy", level: "very-unhealthy", guidance: "Avoid prolonged outdoor exertion and follow local public-health guidance." };
  return { label: "Hazardous", level: "hazardous", guidance: "Follow local emergency and public-health guidance." };
}
