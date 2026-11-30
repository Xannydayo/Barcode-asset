import { SAMPLE_ASSETS, CATEGORY_CODES, ASSET_ID_PREFIX } from "./sample-data.js";

export const STORAGE_KEY = "it-asset-tracker:v1";

export const ASSET_FIELDS = [
  "asset_id",
  "category",
  "brand_model",
  "serial_number",
  "specs",
  "assigned_user",
  "department",
  "location",
  "status",
  "backup_status",
  "last_checked",
  "notes",
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function emptyAsset() {
  return {
    asset_id: "",
    category: "Laptop",
    brand_model: "",
    serial_number: "",
    specs: "",
    assigned_user: "",
    department: "",
    location: "",
    status: "Aktif",
    backup_status: "N/A",
    last_checked: new Date().toISOString().slice(0, 10),
    notes: "",
  };
}

export function normalizeAsset(raw = {}) {
  const base = emptyAsset();
  for (const field of ASSET_FIELDS) {
    const value = raw[field];
    base[field] = value == null ? "" : String(value).trim();
  }
  return base;
}

export function loadAssets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = clone(SAMPLE_ASSETS);
      saveAssets(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seed = clone(SAMPLE_ASSETS);
      saveAssets(seed);
      return seed;
    }
    return parsed.map(normalizeAsset);
  } catch {
    const seed = clone(SAMPLE_ASSETS);
    saveAssets(seed);
    return seed;
  }
}

export function saveAssets(assets) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(assets.map(normalizeAsset)));
}

export function getAsset(assets, assetId) {
  const id = String(assetId || "").trim().toUpperCase();
  return assets.find((item) => item.asset_id.toUpperCase() === id) || null;
}

export function upsertAsset(assets, asset) {
  const next = normalizeAsset(asset);
  const index = assets.findIndex(
    (item) => item.asset_id.toUpperCase() === next.asset_id.toUpperCase()
  );
  const copy = assets.slice();
  if (index >= 0) copy[index] = next;
  else copy.push(next);
  saveAssets(copy);
  return copy;
}

export function deleteAsset(assets, assetId) {
  const copy = assets.filter(
    (item) => item.asset_id.toUpperCase() !== String(assetId).trim().toUpperCase()
  );
  saveAssets(copy);
  return copy;
}

export function mergeImported(existing, incoming, mode = "merge") {
  if (mode === "replace") {
    const next = incoming.map(normalizeAsset).filter((item) => item.asset_id);
    saveAssets(next);
    return next;
  }
  const map = new Map(
    existing.map((item) => [item.asset_id.toUpperCase(), item])
  );
  for (const row of incoming) {
    const item = normalizeAsset(row);
    if (!item.asset_id) continue;
    map.set(item.asset_id.toUpperCase(), item);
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
    if (!item.asset_id.toUpperCase().startsWith(prefix.toUpperCase())) continue;
    const num = Number(item.asset_id.slice(prefix.length));
    if (Number.isFinite(num) && num > max) max = num;
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

export function summarize(assets) {
  const byStatus = { Aktif: 0, Perbaikan: 0, Rusak: 0, Cadangan: 0 };
  const byBackup = { "Sudah Backup": 0, Pending: 0, "N/A": 0 };
  for (const item of assets) {
    if (byStatus[item.status] != null) byStatus[item.status] += 1;
    if (byBackup[item.backup_status] != null) byBackup[item.backup_status] += 1;
  }
  return { total: assets.length, byStatus, byBackup };
}
