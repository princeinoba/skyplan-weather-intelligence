import { isFrozenPrecipitationCode, isSnowCode, isThunderstormCode, isWetCode } from "./weather-codes.mjs";
import { comfortableTemperatureScore, weatherReportIsUsable } from "./weather-core.mjs";
import { normalizeLocation } from "./location-core.mjs";
import { normalizeText, uniqueStrings } from "./text-core.mjs";
import { formatWeatherTimestamp } from "./date-core.mjs";

const allowedUnits = new Set(["metric", "imperial"]);

export function normalizeAssistantRequest(value) {
  if (!value || typeof value !== "object") return { ok: false, error: "A JSON request body is required." };
  const message = normalizeText(value.message, { max: 500, min: 2 });
  const units = allowedUnits.has(value.units) ? value.units : "metric";
  const sourceLocations = Array.isArray(value.locations) ? value.locations : [];
  const locations = [];
  const seen = new Set();
  for (const entry of sourceLocations) {
    const location = normalizeLocation(entry);
    if (!location || seen.has(location.id)) continue;
    seen.add(location.id);
    locations.push(location);
    if (locations.length >= 3) break;
  }
  if (!message) return { ok: false, error: "Enter a weather-planning question between 2 and 500 characters." };
  if (!locations.length) return { ok: false, error: "Select at least one location for the assistant to check." };
  return { ok: true, value: { message, units, locations } };
}

export function detectPlanningIntent(message, reportCount = 1) {
  const text = normalizeText(message, { max: 500 }).toLowerCase();
  if (reportCount > 1 || /\b(compare|which city|best city|better weather|between)\b/.test(text)) return "compare";
  if (/\b(drive|driving|road|commute|freezing rain|ice|icy|snow)\b/.test(text)) return "travel";
  if (/\b(umbrella|rain|wet|precipitation)\b/.test(text)) return "umbrella";
  if (/\b(wear|clothes|clothing|dress|daycare|children|child|kids|jacket|coat)\b/.test(text)) return "clothing";
  if (/\b(outdoor|walk|run|hike|picnic|park|trip|camp|event|safest time|best time)\b/.test(text)) return "outdoor";
  if (/\b(weekend|five days|5 days|summary|summarize|week ahead|forecast)\b/.test(text)) return "summary";
  return "general";
}

const formatTime = (value, timezone) => formatWeatherTimestamp(value, timezone, { weekday: "short", hour: "numeric" });
const formatDay = (value, timezone) => formatWeatherTimestamp(value, timezone, { weekday: "long", month: "short", day: "numeric" }, { noonForDateOnly: true });

const locationName = report => report.location.name;
const temp = (value, report) => `${value}${report.units.temperature}`;
const wind = (value, report) => `${value} ${report.units.windSpeed}`;

function umbrellaPlan(report) {
  const next12 = report.hourly.slice(0, 12);
  const wetHours = next12.filter(hour => isWetCode(hour.weatherCode) || (hour.precipitationProbability ?? 0) >= 40);
  const peak = Math.max(0, ...next12.map(hour => hour.precipitationProbability ?? 0));
  const first = wetHours[0];
  const recommendation = peak >= 60 ? "Bring an umbrella or waterproof layer." : peak >= 35 ? "A compact umbrella would be sensible." : "An umbrella is unlikely to be essential, but the forecast can still change.";
  return {
    headline: `${locationName(report)} umbrella check`,
    answer: first ? `${recommendation} The first notable wet period in the structured forecast begins around ${formatTime(first.time, report.location.timezone)}, with precipitation probability peaking near ${peak}%.` : `${recommendation} Precipitation probability stays below ${Math.max(peak, 0)}% during the next 12 hours.`,
    recommendations: [recommendation, first ? `Plan sheltered transitions around ${formatTime(first.time, report.location.timezone)}.` : "Recheck shortly before departure."],
    cautions: ["Precipitation probability is not a guarantee that rain will or will not occur at a specific address."]
  };
}

