import { escapeHTML } from "../lib/text-core.mjs";

const navigation = [
  ["/", "Dashboard"],
  ["/planner/", "Planner"],
  ["/saved/", "Saved"],
  ["/data-sources/", "Data sources"],
  ["/about/", "About"]
];

function navLinks(path, className = "site-nav") {
  return `<nav class="${className}" aria-label="Primary navigation">${navigation.map(([href, label]) => `<a href="${href}"${path === href ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;
}

function logo() {
  return `<a class="brand" href="/" aria-label="SkyPlan Weather Intelligence home"><img src="/assets/icons/logo-mark.svg" width="44" height="44" alt=""><span><strong>SkyPlan</strong><small>Weather Intelligence</small></span></a>`;
}

export function renderDocument({ path = "/", title, description, main, scripts = [], robots = "noindex,follow", bodyClass = "", canonical = "" }) {
  const fullTitle = path === "/" ? `${title} | Forecast clearly. Plan confidently.` : `${title} | SkyPlan Weather Intelligence`;
  const socialImage = canonical ? `${canonical}/assets/images/social-card.png` : "/assets/images/social-card.png";
  const structured = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "SkyPlan Weather Intelligence",
    applicationCategory: "WeatherApplication",
    operatingSystem: "Any",
    description: "A weather dashboard and tool-grounded planning assistant portfolio application.",
    isAccessibleForFree: true
  };
  return `<!doctype html>
<html lang="en" data-theme="system">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>${escapeHTML(fullTitle)}</title>
  <meta name="description" content="${escapeHTML(description)}">
  <meta name="robots" content="${escapeHTML(robots)}">
  <meta name="theme-color" content="#09152d" media="(prefers-color-scheme: dark)">
  <meta name="theme-color" content="#f4f8ff" media="(prefers-color-scheme: light)">
  ${canonical ? `<link rel="canonical" href="${escapeHTML(canonical + path)}">` : ""}
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHTML(fullTitle)}">
  <meta property="og:description" content="${escapeHTML(description)}">
  <meta property="og:image" content="${escapeHTML(socialImage)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHTML(fullTitle)}">
  <meta name="twitter:description" content="${escapeHTML(description)}">
  <meta name="twitter:image" content="${escapeHTML(socialImage)}">
  <link rel="icon" href="/assets/icons/favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="stylesheet" href="/assets/site.css">
  <script type="application/ld+json">${JSON.stringify(structured).replace(/</g, "\\u003c")}</script>
</head>
<body class="${escapeHTML(bodyClass)}" data-page="${escapeHTML(path)}">
  <a class="skip-link" href="#main-content">Skip to content</a>
  <header class="site-header">
    <div class="site-header__inner">
      ${logo()}
      ${navLinks(path)}
      <div class="header-actions">
        <div class="segmented-control" role="group" aria-label="Temperature units"><button type="button" data-units="metric" aria-pressed="true">°C</button><button type="button" data-units="imperial" aria-pressed="false">°F</button></div>
        <button class="icon-button" type="button" data-theme-button aria-label="Change color theme" title="Change color theme"><span aria-hidden="true">◐</span></button>
        <button class="button button--primary assistant-trigger" type="button" data-open-assistant><span aria-hidden="true">✦</span> Ask SkyPlan</button>
        <button class="icon-button menu-button" type="button" data-menu-button aria-label="Open navigation" aria-expanded="false" aria-controls="mobile-menu"><span></span><span></span><span></span></button>
      </div>
    </div>
    <div class="mobile-menu" id="mobile-menu" hidden>${navLinks(path, "mobile-nav")}<a class="button button--primary" href="/planner/">Open weather planner</a></div>
  </header>
  ${main}
  <footer class="site-footer"><div class="site-footer__inner"><div>${logo()}<p>Forecast clearly. Plan confidently.</p></div><div class="footer-links"><div><strong>Product</strong><a href="/">Dashboard</a><a href="/planner/">Planner</a><a href="/saved/">Saved locations</a></div><div><strong>Trust</strong><a href="/data-sources/">Data sources</a><a href="/privacy/">Privacy</a><a href="/about/">Architecture</a></div></div></div><div class="site-footer__bottom"><p>Weather data by <a href="https://open-meteo.com/" rel="external noopener">Open-Meteo</a>. Location data uses GeoNames through Open-Meteo.</p><p>SkyPlan is a portfolio application, not an official warning or emergency service.</p></div></footer>
  <div class="toast-region" data-toast-region aria-live="polite" aria-atomic="true"></div>
  <dialog class="command-dialog" data-command-dialog aria-labelledby="command-title"><div class="command-dialog__header"><div><p class="eyebrow">Quick navigation</p><h2 id="command-title">Go somewhere</h2></div><button class="icon-button" type="button" data-close-command aria-label="Close quick navigation">×</button></div><label for="command-search">Search pages and actions</label><input id="command-search" data-command-search type="search" autocomplete="off" placeholder="Try “planner” or “saved”"><div class="command-results" data-command-results></div></dialog>
  <script type="module" src="/assets/site.js"></script>
  ${scripts.map(script => `<script type="module" src="${escapeHTML(script)}"></script>`).join("\n  ")}
</body>
</html>`;
}
