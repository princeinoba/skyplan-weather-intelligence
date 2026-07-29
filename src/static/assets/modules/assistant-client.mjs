import { escapeHTML } from "./lib/text-core.mjs";
import { getSavedLocations, getUnits } from "./storage-client.mjs";

function uniqueLocations() {
  const current = window.skyplanWeatherState?.location;
  const candidates = [current, ...getSavedLocations()].filter(Boolean);
  const seen = new Set();
  return candidates.filter(location => !seen.has(location.id) && seen.add(location.id)).slice(0, 8);
}

function renderLocations(root) {
  const container = root.querySelector("[data-assistant-locations]");
  if (!container) return;
  const locations = uniqueLocations();
  if (!locations.length) { container.innerHTML = '<p class="muted">Load or save a location to select forecast context.</p>'; return; }
  container.innerHTML = locations.map((location, index) => `<label class="location-check"><input type="checkbox" name="location" value="${escapeHTML(location.id)}" ${index === 0 ? "checked" : ""}><span><strong>${escapeHTML(location.name)}</strong><small>${escapeHTML([location.admin1, location.country].filter(Boolean).join(", "))}</small></span></label>`).join("");
}

function renderTool(root, event) {
  const tool = root.querySelector("[data-assistant-tool]");
  if (!tool) return;
  tool.hidden = false;
  tool.innerHTML = `<div class="tool-result"><div><span class="tool-result__icon" aria-hidden="true">✓</span><div><strong>Weather tool completed</strong><p>${escapeHTML(event.locations.length)} structured forecast${event.locations.length === 1 ? "" : "s"} retrieved.</p></div></div><ul>${event.locations.map(item => `<li><strong>${escapeHTML(item.location.name)}</strong><span>${escapeHTML(item.summary)}</span></li>`).join("")}</ul></div>`;
}

function renderPlan(root, payload) {
  const output = root.querySelector("[data-assistant-output]");
  if (!output) return;
  const plan = payload.plan;
  output.innerHTML = `<article class="assistant-answer"><div class="assistant-answer__header"><div><span class="mode-badge">${plan.mode === "live-assisted" ? "Live-assisted wording" : "Deterministic explanation"}</span><h3>${escapeHTML(plan.headline)}</h3></div><button class="button button--quiet" type="button" data-copy-plan>Copy</button></div><p class="assistant-answer__lead">${escapeHTML(plan.answer)}</p><div class="answer-columns"><div><h4>Recommendations</h4><ul>${plan.recommendations.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul></div><div><h4>Cautions</h4><ul>${plan.cautions.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul></div></div><details><summary>Forecast evidence</summary><div class="evidence-list">${plan.evidence.map(item => `<article><strong>${escapeHTML(item.location.name)}</strong><p>${escapeHTML(item.current.condition)}, ${escapeHTML(item.current.temperature)} now; precipitation peak ${escapeHTML(item.next24Hours.maxPrecipitationProbability)}%; travel risk ${escapeHTML(item.next24Hours.travelRisk)}.</p></article>`).join("")}</div></details><div class="boundary-list">${plan.boundaries.map(item => `<p>${escapeHTML(item)}</p>`).join("")}</div></article>`;
  output.querySelector("[data-copy-plan]")?.addEventListener("click", async () => {
    const text = [plan.headline, plan.answer, ...plan.recommendations.map(item => `• ${item}`), ...plan.cautions.map(item => `Caution: ${item}`)].join("\n");
    try { await navigator.clipboard.writeText(text); window.skyplanToast?.("Planning summary copied."); }
    catch { window.skyplanToast?.("Copy is unavailable in this browser.", "error"); }
  });
}

async function submit(root, form) {
  const status = root.querySelector("[data-assistant-status]");
  const output = root.querySelector("[data-assistant-output]");
  const tool = root.querySelector("[data-assistant-tool]");
  const message = form.elements.message.value.trim();
  const selectedIds = [...form.querySelectorAll('input[name="location"]:checked')].map(input => input.value).slice(0, 3);
  const locations = uniqueLocations().filter(location => selectedIds.includes(location.id));
  if (message.length < 2) { status.textContent = "Enter a planning question."; form.elements.message.focus(); return; }
  if (!locations.length) { status.textContent = "Select at least one location."; return; }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  status.textContent = "Starting the weather tool…";
  if (tool) tool.hidden = true;
  output.innerHTML = '<div class="assistant-loading"><span></span><span></span><span></span><p>Reading the structured forecast…</p></div>';
  try {
    const response = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" }, body: JSON.stringify({ message, locations, units: getUnits() }) });
    if (!response.ok) { const payload = await response.json().catch(() => null); throw new Error(payload?.error?.message || "The assistant is unavailable."); }
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n"); buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === "status") status.textContent = event.message;
        if (event.type === "tool-result") renderTool(root, event);
        if (event.type === "answer") { renderPlan(root, event); status.textContent = event.plan.mode === "live-assisted" ? "Forecast checked and wording assisted." : "Forecast checked with deterministic planning rules."; }
        if (event.type === "error") throw new Error(event.error?.message || "The assistant is unavailable.");
      }
    }
  } catch (error) {
    status.textContent = error.message;
    output.innerHTML = `<div class="empty-state compact"><span class="empty-state__icon" aria-hidden="true">!</span><h3>Planning request unavailable</h3><p>${escapeHTML(error.message)}</p><button class="button button--secondary" type="button" data-retry-assistant>Try again</button></div>`;
    output.querySelector("[data-retry-assistant]")?.addEventListener("click", () => form.requestSubmit());
  } finally { button.disabled = false; }
}

export function initializeAssistant(root) {
  const form = root.querySelector("[data-assistant-form]"); if (!form || root.dataset.initialized === "true") return;
  root.dataset.initialized = "true";
  renderLocations(root);
  const textarea = form.elements.message; const counter = root.querySelector("[data-assistant-count]");
  const count = () => { if (counter) counter.textContent = String(textarea.value.length); };
  textarea.addEventListener("input", count); count();
  root.querySelectorAll("[data-prompt]").forEach(button => button.addEventListener("click", () => { textarea.value = button.dataset.prompt; count(); textarea.focus(); }));
  form.addEventListener("submit", event => { event.preventDefault(); submit(root, form); });
  window.addEventListener("skyplan:weather", () => renderLocations(root));
  window.addEventListener("skyplan:saved", () => renderLocations(root));
}

export function initializeAssistants() {
  document.querySelectorAll("[data-assistant]").forEach(initializeAssistant);
}
