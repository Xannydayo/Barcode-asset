function readAsArrayBuffer(file) {
  if (file.arrayBuffer) return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("Gagal membaca file"));
    reader.readAsArrayBuffer(file);
  });
}

function decodeBytes(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (!bytes.length) return "";
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  let zeros = 0;
  const sample = Math.min(bytes.length, 400);
  for (let i = 0; i < sample; i += 1) if (bytes[i] === 0) zeros += 1;
  if (zeros > sample / 4) return new TextDecoder("utf-16le").decode(bytes);
  return new TextDecoder("utf-8").decode(bytes);
}

function isZip(bytes) {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
}

function stripBomAndSep(text) {
  let src = String(text || "").replace(/^\uFEFF/, "").replace(/\u0000/g, "");
  src = src.replace(/^\s*sep=.+\n/i, "");
  return src;
}

function splitCsvLine(line, delimiter) {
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
    } else if (char === delimiter) {
      out.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  out.push(current);
  return out;
}

function parseRecords(text, delimiter) {
  const records = [];
  let row = [];
  let current = "";
  let inQuotes = false;
  const src = stripBomAndSep(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < src.length; i += 1) {
    const char = src[i];
    if (inQuotes) {
      if (char === '"' && src[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(current);
      current = "";
    } else if (char === "\n") {
      row.push(current);
      current = "";
      if (row.some((cell) => String(cell).trim() !== "")) records.push(row);
      row = [];
    } else {
      current += char;
    }
  }
  row.push(current);
  if (row.some((cell) => String(cell).trim() !== "")) records.push(row);
  return records;
}

const HEADER_WORDS = [
  "no",
  "aset",
  "tipe",
  "spesifikasi",
  "spec",
  "status",
  "upgrade",
  "lokasi",
  "user",
  "kondisi",
  "tanggal",
  "catatan",
  "keterangan",
  "serial",
  "brand",
  "model",
  "dept",
  "kode",
  "barcode",
];

function cellText(value) {
  return String(value ?? "").replace(/^\uFEFF/, "").trim();
}

function headerScore(row) {
  const cells = (row || []).map(cellText);
  const filled = cells.filter(Boolean);
  if (filled.length < 3) return -100;
  let score = filled.length;
  for (const text of filled) {
    const n = text.toLowerCase();
    if (HEADER_WORDS.some((word) => n.includes(word))) score += 10;
    if (/^aset it\b/i.test(text) || /^update\b/i.test(text)) score -= 25;
    if (/^a-\d+/i.test(text) || /^52g-it/i.test(text)) score -= 20;
    if (/^\d+$/.test(text)) score -= 6;
    if (text.length > 48) score -= 8;
  }
  const unique = new Set(filled.map((t) => t.toLowerCase()));
  if (unique.size >= filled.length - 1) score += 4;
  return score;
}

function findHeaderIndex(records) {
  let best = 0;
  let bestScore = -999;
  const limit = Math.min(records.length, 20);
  for (let i = 0; i < limit; i += 1) {
    const score = headerScore(records[i]);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

function uniqueName(name, used) {
  const base = cellText(name);
  const count = (used.get(base) || 0) + 1;
  used.set(base, count);
  return count === 1 ? base : `${base} (${count})`;
}

function recordsToTable(records, delimiter) {
  if (!records.length) return { headers: [], rows: [], delimiter };
  const headerIndex = findHeaderIndex(records);
  const headerRow = records[headerIndex] || [];
  const used = new Map();
  const colIndexes = [];
  const headers = [];
  headerRow.forEach((raw, index) => {
    const name = cellText(raw);
    if (!name) return;
    if (/^kolom_\d+$/i.test(name)) return;
    colIndexes.push(index);
    headers.push(uniqueName(name, used));
  });
  if (!headers.length) return { headers: [], rows: [], delimiter };
  const rows = [];
  for (let i = headerIndex + 1; i < records.length; i += 1) {
    const cells = records[i] || [];
    const row = {};
    let empty = true;
    headers.forEach((header, pos) => {
      const value = cellText(cells[colIndexes[pos]]);
      row[header] = value;
      if (value) empty = false;
    });
    if (empty) continue;
    if (headerScore(cells) >= 25) continue;
    rows.push(row);
  }
  return { headers, rows, delimiter, headerIndex };
}

function parseHtmlTable(text) {
  if (!/<table/i.test(text)) return null;
  const doc = new DOMParser().parseFromString(text, "text/html");
  const table = doc.querySelector("table");
  if (!table) return null;
  const rows = [...table.querySelectorAll("tr")].map((tr) =>
    [...tr.querySelectorAll("th,td")].map((cell) => cell.textContent.trim())
  ).filter((row) => row.some(Boolean));
  if (rows.length < 2) return null;
  return recordsToTable(rows, ",");
}

function parseCsvBest(text) {
  const html = parseHtmlTable(text);
  if (html?.rows.length) return html;
  const src = stripBomAndSep(text);
  if (!src.trim()) return { headers: [], rows: [], delimiter: "," };
  const candidates = [",", ";", "\t", "|"];
  let best = null;
  for (const delim of candidates) {
    const table = recordsToTable(parseRecords(src, delim), delim);
    const score = table.headers.length * 1000 + table.rows.length;
    if (!best || score > best.score) best = { table, score };
  }
  return best?.table || { headers: [], rows: [], delimiter: "," };
}

function parseXlsx(buffer) {
  if (typeof window.XLSX?.read !== "function") return null;
  const workbook = window.XLSX.read(buffer, { type: "array", raw: false });
  const name = workbook.SheetNames?.[0];
  if (!name) return null;
  const sheet = workbook.Sheets[name];
  const matrix = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
  const records = matrix
    .map((row) => (Array.isArray(row) ? row.map((cell) => (cell == null ? "" : String(cell).trim())) : []))
    .filter((row) => row.some(Boolean));
  return recordsToTable(records, ",");
}

export function parseCsvTable(text) {
  return parseCsvBest(text);
}

export async function importTableFromFile(file) {
  const buffer = await readAsArrayBuffer(file);
  const bytes = new Uint8Array(buffer);
  const name = String(file.name || "").toLowerCase();
  if (isZip(bytes) || name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const excel = parseXlsx(bytes);
    if (excel?.rows.length) return excel;
  }
  const text = decodeBytes(bytes);
  return parseCsvBest(text);
}

function escapeCell(value) {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function tableToCsv(headers, rows) {
  const cols = headers.length ? headers : Object.keys(rows[0] || {});
  const lines = [cols.join(",")];
  for (const row of rows) {
    lines.push(cols.map((col) => escapeCell(row[col])).join(","));
  }
  return lines.join("\r\n");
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

export { splitCsvLine };