function clothingPlan(report) {
  const morning = report.hourly.slice(0, 10);
  const apparent = morning.map(hour => hour.apparentTemperature).filter(Number.isFinite);
  const low = apparent.length ? Math.min(...apparent) : report.current.apparentTemperature;
  const high = apparent.length ? Math.max(...apparent) : report.current.apparentTemperature;
  const wet = morning.some(hour => (hour.precipitationProbability ?? 0) >= 40 || isWetCode(hour.weatherCode));
  const windy = morning.some(hour => (hour.windGusts ?? 0) >= (report.units.system === "imperial" ? 25 : 40));
  const layers = report.units.system === "imperial" ? (low <= 41 ? "warm layers and a weather-resistant outer layer" : low <= 59 ? "a light layer" : "light, breathable clothing") : (low <= 5 ? "warm layers and a weather-resistant outer layer" : low <= 15 ? "a light layer" : "light, breathable clothing");
  return {
    headline: `${locationName(report)} clothing plan`,
    answer: `The morning feels-like range is about ${temp(low, report)} to ${temp(high, report)}. Choose ${layers}.${wet ? " Add waterproof footwear or a rain layer." : ""}${windy ? " Wind gusts also support using a secure outer layer." : ""}`,
    recommendations: [layers, wet ? "Pack rain protection." : "No strong rain signal appears in the morning window.", "For children, use removable layers so comfort can be adjusted indoors and outdoors."],
    cautions: ["This is general planning guidance, not medical or childcare advice."]
  };
}

function travelPlan(report) {
  const risk = report.insights.travelRisk;
  const next18 = report.hourly.slice(0, 18);
  const hazardous = next18.filter(hour => isFrozenPrecipitationCode(hour.weatherCode) || isSnowCode(hour.weatherCode) || isThunderstormCode(hour.weatherCode) || (hour.windGusts ?? 0) >= (report.units.system === "imperial" ? 35 : 55) || (Number.isFinite(hour.visibility) && hour.visibility < (report.units.system === "imperial" ? 1.25 : 2)));
  const lowerRisk = next18.filter(hour => hour.isDay && hour.condition.severity <= 1 && (hour.precipitationProbability ?? 0) < 40 && (hour.windGusts ?? 0) < (report.units.system === "imperial" ? 30 : 48));
  const window = lowerRisk.slice(0, 3);
  return {
    headline: `${locationName(report)} travel outlook`,
    answer: `${risk.label}.${risk.factors.length ? ` Forecast factors include ${risk.factors.join(", ")}.` : " No major weather hazard is evident in the next 18 hours."}${window.length ? ` A comparatively lower-risk forecast window begins around ${formatTime(window[0].time, report.location.timezone)}.` : " No clearly lower-risk window appears in the available period."}`,
    recommendations: [window.length ? `Consider the window beginning ${formatTime(window[0].time, report.location.timezone)}, then recheck before departure.` : "Delay non-essential travel if conditions or official alerts worsen.", "Check official alerts, road conditions and local transportation guidance."],
    cautions: [risk.disclaimer, hazardous.length ? `The first higher-risk forecast signal appears around ${formatTime(hazardous[0].time, report.location.timezone)}.` : "Conditions can change between forecast updates."]
  };
}

function outdoorPlan(report) {
  const window = report.insights.outdoorWindow;
  if (!window) return { headline: `${locationName(report)} outdoor plan`, answer: "The available forecast does not contain enough hourly data to identify an outdoor window.", recommendations: ["Refresh the forecast and try again."], cautions: ["Always respond to official warnings and current conditions."] };
  const averagePrecip = Math.round(window.hours.reduce((sum, hour) => sum + (hour.precipitationProbability ?? 0), 0) / window.hours.length);
  const averageTemp = Math.round(window.hours.reduce((sum, hour) => sum + (hour.apparentTemperature ?? hour.temperature ?? 0), 0) / window.hours.length);
  return {
    headline: `${locationName(report)} outdoor window`,
    answer: `The strongest three-hour forecast window begins around ${formatTime(window.start, report.location.timezone)}. It averages about ${temp(averageTemp, report)} with precipitation probability near ${averagePrecip}%.`,
    recommendations: [`Plan flexible outdoor activity around ${formatTime(window.start, report.location.timezone)}.`, "Carry a backup indoor option when the event is important."],
    cautions: ["This is a relative forecast comparison, not a guarantee of safe or dry conditions."]
  };
}

