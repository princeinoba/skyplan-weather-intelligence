const LOCAL_TIMESTAMP = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/;

export function parseWeatherTimestamp(value, { noonForDateOnly = false } = {}) {
  const text = String(value ?? "");
  const match = LOCAL_TIMESTAMP.exec(text);
  if (match) {
    const [, year, month, day, hour, minute, second] = match;
    const dateOnlyHour = noonForDateOnly && hour === undefined ? 12 : 0;
    return {
      date: new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), hour === undefined ? dateOnlyHour : Number(hour), Number(minute ?? 0), Number(second ?? 0))),
      isProviderLocal: true
    };
  }
  return { date: new Date(text), isProviderLocal: false };
}

export function formatWeatherTimestamp(value, timezone = "UTC", options = {}, { noonForDateOnly = false } = {}) {
  const { date, isProviderLocal } = parseWeatherTimestamp(value, { noonForDateOnly });
  if (!Number.isFinite(date.getTime())) return String(value ?? "");
  return new Intl.DateTimeFormat("en-CA", { timeZone: isProviderLocal ? "UTC" : (timezone || "UTC"), ...options }).format(date);
}
