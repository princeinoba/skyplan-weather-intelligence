import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { createDemoAirQualityRaw, createDemoForecastRaw, DEMO_LOCATION } from "../src/content/demo-weather.mjs";
import { normalizeWeatherReport } from "../src/lib/weather-core.mjs";
import { renderDocument } from "../src/templates/layout.mjs";
import { aboutPage, dashboardPage, dataSourcesPage, notFoundPage, offlinePage, plannerPage, privacyPage, savedPage } from "../src/templates/pages.mjs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const out = join(root, "dist");
const origin = (process.env.SITE_URL || "").replace(/\/$/, "") || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//, "").replace(/\/$/, "")}` : "");
const indexable = process.env.SKYPLAN_PUBLIC_INDEXING === "true" && Boolean(origin);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(join(root, "src/static/assets"), join(out, "assets"), { recursive: true });
await cp(join(root, "src/static/site.webmanifest"), join(out, "site.webmanifest"));
await mkdir(join(out, "assets/modules/lib"), { recursive: true });
for (const file of ["text-core.mjs", "location-core.mjs", "storage-core.mjs", "date-core.mjs"]) {
  await cp(join(root, "src/lib", file), join(out, "assets/modules/lib", file));
}

const demoReport = normalizeWeatherReport({ forecast: createDemoForecastRaw(), airQuality: createDemoAirQualityRaw(), location: DEMO_LOCATION, units: "metric", generatedAt: "2026-07-29T18:00:00.000Z", providerStatus: "sample-preview" });
const routes = [
  { path: "/", title: "SkyPlan Weather Intelligence", description: "Current weather, hourly and ten-day forecasts, AQI, UV and a tool-grounded planning assistant.", main: dashboardPage(demoReport), scripts: ["/assets/dashboard.js"], bodyClass: "dashboard-page" },
  { path: "/planner/", title: "Weather Planning Assistant", description: "Ask plain-language planning questions grounded in structured weather-tool data.", main: plannerPage(), bodyClass: "planner-page", private: true },
  { path: "/saved/", title: "Saved Locations", description: "Manage and compare up to eight browser-local weather locations.", main: savedPage(), scripts: ["/assets/saved.js"], bodyClass: "saved-page", private: true },
  { path: "/data-sources/", title: "Weather Data Sources", description: "Learn how SkyPlan uses Open-Meteo, server-side normalization, caching and bounded failure handling.", main: dataSourcesPage(), bodyClass: "sources-page" },
  { path: "/about/", title: "Product and Architecture", description: "See the evidence-based modernization from a bootcamp weather dashboard to SkyPlan Weather Intelligence.", main: aboutPage(), bodyClass: "about-page" },
  { path: "/privacy/", title: "Privacy", description: "Understand browser-local location preferences, explicit geolocation and optional AI processing.", main: privacyPage(), bodyClass: "privacy-page" },
  { path: "/offline/", title: "Offline Mode", description: "Understand which SkyPlan features remain available without a network connection.", main: offlinePage(), bodyClass: "offline-page", private: true },
  { path: "/404/", title: "Page Not Found", description: "The requested SkyPlan Weather Intelligence route could not be found.", main: notFoundPage(), bodyClass: "not-found-page", private: true, status: 404 }
];

const fileFor = path => path === "/" ? join(out, "index.html") : join(out, path.replace(/^\//, ""), "index.html");
for (const route of routes) {
  const robots = route.private ? "noindex,nofollow" : indexable ? "index,follow" : "noindex,follow";
  const html = renderDocument({ ...route, robots, canonical: origin });
  const file = fileFor(route.path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
  if (route.path === "/404/") await writeFile(join(out, "404.html"), html);
}

await writeFile(join(out, "robots.txt"), indexable ? `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n` : "User-agent: *\nDisallow: /\n");
const publicRoutes = routes.filter(route => !route.private && route.path !== "/404/");
await writeFile(join(out, "sitemap.xml"), indexable ? `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${publicRoutes.map(route => `<url><loc>${origin}${route.path}</loc></url>`).join("")}</urlset>` : '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
await mkdir(join(out, ".well-known"), { recursive: true });
await writeFile(join(out, ".well-known/security.txt"), "Contact: https://github.com/princeinoba/skyplan-weather-intelligence/security/advisories/new\nPreferred-Languages: en\nExpires: 2027-07-29T00:00:00Z\n");

const normalizedCSS = (await readFile(join(root, "src/static/assets/site.css"), "utf8")).replace(/\r\n?/g, "\n");
const version = createHash("sha256").update(routes.map(route => route.path).join("|") + normalizedCSS).digest("hex").slice(0, 12);
const precache = ["/", "/planner/", "/saved/", "/data-sources/", "/about/", "/privacy/", "/offline/", "/404/", "/assets/site.css", "/assets/site.js", "/assets/dashboard.js", "/assets/saved.js", "/assets/icons/logo-mark.svg", "/assets/icons/favicon.svg", "/assets/icons/icon-192.png", "/assets/icons/icon-512.png", "/site.webmanifest"];
const serviceWorker = await readFile(join(root, "src/static/sw.js"), "utf8");
await writeFile(join(out, "sw.js"), serviceWorker.replace("__CACHE_VERSION__", version).replace("__PRECACHE__", JSON.stringify(precache)));

const textExtensions = new Set([".css", ".html", ".js", ".mjs", ".svg", ".txt", ".webmanifest", ".xml"]);
async function normalizeGeneratedText(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const full = join(path, entry.name);
    if (entry.isDirectory()) await normalizeGeneratedText(full);
    else if (textExtensions.has(extname(entry.name))) {
      const text = await readFile(full, "utf8");
      const normalized = text.replace(/\r\n?/g, "\n");
      if (normalized !== text) await writeFile(full, normalized);
    }
  }
}
await normalizeGeneratedText(out);
console.log(`Built ${routes.length} canonical documents into dist.`);
