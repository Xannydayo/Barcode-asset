import { getAsset, upsertAsset } from "./store.js";
import { cell, displayColumns, statusOf } from "./schema.js";
import { escapeHtml, showToast, statusBadge } from "./ui.js";
import { extractAssetId, setAssetHash } from "./parse-code.js";

export function assetCardHtml(item, { formId = "quick-form", closable = false } = {}) {
  const cols = displayColumns([item]);
  return `
    <div class="asset-detail">
      <div class="asset-detail-head">
        <div>
          <div class="label">Aset</div>
          <h2>${escapeHtml(item.asset_id)}</h2>
          ${statusOf(item) ? statusBadge(statusOf(item)) : ""}
        </div>
        ${closable ? `<button type="button" class="btn btn-ghost" data-close-asset>Tutup</button>` : ""}
      </div>
      <dl class="asset-dl">
        ${cols
          .map((col) => `<dt>${escapeHtml(col)}</dt><dd>${escapeHtml(cell(item, col))}</dd>`)
          .join("")}
      </dl>
      <form id="${formId}">
        <h4>Update cepat (tersimpan di komputer ini)</h4>
        <div class="form-grid">
          ${cols
            .filter((col) => col !== "asset_id")
            .map((col) => {
              const wide = col.toLowerCase().includes("note") || col.toLowerCase().includes("spec") || col.toLowerCase().includes("ket");
              return `<label class="${wide ? "full" : ""}">${escapeHtml(col)}<input class="input" name="${escapeHtml(col)}" value="${escapeHtml(cell(item, col))}"></label>`;
            })
            .join("")}
        </div>
        <button class="btn btn-primary" style="margin-top:12px" type="submit">Simpan perubahan</button>
      </form>
    </div>`;
}

export function bindAssetCard(root, item, { getAssets, setAssets, formId = "quick-form", onSaved }) {
  const form = root.querySelector(`#${formId}`);
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const patch = Object.fromEntries(new FormData(e.target).entries());
    setAssets(upsertAsset(getAssets(), { ...item, ...patch }));
    showToast("Perubahan aset disimpan.");
    const next = getAsset(getAssets(), item.asset_id);
    onSaved?.(next);
  });
}

export function createAssetOverlay({ getAssets, setAssets, onSaved }) {
  const el = document.getElementById("asset-overlay");

  function close() {
    el.classList.remove("open");
    el.innerHTML = "";
    setAssetHash("");
  }

  function show(raw) {
    const id = extractAssetId(raw);
    if (!id) return false;
    const item = getAsset(getAssets(), id);
    el.classList.add("open");
    setAssetHash(id);
    if (!item) {
      el.innerHTML = `
        <div class="modal">
          <h3>Aset tidak ditemukan</h3>
          <p>Kode <strong>${escapeHtml(id)}</strong> tidak ada di data lokal.</p>
          <button type="button" class="btn btn-ghost" data-close-asset>Tutup</button>
        </div>`;
      el.querySelector("[data-close-asset]").addEventListener("click", close);
      return true;
    }
    render(item);
    return true;
  }

  function render(item) {
    el.innerHTML = `<div class="modal">${assetCardHtml(item, { formId: "overlay-form", closable: true })}</div>`;
    bindAssetCard(el, item, {
      getAssets,
      setAssets,
      formId: "overlay-form",
      onSaved(next) {
        render(next);
        onSaved?.();
      },
    });
    el.querySelector("[data-close-asset]").addEventListener("click", close);
  }

  el.addEventListener("click", (e) => {
    if (e.target === el) close();
  });

  return { show, close };
}