function summaryPlan(report) {
  const days = report.daily.slice(0, 5);
  const wettest = [...days].sort((a, b) => (b.precipitationProbabilityMax ?? 0) - (a.precipitationProbabilityMax ?? 0))[0];
  const warmest = [...days].sort((a, b) => (b.temperatureMax ?? -Infinity) - (a.temperatureMax ?? -Infinity))[0];
  const lines = days.map(day => `${formatDay(day.date, report.location.timezone)}: ${day.condition.label}, ${temp(day.temperatureMin, report)} to ${temp(day.temperatureMax, report)}, precipitation up to ${day.precipitationProbabilityMax ?? 0}%.`);
  return {
    headline: `${locationName(report)} five-day summary`,
    answer: report.insights.summary,
    recommendations: lines,
    cautions: [wettest ? `${formatDay(wettest.date, report.location.timezone)} has the highest precipitation signal.` : "", warmest ? `${formatDay(warmest.date, report.location.timezone)} is currently the warmest forecast day.` : ""].filter(Boolean)
  };
}

function comparePlan(reports) {
  const scored = reports.map(report => {
    const day = report.daily[0];
    const comfort = comfortableTemperatureScore(day?.temperatureMax ?? report.current.temperature, report.units.system);
    const rainPenalty = day?.precipitationProbabilityMax ?? report.insights.maxPrecipitationProbability;
    const windPenalty = Math.max(0, (day?.windGustsMax ?? report.current.windGusts ?? 0) - (report.units.system === "imperial" ? 20 : 32));
    const severityPenalty = (day?.condition.severity ?? report.current.condition.severity) * 15;
    return { report, score: comfort - rainPenalty * 0.6 - windPenalty - severityPenalty };
  }).sort((a, b) => b.score - a.score);
  const best = scored[0].report;
  return {
    headline: `${locationName(best)} has the strongest relative forecast`,
    answer: `${locationName(best)} ranks highest among the selected locations for the current planning window. Its forecast shows ${best.daily[0]?.condition.label.toLowerCase() ?? best.current.condition.label.toLowerCase()}, a high near ${temp(best.daily[0]?.temperatureMax ?? best.current.temperature, best)}, and precipitation probability up to ${best.daily[0]?.precipitationProbabilityMax ?? best.insights.maxPrecipitationProbability}%.`,
    recommendations: scored.map(({ report }, index) => `${index + 1}. ${locationName(report)} — ${report.daily[0]?.condition.label ?? report.current.condition.label}, high ${temp(report.daily[0]?.temperatureMax ?? report.current.temperature, report)}, precipitation ${report.daily[0]?.precipitationProbabilityMax ?? report.insights.maxPrecipitationProbability}%.`),
    cautions: ["The ranking is a relative forecast comparison, not a guarantee that one location is safe or ideal for every activity."]
  };
}

