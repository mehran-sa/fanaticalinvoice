/**
 * Show / hide invoice section toggles.
 *
 * Most sections are listed for every template. A few are drawn only by some
 * templates (TEMPLATE_SECTIONS), so they are listed only when the chosen
 * template has them; the list is redrawn when the template changes.
 */

import { $, fieldValue } from "../utils.js";
import { SECTION_DEFS, TEMPLATE_SECTIONS } from "../constants.js";
import { state, setSection } from "../state.js";
import * as TemplateRegistry from "../templates/template-registry.js";
import { renderPreview } from "../invoice/invoice-renderer.js";
import { saveInvoice } from "../storage/invoice-storage.js";

/** The [key, label] sections listed for the chosen template. */
export function listedSections() {
  const caps = TemplateRegistry.get(fieldValue("template"))?.capabilities || {};
  return SECTION_DEFS.filter(([key]) => !TEMPLATE_SECTIONS[key] || caps[TEMPLATE_SECTIONS[key]]);
}

let watchingTemplate = false;

export function renderToggles() {
  if (!watchingTemplate && $("template")) {
    $("template").addEventListener("change", renderToggles);
    watchingTemplate = true;
  }
  const root = $("sectionToggles");
  root.innerHTML = listedSections()
    .map(([key, label]) => `<div class="toggleline"><span>${label}</span><label class="switch"><input type="checkbox" aria-label="Show ${label}" data-section-toggle="${key}" ${state.sections[key] ? "checked" : ""}><span class="slider"></span></label></div>`)
    .join("");
  root.querySelectorAll("[data-section-toggle]").forEach(el => {
    el.onchange = () => {
      setSection(el.dataset.sectionToggle, el.checked);
      renderPreview();
      saveInvoice();
    };
  });
}
