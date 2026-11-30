import { SAMPLE_ASSETS, CATEGORY_CODES, ASSET_ID_PREFIX } from "./sample-data.js";
import { DEFAULT_COLUMNS, displayColumns, saveColumnOrder } from "./schema.js";

export const STORAGE_KEY = "it-asset-tracker:v2";
export const LEGACY_KEY = "it-asset-tracker:v1";
export const ASSET_FIELDS = DEFAULT_COLUMNS;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function emptyAsset(columns = DEFAULT_COLUMNS) {
  const row = {};
  for (const col of columns) row[col] = "";
  if (!row.asset_id) row.asset_id = "";
  if (row.status === "") row.status = "Aktif";
  if (row.backup_status === "") row.backup_status = "N/A";
  if (row.last_checked === "") row.last_checked = new Date().toISOString().slice(0, 10);
  if (row.category === "") row.category = "Laptop";
  return row;
}

export function normalizeAsset(raw = {}, idField = "asset_id") {
  const out = {};
  for (const [key, value] of Object.entries(raw || {})) {
    const name = String(key || "").trim();
    if (!name) continue;
    out[name] = value == null ? "" : String(value).trim();
  }
  const fromId = out[idField] || out.asset_id || "";
  out.asset_id = fromId;
  return out;
}

function withIds(rows, idField) {
  return rows.map((row) => normalizeAsset(row, idField)).filter((row) => row.asset_id);
}

export function loadAssets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
    if (!raw) {
      const seed = clone(SAMPLE_ASSETS);
      saveAssets(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    const rows = Array.isArray(parsed) ? parsed : parsed?.rows;
    if (!Array.isArray(rows) || rows.length === 0) {
      const seed = clone(SAMPLE_ASSETS);
      saveAssets(seed);
      return seed;
    }
    return rows.map((row) => normalizeAsset(row));
  } catch {
    const seed = clone(SAMPLE_ASSETS);
    saveAssets(seed);
    return seed;
  }
}

export function saveAssets(assets) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(assets.map((row) => normalizeAsset(row))));
}

export function getAsset(assets, assetId) {
  const id = String(assetId || "").trim().toUpperCase();
  if (!id) return null;
  return (
    assets.find((item) => String(item.asset_id || "").toUpperCase() === id) ||
    assets.find((item) => Object.values(item).some((value) => String(value).trim().toUpperCase() === id)) ||
    null
  );
}

export function upsertAsset(assets, asset) {
  const next = normalizeAsset(asset);
  if (!next.asset_id) return assets;
  const index = assets.findIndex(
    (item) => String(item.asset_id).toUpperCase() === next.asset_id.toUpperCase()
  );
  const copy = assets.slice();
  if (index >= 0) copy[index] = { ...copy[index], ...next };
  else copy.push(next);
  saveAssets(copy);
  return copy;
}

export function deleteAsset(assets, assetId) {
  const copy = assets.filter(
    (item) => String(item.asset_id).toUpperCase() !== String(assetId).trim().toUpperCase()
  );
  saveAssets(copy);
  return copy;
}

export function mergeImported(existing, incoming, mode = "merge", idField = "asset_id") {
  const incomingRows = withIds(incoming, idField);
  const cols = incoming.length
    ? Object.keys(incoming[0]).filter((key) => key !== "asset_id")
    : [];
  if (cols.length) saveColumnOrder(cols);
  if (mode === "replace") {
    saveAssets(incomingRows);
    return incomingRows;
  }
  const map = new Map(existing.map((item) => [String(item.asset_id).toUpperCase(), item]));
  for (const item of incomingRows) {
    const key = item.asset_id.toUpperCase();
    map.set(key, { ...(map.get(key) || {}), ...item });
  }
  const next = Array.from(map.values());
  saveAssets(next);
  return next;
}

export function suggestAssetId(assets, category) {
  const code = CATEGORY_CODES[category] || "GEN";
  const prefix = `${ASSET_ID_PREFIX}-${code}-`;
  let max = 0;
  for (const item of assets) {
    const id = String(item.asset_id || "");
    if (!id.toUpperCase().startsWith(prefix.toUpperCase())) continue;
    const num = Number(id.slice(prefix.length));
    if (Number.isFinite(num) && num > max) max = num;
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

export function summarize(assets) {
  const byStatus = {};
  for (const item of assets) {
    const status = String(item.status || item.Status || item.kondisi || item.Kondisi || "").trim() || "Lainnya";
    byStatus[status] = (byStatus[status] || 0) + 1;
  }
  return { total: assets.length, byStatus, columns: displayColumns(assets) };
}
