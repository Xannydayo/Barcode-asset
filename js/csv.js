export async function readSpreadsheetFile(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(buffer);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(buffer);
  }
  return new TextDecoder("utf-8").decode(buffer);
}

function detectDelimiter(text) {
  const sample = text.split(/\r?\n/).slice(0, 8).join("\n");
  const candidates = [",", ";", "\t", "|"];
  let best = ",";
  let bestScore = -1;
  for (const delim of candidates) {
    const counts = sample.split(/\r?\n/).map((line) => splitCsvLine(line, delim).length);
    const header = counts[0] || 0;
    if (header < 2) continue;
    const consistent = counts.filter((n) => n === header).length;
    const score = header * 10 + consistent;
    if (score > bestScore) {
      best = delim;
      bestScore = score;
    }
  }
  return best;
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
  const src = String(text).replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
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

function uniqueHeaders(headers) {
  const used = new Map();
  return headers.map((raw, index) => {
    const base = String(raw || "").replace(/^\uFEFF/, "").trim() || `kolom_${index + 1}`;
    const count = (used.get(base) || 0) + 1;
    used.set(base, count);
    return count === 1 ? base : `${base}_${count}`;
  });
}

export function parseCsvTable(text) {
  const raw = String(text || "").replace(/^\uFEFF/, "");
  if (!raw.trim()) return { headers: [], rows: [], delimiter: "," };
  const delimiter = detectDelimiter(raw);
  const records = parseRecords(raw, delimiter);
  if (!records.length) return { headers: [], rows: [], delimiter };
  const headers = uniqueHeaders(records[0]);
  const rows = [];
  for (let i = 1; i < records.length; i += 1) {
    const cells = records[i];
    const row = {};
    let empty = true;
    headers.forEach((header, index) => {
      const value = cells[index] == null ? "" : String(cells[index]).trim();
      row[header] = value;
      if (value) empty = false;
    });
    if (!empty) rows.push(row);
  }
  return { headers, rows, delimiter };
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
