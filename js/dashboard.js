import { CATEGORIES } from "./sample-data.js";
import {
  deleteAsset,
  emptyAsset,
  getAsset,
  mergeImported,
  suggestAssetId,
  summarize,
  upsertAsset,
} from "./store.js";
import { downloadCsv, importTableFromFile, parseCsvTable, tableToCsv } from "./csv.js";
import {
  cell,
  displayColumns,
  filterableColumns,
  guessIdColumn,
  saveColumnOrder,
  uniqueValues,
} from "./schema.js";
import { escapeHtml, optionList, showToast, statusBadge } from "./ui.js";

export function createDashboard({ getAssets, setAssets, openAsset }) {
  const root = document.getElementById("view-assets");
  let query = "";
  let filters = {};
  let editingId = null;

  document.getElementById("csv-file")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const table = await importTableFromFile(file);
      if (!table.rows.length) {
        showToast("File tidak terbaca. Di HP, pilih CSV/Excel (.xlsx) atau gunakan Tempel CSV.");
        return;
      }
      openImportModal(file.name || "import", table);
    } catch (error) {
      showToast(`Gagal membaca file: ${error.message || error}`);
    }
  });

  function columns() {
    return displayColumns(getAssets());
  }

  function filtered() {
    const q = query.trim().toLowerCase();
    return getAssets().filter((item) => {
      for (const [col, value] of Object.entries(filters)) {
        if (value && cell(item, col) !== value) return false;
      }
      if (!q) return true;
      return Object.values(item).join(" ").toLowerCase().includes(q);
    });
  }

  function render() {
    const all = getAssets();
    const cols = columns();
    const assets = filtered();
    const stats = summarize(all);
    const statusEntries = Object.entries(stats.byStatus).slice(0, 3);
    const facetCols = filterableColumns(all, cols).slice(0, 3);
    root.innerHTML = `
      <div class="stat-grid">
        <div class="card stat"><div class="label">Total baris</div><div class="value">${stats.total}</div></div>
        <div class="card stat"><div class="label">Kolom</div><div class="value">${cols.length}</div></div>
        ${statusEntries
          .map(
            ([name, count]) =>
              `<div class="card stat"><div class="label">${escapeHtml(name)}</div><div class="value">${count}</div></div>`
          )
          .join("")}
      </div>
      <div class="card toolbar no-print">
        <input class="input search-input" id="q" placeholder="Cari aset..." value="${escapeHtml(query)}">
        <div class="facet-row">
        ${facetCols
          .map(
            (col) => `
          <select class="select" data-filter="${escapeHtml(col)}">
            <option value="">${escapeHtml(col)}</option>
            ${optionList(uniqueValues(all, col), filters[col] || "")}
          </select>`
          )
          .join("")}
        </div>
        <div class="action-row">
          <button class="btn btn-primary" id="btn-add">Tambah</button>
          <button class="btn btn-ghost" id="btn-import" type="button">Import file</button>
          <button class="btn btn-ghost" id="btn-paste" type="button">Tempel CSV</button>
          <button class="btn btn-outline" id="btn-export">Export</button>
        </div>
      </div>
      <div class="card desktop-table table-wrap">
        <table class="assets">
          <thead>
            <tr>
              ${cols.map((col) => `<th>${escapeHtml(col)}</th>`).join("")}
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${
              assets.length
                ? assets.map((item) => rowHtml(item, cols)).join("")
                : `<tr><td colspan="${cols.length + 1}">Tidak ada data.</td></tr>`
            }
          </tbody>
        </table>
      </div>
      <div class="mobile-cards">
        ${assets.map((item) => cardHtml(item, cols)).join("") || `<div class="card asset-card">Tidak ada data.</div>`}
      </div>
    `;
    bind();
  }

  function rowHtml(item, cols) {
    const id = escapeHtml(item.asset_id);
    return `
      <tr>
        ${cols
          .map((col) => {
            const value = cell(item, col);
            if (/status|kondisi/i.test(col)) return `<td>${statusBadge(value)}</td>`;
            return `<td>${escapeHtml(value)}</td>`;
          })
          .join("")}
        <td class="row-actions">
          <button class="btn btn-ghost" data-edit="${id}">Edit</button>
          <button class="btn btn-outline" data-open="${id}">Detail</button>
          <button class="btn btn-danger" data-del="${id}">Hapus</button>
        </td>
      </tr>`;
  }

  function cardHtml(item, cols) {
    const preview = cols.slice(0, 3);
    const rest = cols.slice(3);
    return `
      <article class="card asset-card">
        <div class="card-id">${escapeHtml(item.asset_id || cell(item, cols[0]))}</div>
        ${preview
          .map(
            (col) =>
              `<div class="card-line"><span>${escapeHtml(col)}</span>${escapeHtml(cell(item, col))}</div>`
          )
          .join("")}
        ${
          rest.length
            ? `<details class="card-more"><summary>Kolom lain (${rest.length})</summary>${rest
                .map(
                  (col) =>
                    `<div class="card-line"><span>${escapeHtml(col)}</span>${escapeHtml(cell(item, col))}</div>`
                )
                .join("")}</details>`
            : ""
        }
        <div class="card-actions">
          <button class="btn btn-primary" data-open="${escapeHtml(item.asset_id)}">Detail</button>
          <button class="btn btn-ghost" data-edit="${escapeHtml(item.asset_id)}">Edit</button>
          <button class="btn btn-danger" data-del="${escapeHtml(item.asset_id)}">Hapus</button>
        </div>
      </article>`;
  }

  function bind() {
    const search = root.querySelector("#q");
    search.addEventListener("input", (e) => {
      query = e.target.value;
      render();
      const next = root.querySelector("#q");
      next.focus();
      next.setSelectionRange(query.length, query.length);
    });
    root.querySelectorAll("[data-filter]").forEach((select) => {
      select.addEventListener("change", (e) => {
        const col = select.dataset.filter;
        if (e.target.value) filters[col] = e.target.value;
        else delete filters[col];
        render();
      });
    });
    root.querySelector("#btn-add").addEventListener("click", () => openForm(null));
    root.querySelector("#btn-export").addEventListener("click", () => {
      const cols = columns();
      downloadCsv(`aset-it-${todayStamp()}.csv`, tableToCsv(cols, getAssets()));
      showToast("CSV diekspor sesuai kolom tabel.");
    });
    root.querySelector("#btn-import").addEventListener("click", () => {
      document.getElementById("csv-file")?.click();
    });
    root.querySelector("#btn-paste").addEventListener("click", openPasteModal);
    root.querySelectorAll("[data-edit]").forEach((btn) =>
      btn.addEventListener("click", () => openForm(btn.dataset.edit))
    );
    root.querySelectorAll("[data-del]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const id = btn.dataset.del;
        if (confirm(`Hapus ${id}?`)) {
          setAssets(deleteAsset(getAssets(), id));
          showToast("Baris dihapus.");
          render();
        }
      })
    );
    root.querySelectorAll("[data-open]").forEach((btn) =>
      btn.addEventListener("click", () => openAsset(btn.dataset.open))
    );
  }

  function openPasteModal() {
    const backdrop = document.getElementById("modal");
    backdrop.classList.add("open");
    backdrop.innerHTML = `
      <div class="modal">
        <h3 style="margin:0 0 8px">Tempel CSV / Excel</h3>
        <p class="page-sub">Di HP: buka file di Sheets/Excel, pilih semua, salin, lalu tempel di sini.</p>
        <textarea class="textarea" id="paste-csv" rows="8" placeholder="Tempel di sini..."></textarea>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" id="cancel-form">Batal</button>
          <button type="button" class="btn btn-primary" id="parse-paste">Baca data</button>
        </div>
      </div>`;
    backdrop.querySelector("#cancel-form").addEventListener("click", closeForm);
    backdrop.querySelector("#parse-paste").addEventListener("click", () => {
      const text = backdrop.querySelector("#paste-csv").value;
      const table = parseCsvTable(text);
      if (!table.rows.length) {
        showToast("Teks tidak dikenali sebagai tabel.");
        return;
      }
      openImportModal("tempel", table);
    });
  }

  function openImportModal(filename, table) {
    const guessed = guessIdColumn(table.headers);
    const preview = table.rows.slice(0, 5);
    const backdrop = document.getElementById("modal");
    backdrop.classList.add("open");
    backdrop.innerHTML = `
      <div class="modal">
        <h3 style="margin:0 0 8px">Import CSV</h3>
        <p class="page-sub">${escapeHtml(filename)} · ${table.rows.length} baris · ${table.headers.length} kolom</p>
        <label>Kolom ID (untuk QR/scan)
          <select class="select" id="id-field">${optionList(table.headers, guessed)}</select>
        </label>
        <div class="table-wrap preview-table">
          <table class="assets">
            <thead><tr>${table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
            <tbody>
              ${preview
                .map(
                  (row) =>
                    `<tr>${table.headers.map((h) => `<td>${escapeHtml(row[h] || "")}</td>`).join("")}</tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
        <p class="page-sub">Tabel akan menyesuaikan semua kolom file ini. Pilih kolom yang berisi kode unik aset.</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" id="cancel-form">Batal</button>
          <button type="button" class="btn btn-outline" id="import-merge">Gabungkan</button>
          <button type="button" class="btn btn-primary" id="import-replace">Ganti semua</button>
        </div>
      </div>`;
    const close = () => {
      backdrop.classList.remove("open");
      backdrop.innerHTML = "";
    };
    backdrop.querySelector("#cancel-form").addEventListener("click", close);
    const run = (mode) => {
      const idField = backdrop.querySelector("#id-field").value;
      saveColumnOrder(table.headers);
      const next = mergeImported(getAssets(), table.rows, mode, idField);
      if (!next.length) {
        showToast("Tidak ada baris dengan ID terisi di kolom yang dipilih.");
        return;
      }
      filters = {};
      setAssets(next);
      close();
      showToast(`${next.length} baris tersimpan. Tabel mengikuti ${table.headers.length} kolom CSV.`);
      render();
    };
    backdrop.querySelector("#import-merge").addEventListener("click", () => run("merge"));
    backdrop.querySelector("#import-replace").addEventListener("click", () => run("replace"));
  }

  function openForm(assetId) {
    editingId = assetId;
    const cols = columns();
    const existing = assetId ? { ...emptyAsset(cols), ...getAsset(getAssets(), assetId) } : emptyAsset(cols);
    if (!assetId) existing.asset_id = suggestAssetId(getAssets(), existing.category || "Laptop");
    const backdrop = document.getElementById("modal");
    backdrop.classList.add("open");
    const fields = cols.includes("asset_id") ? cols : ["asset_id", ...cols];
    backdrop.innerHTML = `
      <form class="modal" id="asset-form">
        <h3 style="margin:0 0 12px">${assetId ? "Edit baris" : "Tambah baris"}</h3>
        <div class="form-grid">
          ${fields
            .map((name, i) => {
              if (name === "category" && CATEGORIES.includes(existing.category)) {
                return `<label>category<select class="select" name="category">${optionList(CATEGORIES, existing.category)}</select></label>`;
              }
              const wide = i === fields.length - 1 || name.toLowerCase().includes("note") || name.toLowerCase().includes("spec");
              return `<label class="${wide ? "full" : ""}">${escapeHtml(name)}<input class="input" name="${escapeHtml(name)}" value="${escapeHtml(existing[name] || "")}" ${name === "asset_id" ? "required" : ""}></label>`;
            })
            .join("")}
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" id="cancel-form">Batal</button>
          <button class="btn btn-primary" type="submit">Simpan</button>
        </div>
      </form>`;
    backdrop.querySelector("#cancel-form").addEventListener("click", closeForm);
    const cat = backdrop.querySelector('[name="category"]');
    const idInput = backdrop.querySelector('[name="asset_id"]');
    if (!assetId && cat && idInput) {
      cat.addEventListener("change", () => {
        idInput.value = suggestAssetId(getAssets(), cat.value);
      });
    }
    backdrop.querySelector("#asset-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const data = { ...existing, ...Object.fromEntries(new FormData(e.target).entries()) };
      if (!data.asset_id) {
        showToast("Kolom ID wajib diisi.");
        return;
      }
      const duplicate = getAsset(getAssets(), data.asset_id);
      if (duplicate && (!editingId || duplicate.asset_id.toUpperCase() !== editingId.toUpperCase())) {
        showToast("ID sudah dipakai.");
        return;
      }
      setAssets(upsertAsset(getAssets(), data));
      closeForm();
      showToast("Tersimpan.");
      render();
    });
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
