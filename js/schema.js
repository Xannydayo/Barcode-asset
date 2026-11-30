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

export const COLUMNS_KEY = "it-asset-tracker:columns";

function normHeader(name) {
  return String(name || "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[_./]+/g, " ")
    .replace(/\s+/g, " ");
}

export function guessIdColumn(headers) {
  let best = headers[0] || "asset_id";
  let bestScore = -1;
  for (const header of headers) {
    const n = normHeader(header);
    let score = 0;
    if (n === "aset" || n === "kode" || n === "asset id" || n === "asset_id" || n === "kode aset") score = 100;
    else if (n.includes("kode") && n.includes("aset")) score = 90;
    else if (n === "id") score = 70;
    else if (n.includes("barcode") || n.includes("qr")) score = 60;
    else if (n.includes("tipe") || n.includes("jenis") || n.includes("kondisi") || n.includes("status")) score = 0;
    else if (n === "no" || n === "nomor" || n === "no.") score = 8;
    else if (n.includes("aset")) score = 40;
    if (score > bestScore) {
      bestScore = score;
      best = header;
    }
  }
  return best;
}

export function saveColumnOrder(columns) {
  const cols = (columns || []).filter((col) => col && col !== "asset_id" && !/^kolom_\d+$/i.test(col));
  localStorage.setItem(COLUMNS_KEY, JSON.stringify(cols));
}

export function loadColumnOrder() {
  try {
    const parsed = JSON.parse(localStorage.getItem(COLUMNS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function displayColumns(rows) {
  const seen = new Set();
  const fromData = [];
  for (const row of rows) {
    for (const key of Object.keys(row || {})) {
      if (key === "asset_id" || /^kolom_\d+$/i.test(key)) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      fromData.push(key);
    }
  }
  const stored = loadColumnOrder().filter((col) => seen.has(col));
  const rest = fromData.filter((col) => !stored.includes(col));
  const cols = [...stored, ...rest];
  if (!cols.length) {
    const hasId = rows.some((row) => row?.asset_id);
    return hasId ? ["asset_id"] : DEFAULT_COLUMNS.slice();
  }
  return cols;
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

export function statusOf(row) {
  return (
    cell(row, "Kondisi Aset") ||
    cell(row, "Status") ||
    cell(row, "status") ||
    cell(row, "Kondisi") ||
    ""
  );
}