export function createDeterministicPlan({ message, reports }) {
  const usableReports = Array.isArray(reports) ? reports.filter(weatherReportIsUsable).slice(0, 3) : [];
  if (!usableReports.length) throw new Error("No usable weather reports were supplied.");
  const intent = detectPlanningIntent(message, usableReports.length);
  const base = intent === "compare" && usableReports.length > 1 ? comparePlan(usableReports)
    : intent === "umbrella" ? umbrellaPlan(usableReports[0])
      : intent === "travel" ? travelPlan(usableReports[0])
        : intent === "clothing" ? clothingPlan(usableReports[0])
          : intent === "outdoor" ? outdoorPlan(usableReports[0])
            : intent === "summary" ? summaryPlan(usableReports[0])
              : { headline: `${locationName(usableReports[0])} planning summary`, answer: usableReports[0].insights.summary, recommendations: ["Use the hourly view for timing and the daily view for broader planning.", "Recheck the forecast close to your activity."], cautions: ["Forecasts are estimates and do not replace official warnings or local observations."] };
  return {
    version: 1,
    intent,
    mode: "deterministic",
    headline: normalizeText(base.headline, { max: 120 }),
    answer: normalizeText(base.answer, { max: 900 }),
    recommendations: uniqueStrings(base.recommendations, { maxItems: 6, itemMax: 260 }),
    cautions: uniqueStrings(base.cautions, { maxItems: 5, itemMax: 260 }),
    evidence: usableReports.map(report => ({
      location: report.location,
      generatedAt: report.generatedAt,
      current: {
        condition: report.current.condition.label,
        temperature: report.current.temperature,
        apparentTemperature: report.current.apparentTemperature,
        windSpeed: report.current.windSpeed,
        windGusts: report.current.windGusts,
        airQualityIndex: report.current.airQualityIndex,
        uvIndex: report.current.uvIndex
      },
      next24Hours: {
        maxPrecipitationProbability: report.insights.maxPrecipitationProbability,
        precipitation: report.insights.precipitationNext24Hours,
        snowLikely: report.insights.snowLikely,
        freezingPrecipitationLikely: report.insights.freezingPrecipitationLikely,
        travelRisk: report.insights.travelRisk.level
      }
    })),
    boundaries: [
      "This explanation is grounded in structured forecast data supplied by the weather tool.",
      "It cannot guarantee safe travel, health outcomes, school or childcare decisions, or exact conditions at a specific address.",
      "Check official warnings and current local conditions for safety-critical decisions."
    ]
  };
}

export function groundingPayload(plan) {
  return {
    intent: plan.intent,
    deterministicDraft: {
      headline: plan.headline,
      answer: plan.answer,
      recommendations: plan.recommendations,
      cautions: plan.cautions
    },
    evidence: plan.evidence,
    boundaries: plan.boundaries
  };
}

export function livePlanIsGrounded(candidate, deterministicPlan) {
  if (!candidate || typeof candidate !== "object") return false;
  const headline = normalizeText(candidate.headline, { max: 120, min: 2 });
  const answer = normalizeText(candidate.answer, { max: 900, min: 10 });
  const recommendations = uniqueStrings(candidate.recommendations, { maxItems: 6, itemMax: 260 });
  const cautions = uniqueStrings(candidate.cautions, { maxItems: 5, itemMax: 260 });
  if (!headline || !answer || !recommendations.length) return false;
  const allowedHazards = new Set(["rain", "precipitation", "snow", "freezing", "ice", "fog", "wind", "gust", "thunderstorm", "visibility", "heat", "cold"]);
  const supportedText = [
    JSON.stringify(deterministicPlan.evidence),
    deterministicPlan.headline,
    deterministicPlan.answer,
    ...(deterministicPlan.recommendations ?? []),
    ...(deterministicPlan.cautions ?? []),
    ...(deterministicPlan.boundaries ?? [])
  ].join(" ").toLowerCase();
  const candidateText = `${headline} ${answer} ${recommendations.join(" ")} ${cautions.join(" ")}`.toLowerCase();
  for (const hazard of allowedHazards) {
    if (candidateText.includes(hazard) && !supportedText.includes(hazard)) return false;
  }
  const prohibited = /\b(guaranteed|guarantees? safe|definitely safe|perfectly safe|no risk|medical advice|official warning issued)\b/i;
  if (prohibited.test(candidateText)) return false;
  return { ...deterministicPlan, mode: "live-assisted", headline, answer, recommendations, cautions };
}
