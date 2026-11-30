import { extractAssetId } from "./parse-code.js";

function isFormField(el) {
  if (!el || el.id === "scan-catcher") return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export function installWedgeListener(onScan) {
  let buffer = "";
  let lastAt = 0;
  const catcher = document.getElementById("scan-catcher");

  function commit(raw) {
    const id = extractAssetId(raw);
    buffer = "";
    if (!id) return;
    if (catcher) catcher.value = "";
    onScan(id);
  }

  window.addEventListener(
    "keydown",
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const now = performance.now();
      const rapid = now - lastAt < 80;
      if (!rapid) buffer = "";
      lastAt = now;

      if (e.key === "Enter") {
        const source = buffer || (e.target?.id === "scan-catcher" ? e.target.value : "");
        if (source.trim().length >= 6) {
          e.preventDefault();
          e.stopPropagation();
          commit(source);
        }
        buffer = "";
        return;
      }
      if (e.key.length !== 1) return;
      buffer += e.key;
      if (rapid && buffer.length > 3 && isFormField(e.target)) {
        e.preventDefault();
      }
    },
    true
  );

  catcher?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commit(catcher.value);
    }
  });

  function focusCatcher() {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const active = document.activeElement;
    if (isFormField(active)) return;
    if (document.querySelector("#modal.open, #asset-overlay.open")) return;
    catcher?.focus();
  }

  if (!window.matchMedia("(pointer: coarse)").matches) {
    document.addEventListener("click", () => setTimeout(focusCatcher, 0));
    catcher?.focus();
  }
}
