import { ASSET_FIELDS, normalizeAsset } from "./store.js";

function escapeCell(value) {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function assetsToCsv(assets) {
  const header = ASSET_FIELDS.join(",");
  const rows = assets.map((item) =>
    ASSET_FIELDS.map((field) => escapeCell(item[field])).join(",")
  );
  return [header, ...rows].join("\r\n");
}

export function parseCsv(text) {
  if (window.Papa) {
    const result = window.Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
    });
    return (result.data || []).map(normalizeAsset).filter((row) => row.asset_id);
  }
  return parseCsvFallback(text);
}

function parseCsvFallback(text) {
  const lines = String(text).replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const headers = splitCsvLine(lines[0]).map((h) => h.trim());
  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i]);
    const raw = {};
    headers.forEach((header, index) => {
      raw[header] = cells[index] ?? "";
    });
    const item = normalizeAsset(raw);
    if (item.asset_id) rows.push(item);
  }
  return rows;
}

function splitCsvLine(line) {
  const out = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      out.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  out.push(current);
  return out;
}

export function downloadCsv(filename, csvText) {
  const blob = new Blob(["\uFEFF" + csvText], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
