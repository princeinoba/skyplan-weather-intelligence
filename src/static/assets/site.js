import { getUnits, setUnits } from "./modules/storage-client.mjs";
import { initializeAssistants } from "./modules/assistant-client.mjs";

const themeKey = "skyplan:theme:v1";
const validThemes = ["light", "dark", "system"];
const themeIcon = { light: "☼", dark: "☾", system: "◐" };

function readTheme() { try { const value = localStorage.getItem(themeKey); return validThemes.includes(value) ? value : "system"; } catch { return "system"; } }
function applyTheme(theme) { document.documentElement.dataset.theme = theme; const button = document.querySelector("[data-theme-button]"); if (button) { button.querySelector("span").textContent = themeIcon[theme]; button.setAttribute("aria-label", `Color theme: ${theme}. Activate to change.`); } }
function cycleTheme() { const current = readTheme(); const next = validThemes[(validThemes.indexOf(current) + 1) % validThemes.length]; try { localStorage.setItem(themeKey, next); } catch {} applyTheme(next); window.skyplanToast?.(`Theme set to ${next}.`); }

window.skyplanToast = (message, state = "success") => { const region = document.querySelector("[data-toast-region]"); if (!region) return; const item = document.createElement("div"); item.className = "toast"; item.dataset.state = state; item.textContent = message; region.append(item); setTimeout(() => item.remove(), 4200); };

function initializeUnits() {
  const units = getUnits();
  document.querySelectorAll("[data-units]").forEach(button => { button.setAttribute("aria-pressed", String(button.dataset.units === units)); button.addEventListener("click", () => { const next = setUnits(button.dataset.units); document.querySelectorAll("[data-units]").forEach(item => item.setAttribute("aria-pressed", String(item.dataset.units === next))); window.dispatchEvent(new CustomEvent("skyplan:units", { detail: next })); }); });
}

function initializeMenu() {
  const button = document.querySelector("[data-menu-button]"); const menu = document.querySelector("#mobile-menu"); if (!button || !menu) return;
  const close = () => { menu.hidden = true; button.setAttribute("aria-expanded", "false"); button.setAttribute("aria-label", "Open navigation"); };
  button.addEventListener("click", () => { const opening = menu.hidden; menu.hidden = !opening; button.setAttribute("aria-expanded", String(opening)); button.setAttribute("aria-label", opening ? "Close navigation" : "Open navigation"); if (opening) menu.querySelector("a")?.focus(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !menu.hidden) { close(); button.focus(); } });
}

const commands = [
  { label: "Open weather dashboard", keywords: "home current forecast", href: "/" },
  { label: "Ask SkyPlan", keywords: "assistant planner chat", href: "/planner/" },
  { label: "Manage saved locations", keywords: "saved compare cities", href: "/saved/" },
  { label: "Read data sources", keywords: "open meteo api weather", href: "/data-sources/" },
  { label: "Read product architecture", keywords: "about audit architecture", href: "/about/" },
  { label: "Read privacy boundaries", keywords: "privacy data local storage", href: "/privacy/" }
];

function initializeCommandPalette() {
  const dialog = document.querySelector("[data-command-dialog]"); const search = dialog?.querySelector("[data-command-search]"); const results = dialog?.querySelector("[data-command-results]"); if (!dialog || !search || !results) return;
  const render = () => { const query = search.value.toLowerCase().trim(); const matches = commands.filter(command => `${command.label} ${command.keywords}`.toLowerCase().includes(query)).slice(0, 8); results.innerHTML = matches.map((command, index) => `<a href="${command.href}"${index === 0 ? ' data-first-command' : ""}>${command.label}<span>↵</span></a>`).join("") || '<p class="empty-command">No matching page.</p>'; };
  const open = () => { if (!dialog.open) dialog.showModal(); search.value = ""; render(); setTimeout(() => search.focus(), 0); };
  const close = () => dialog.close();
  search.addEventListener("input", render); dialog.querySelector("[data-close-command]")?.addEventListener("click", close); dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
  document.addEventListener("keydown", event => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); open(); } if (dialog.open && event.key === "Enter" && document.activeElement === search) { const first = results.querySelector("a"); if (first) { event.preventDefault(); location.href = first.href; } } });
}

function initializeAssistantDrawer() {
  const drawer = document.querySelector("#weather-assistant"); const backdrop = document.querySelector("[data-assistant-backdrop]"); const triggers = document.querySelectorAll("[data-open-assistant]");
  triggers.forEach(trigger => trigger.addEventListener("click", () => { if (!drawer) { location.href = "/planner/"; return; } drawer.hidden = false; if (backdrop) backdrop.hidden = false; document.body.classList.add("assistant-open"); drawer.querySelector("textarea")?.focus(); }));
  const close = () => { if (!drawer) return; drawer.hidden = true; if (backdrop) backdrop.hidden = true; document.body.classList.remove("assistant-open"); triggers[0]?.focus(); };
  drawer?.querySelector("[data-close-assistant]")?.addEventListener("click", close); backdrop?.addEventListener("click", close); document.addEventListener("keydown", event => { if (event.key === "Escape" && drawer && !drawer.hidden) close(); });
}

applyTheme(readTheme());
document.querySelector("[data-theme-button]")?.addEventListener("click", cycleTheme);
initializeUnits();
initializeMenu();
initializeCommandPalette();
initializeAssistantDrawer();
initializeAssistants();
document.querySelectorAll("[data-reload-page]").forEach(button => button.addEventListener("click", () => location.reload()));

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
