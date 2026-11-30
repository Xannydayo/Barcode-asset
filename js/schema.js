export const DEFAULT_COLUMNS = [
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

const ID_ALIASES = [
  "asset_id",
  "assetid",
  "asset id",
  "id",
  "kode",
  "kode aset",
  "kode_aset",
  "kodeaset",
  "no aset",
  "no_aset",
  "nomor aset",
  "inventory id",
  "inventory_id",
  "kode barang",
  "kode_barang",
  "barcode",
  "qr",
  "tag",
  "no",
  "nomor",
];

function normHeader(name) {
  return String(name || "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[_./]+/g, " ")
    .replace(/\s+/g, " ");
}

export function guessIdColumn(headers) {
  const list = headers.filter(Boolean);
  const exact = list.find((h) => ID_ALIASES.includes(normHeader(h)));
  if (exact) return exact;
  const contains = list.find((h) => {
    const n = normHeader(h);
    return n.includes("asset") || n.includes("kode") || n.includes("barcode");
  });
  return contains || list[0] || "asset_id";
}

export function displayColumns(rows) {
  const seen = new Set();
  const cols = [];
  for (const row of rows) {
    for (const key of Object.keys(row || {})) {
      if (key === "asset_id") continue;
      if (seen.has(key)) continue;
      seen.add(key);
      cols.push(key);
    }
  }
  const hasNativeId = rows.some((row) =>
    Object.keys(row || {}).some((key) => key !== "asset_id" && String(row[key]) === String(row.asset_id))
  );
  if (!hasNativeId) cols.unshift("asset_id");
  else if (!cols.length) cols.unshift("asset_id");
  return cols.length ? cols : DEFAULT_COLUMNS.slice();
}

export function uniqueValues(rows, column) {
  const set = new Set();
  for (const row of rows) {
    const value = String(row?.[column] ?? "").trim();
    if (value) set.add(value);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
}

export function filterableColumns(rows, columns) {
  return columns.filter((col) => {
    if (col === "asset_id") return false;
    const values = uniqueValues(rows, col);
    return values.length >= 2 && values.length <= 20;
  });
}

export function cell(row, key) {
  const value = row?.[key];
  return value == null ? "" : String(value);
}
