import { escapeHtml, showToast } from "./ui.js";
import { drawBarcode, drawQr } from "./codes.js";

function labelValue(item, aliases) {
  const keys = new Set(aliases.map((key) => key.toLowerCase().replace(/[^a-z0-9]/g, "")));
  const entry = Object.entries(item || {}).find(([key]) =>
    keys.has(key.toLowerCase().replace(/[^a-z0-9]/g, ""))
  );
  return String(entry?.[1] ?? "").trim();
}

export function createLabels({ getAssets }) {
  const root = document.getElementById("view-labels");
  let selected = new Set();
  let mode = "qr";
  let initialized = false;

  function render() {
    const assets = getAssets();
    if (!initialized) {
      assets.forEach((item) => selected.add(item.asset_id));
      initialized = true;
    }
    root.innerHTML = `
      <div class="card label-controls no-print">
        <p style="margin:0 0 12px;color:#475569">Kode hanya berisi <strong>asset_id</strong> (bukan data perusahaan). Scan dengan scanner USB di aplikasi yang sedang terbuka — data tampil otomatis, tanpa masuk menu Kamera.</p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
          <select class="select" id="label-mode" style="max-width:180px">
            <option value="qr" ${mode === "qr" ? "selected" : ""}>Mode QR Code</option>
            <option value="barcode" ${mode === "barcode" ? "selected" : ""}>Mode Barcode</option>
          </select>
          <button class="btn btn-ghost" id="sel-all">Pilih semua</button>
          <button class="btn btn-outline" id="sel-none">Kosongkan pilihan</button>
          <button class="btn btn-primary" id="print-labels">Cetak / Save as PDF</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;max-height:140px;overflow:auto">
          ${assets
            .map(
              (item) => `
            <label style="display:flex;gap:6px;align-items:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:999px;padding:6px 10px">
              <input type="checkbox" data-id="${escapeHtml(item.asset_id)}" ${selected.has(item.asset_id) ? "checked" : ""}>
              <span>${escapeHtml(item.asset_id)}</span>
            </label>`
            )
            .join("")}
        </div>
      </div>
      <div class="label-sheet" id="label-sheet"></div>
    `;
    root.querySelector("#label-mode").addEventListener("change", (e) => {
      mode = e.target.value;
      draw();
    });
    root.querySelector("#sel-all").addEventListener("click", () => {
      selected = new Set(getAssets().map((a) => a.asset_id));
      render();
    });
    root.querySelector("#sel-none").addEventListener("click", () => {
      selected = new Set();
      render();
    });
    root.querySelector("#print-labels").addEventListener("click", () => window.print());
    root.querySelectorAll("input[data-id]").forEach((input) => {
      input.addEventListener("change", () => {
        if (input.checked) selected.add(input.dataset.id);
        else selected.delete(input.dataset.id);
        draw();
      });
    });
    draw();
  }

  function draw() {
    const sheet = root.querySelector("#label-sheet");
    const items = getAssets().filter((item) => selected.has(item.asset_id));
    if (!items.length) {
      sheet.innerHTML = `<div class="card" style="padding:16px">Pilih minimal satu aset.</div>`;
      return;
    }
    sheet.innerHTML = items
      .map(
        (item) => {
          const type = labelValue(item, ["brand_model", "tipe", "type", "category"]);
          const management = labelValue(item, [
            "management",
            "management_name",
            "management_group",
            "manajemen",
            "company",
            "company_group",
            "group",
          ]);
          const location = labelValue(item, ["location", "lokasi", "branch", "cabang"]);
          const details = [type, management, location]
            .filter(Boolean)
            .map((value) => `<div class="meta">${escapeHtml(value)}</div>`)
            .join("");
          return `
      <div class="sticker">
        <div class="code-host" data-id="${escapeHtml(item.asset_id)}"></div>
        <div class="aid">${escapeHtml(item.asset_id)}</div>
        ${details}
      </div>`;
        }
      )
      .join("");
    for (const host of sheet.querySelectorAll(".code-host")) {
      try {
        if (mode === "qr") drawQr(host, host.dataset.id);
        else drawBarcode(host, host.dataset.id);
      } catch (error) {
        showToast(mode === "qr" ? "Gagal membuat QR." : "Gagal membuat barcode.");
        host.textContent = host.dataset.id;
      }
    }
  }

  return { render };
}
