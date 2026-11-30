import { CATEGORIES, STATUSES, BACKUP_STATUSES } from "./sample-data.js";
import {
  deleteAsset,
  emptyAsset,
  getAsset,
  mergeImported,
  suggestAssetId,
  summarize,
  upsertAsset,
} from "./store.js";
import { assetsToCsv, downloadCsv, parseCsv } from "./csv.js";
import { backupBadge, escapeHtml, optionList, showToast, statusBadge } from "./ui.js";

export function createDashboard({ getAssets, setAssets, openScannerWith }) {
  const root = document.getElementById("view-assets");
  let query = "";
  let category = "";
  let status = "";
  let editingId = null;

  function filtered() {
    const q = query.trim().toLowerCase();
    return getAssets().filter((item) => {
      if (category && item.category !== category) return false;
      if (status && item.status !== status) return false;
      if (!q) return true;
      return [item.asset_id, item.brand_model, item.serial_number, item.assigned_user, item.location]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }

  function render() {
    const assets = filtered();
    const stats = summarize(getAssets());
    root.innerHTML = `
      <div class="stat-grid">
        <div class="card stat"><div class="label">Total aset</div><div class="value">${stats.total}</div></div>
        <div class="card stat"><div class="label">Aktif</div><div class="value">${stats.byStatus.Aktif}</div></div>
        <div class="card stat"><div class="label">Perbaikan / Rusak</div><div class="value">${stats.byStatus.Perbaikan + stats.byStatus.Rusak}</div></div>
        <div class="card stat"><div class="label">Backup pending</div><div class="value">${stats.byBackup.Pending}</div></div>
      </div>
      <div class="card toolbar no-print">
        <input class="input" id="q" placeholder="Cari asset_id, model, serial, user, lokasi" value="${escapeHtml(query)}" style="flex:1; min-width:220px">
        <select class="select" id="f-cat" style="max-width:180px">
          <option value="">Semua kategori</option>
          ${optionList(CATEGORIES, category)}
        </select>
        <select class="select" id="f-status" style="max-width:180px">
          <option value="">Semua status</option>
          ${optionList(STATUSES, status)}
        </select>
        <button class="btn btn-primary" id="btn-add">Tambah aset</button>
        <label class="btn btn-ghost" for="csv-file">Import CSV</label>
        <input id="csv-file" type="file" accept=".csv,text/csv" hidden>
        <button class="btn btn-outline" id="btn-export">Export CSV</button>
      </div>
      <div class="card desktop-table table-wrap">
        <table class="assets">
          <thead>
            <tr>
              <th>Asset ID</th><th>Perangkat</th><th>User / Lokasi</th><th>Status</th><th>Backup</th><th></th>
            </tr>
          </thead>
          <tbody>
            ${assets.map(rowHtml).join("") || `<tr><td colspan="6">Tidak ada data.</td></tr>`}
          </tbody>
        </table>
      </div>
      <div class="mobile-cards">
        ${assets.map(cardHtml).join("") || `<div class="card asset-card">Tidak ada data.</div>`}
      </div>
    `;
    bind();
  }

  function rowHtml(item) {
    return `
      <tr>
        <td><strong>${escapeHtml(item.asset_id)}</strong><div style="color:#64748b;font-size:12px">${escapeHtml(item.category)}</div></td>
        <td>${escapeHtml(item.brand_model)}<div style="color:#64748b;font-size:12px">${escapeHtml(item.serial_number)}</div></td>
        <td>${escapeHtml(item.assigned_user)}<div style="color:#64748b;font-size:12px">${escapeHtml(item.location)}</div></td>
        <td>${statusBadge(item.status)}</td>
        <td>${backupBadge(item.backup_status)}</td>
        <td>
          <button class="btn btn-ghost" data-edit="${escapeHtml(item.asset_id)}">Edit</button>
          <button class="btn btn-outline" data-scan="${escapeHtml(item.asset_id)}">Detail</button>
          <button class="btn btn-danger" data-del="${escapeHtml(item.asset_id)}">Hapus</button>
        </td>
      </tr>`;
  }

  function cardHtml(item) {
    return `
      <div class="card asset-card">
        <strong>${escapeHtml(item.asset_id)}</strong>
        <div>${escapeHtml(item.brand_model)}</div>
        <div style="color:#64748b;font-size:13px;margin:6px 0">${escapeHtml(item.assigned_user)} · ${escapeHtml(item.location)}</div>
        ${statusBadge(item.status)} ${backupBadge(item.backup_status)}
        <div style="margin-top:10px; display:flex; gap:8px; flex-wrap:wrap">
          <button class="btn btn-ghost" data-edit="${escapeHtml(item.asset_id)}">Edit</button>
          <button class="btn btn-outline" data-scan="${escapeHtml(item.asset_id)}">Detail</button>
          <button class="btn btn-danger" data-del="${escapeHtml(item.asset_id)}">Hapus</button>
        </div>
      </div>`;
  }

  function bind() {
    root.querySelector("#q").addEventListener("input", (e) => {
      query = e.target.value;
      render();
      root.querySelector("#q").focus();
      root.querySelector("#q").setSelectionRange(query.length, query.length);
    });
    root.querySelector("#f-cat").addEventListener("change", (e) => {
      category = e.target.value;
      render();
    });
    root.querySelector("#f-status").addEventListener("change", (e) => {
      status = e.target.value;
      render();
    });
    root.querySelector("#btn-add").addEventListener("click", () => openForm(null));
    root.querySelector("#btn-export").addEventListener("click", () => {
      downloadCsv(`aset-it-${todayStamp()}.csv`, assetsToCsv(getAssets()));
      showToast("CSV diekspor.");
    });
    root.querySelector("#csv-file").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      const text = await file.text();
      const rows = parseCsv(text);
      if (!rows.length) {
        showToast("CSV kosong atau tidak valid.");
        return;
      }
      const replace = confirm(
        `${rows.length} baris terbaca.\nOK = gabungkan berdasarkan asset_id\nCancel = batalkan import`
      );
      if (!replace) return;
      const wipe = confirm("Ganti seluruh data lama dengan CSV ini?\nOK = ganti semua\nCancel = gabungkan saja");
      setAssets(mergeImported(getAssets(), rows, wipe ? "replace" : "merge"));
      showToast(wipe ? "Data diganti dari CSV." : "CSV digabungkan.");
      render();
    });
    root.querySelectorAll("[data-edit]").forEach((btn) =>
      btn.addEventListener("click", () => openForm(btn.dataset.edit))
    );
    root.querySelectorAll("[data-del]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const id = btn.dataset.del;
        if (confirm(`Hapus aset ${id}? Tindakan ini tidak bisa dibatalkan.`)) {
          setAssets(deleteAsset(getAssets(), id));
          showToast(`${id} dihapus.`);
          render();
        }
      })
    );
    root.querySelectorAll("[data-scan]").forEach((btn) =>
      btn.addEventListener("click", () => openScannerWith(btn.dataset.scan))
    );
  }

  function openForm(assetId) {
    editingId = assetId;
    const existing = assetId ? getAsset(getAssets(), assetId) : emptyAsset();
    if (!assetId) existing.asset_id = suggestAssetId(getAssets(), existing.category);
    const backdrop = document.getElementById("modal");
    backdrop.classList.add("open");
    backdrop.innerHTML = `
      <form class="modal" id="asset-form">
        <h3 style="margin:0 0 12px">${assetId ? "Edit aset" : "Tambah aset"}</h3>
        <div class="form-grid">
          ${field("asset_id", "Asset ID", existing.asset_id, "text", !assetId)}
          <label>Kategori<select class="select" name="category">${optionList(CATEGORIES, existing.category)}</select></label>
          ${field("brand_model", "Brand / Model", existing.brand_model)}
          ${field("serial_number", "Serial Number", existing.serial_number)}
          ${field("specs", "Spesifikasi", existing.specs, "text", true, true)}
          ${field("assigned_user", "Assigned User", existing.assigned_user)}
          ${field("department", "Department", existing.department)}
          ${field("location", "Lokasi", existing.location)}
          <label>Status<select class="select" name="status">${optionList(STATUSES, existing.status)}</select></label>
          <label>Backup<select class="select" name="backup_status">${optionList(BACKUP_STATUSES, existing.backup_status)}</select></label>
          ${field("last_checked", "Last checked", existing.last_checked, "date")}
          ${field("notes", "Catatan", existing.notes, "text", true, true)}
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:16px">
          <button type="button" class="btn btn-ghost" id="cancel-form">Batal</button>
          <button class="btn btn-primary" type="submit">Simpan</button>
        </div>
      </form>`;
    backdrop.querySelector("#cancel-form").addEventListener("click", closeForm);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeForm();
    });
    const cat = backdrop.querySelector('[name="category"]');
    const idInput = backdrop.querySelector('[name="asset_id"]');
    if (!assetId) {
      cat.addEventListener("change", () => {
        idInput.value = suggestAssetId(getAssets(), cat.value);
      });
    }
    backdrop.querySelector("#asset-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target).entries());
      if (!data.asset_id) {
        showToast("asset_id wajib diisi.");
        return;
      }
      const duplicate = getAsset(getAssets(), data.asset_id);
      if (duplicate && (!editingId || duplicate.asset_id.toUpperCase() !== editingId.toUpperCase())) {
        showToast("asset_id sudah dipakai.");
        return;
      }
      setAssets(upsertAsset(getAssets(), data));
      closeForm();
      showToast("Aset disimpan.");
      render();
    });
  }

  function field(name, label, value, type = "text", full = false, wide = false) {
    const cls = full || wide ? "full" : "";
    return `<label class="${cls}">${label}<input class="input" name="${name}" type="${type}" value="${escapeHtml(value)}" ${name === "asset_id" ? "required" : ""}></label>`;
  }

  function closeForm() {
    document.getElementById("modal").classList.remove("open");
    document.getElementById("modal").innerHTML = "";
  }

  function todayStamp() {
    return new Date().toISOString().slice(0, 10);
  }

  return { render };
}
