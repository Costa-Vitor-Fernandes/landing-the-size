import type { MeasurementTableBody } from "./repo";
import {
  MAX_TABLE_COLUMNS,
  MAX_TABLE_SIZES,
  parseMeasurementValue,
  validateTableInput,
  type TableInput,
  type ValidationResult,
} from "./validation";

const SIZE_HEADER = new Set(["tamanho", "tamanhos", "size", "sizes", "medida", "medidas"]);
const NOISE = new Set([
  "tabela de medidas",
  "tabela de tamanhos",
  "guia de tamanhos",
  "medidas em cm",
  "medidas centimetros",
  "medidas em centimetros",
]);

function normalizeLine(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/(\d)\s*,\s*(\d)/g, "$1.$2")
    .replace(/(\d)\s*(?:cm|centimetros?)\b/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanCell(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/^[|;:\s]+/, "")
    .replace(/[|;:\s]+$/, "")
    .trim();
}

function splitRow(line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed) return [];
  if (trimmed.includes("|")) return trimmed.split("|").map(cleanCell).filter(Boolean);
  if (trimmed.includes(";")) return trimmed.split(";").map(cleanCell).filter(Boolean);
  if (trimmed.includes("\t")) return trimmed.split("\t").map(cleanCell).filter(Boolean);
  if (/\s{2,}/.test(trimmed)) return trimmed.split(/\s{2,}/).map(cleanCell).filter(Boolean);
  return trimmed.split(/\s+/).map(cleanCell).filter(Boolean);
}

function isSizeLabel(value: string): boolean {
  const normalized = normalizeLine(value);
  return (
    /^(pp|p|m|g|gg|xg|eg|xgg|xxl|xs|s|l|xl|2xl|3xl|4xl|5xl|unico|u|\d{2,3})$/.test(
      normalized
    ) || /^\d{2}\/\d{2}$/.test(normalized)
  );
}

function isMeasurementValue(value: string): boolean {
  const parsed = parseMeasurementValue(value);
  return parsed.ok && parsed.value.value !== null;
}

function rowsFromText(text: string): string[][] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map(cleanCell)
    .filter((line) => {
      const normalized = normalizeLine(line);
      return normalized.length > 0 && !NOISE.has(normalized);
    })
    .map(splitRow)
    .filter((row) => row.length > 0);
}

function tableFromRowsAsColumns(rows: string[][]): MeasurementTableBody | null {
  for (let headerIndex = 0; headerIndex < Math.min(rows.length, 6); headerIndex += 1) {
    const header = rows[headerIndex];
    const first = normalizeLine(header[0] || "");
    const labels = first && SIZE_HEADER.has(first) ? header.slice(1) : header;
    if (labels.length < 2 || !labels.every(isSizeLabel)) continue;

    const dataRows = rows.slice(headerIndex + 1);
    const columns: string[] = [];
    const matrix: string[][] = [];

    for (const row of dataRows) {
      if (row.length < 2) continue;
      const name = cleanCell(row[0]);
      const values = row.slice(1);
      if (!name || isSizeLabel(name) || SIZE_HEADER.has(normalizeLine(name))) continue;
      if (!values.some(isMeasurementValue)) continue;
      columns.push(name);
      matrix.push(labels.map((_, index) => values[index] || ""));
      if (columns.length > MAX_TABLE_COLUMNS) return null;
    }

    if (columns.length === 0) continue;
    if (labels.length > MAX_TABLE_SIZES) return null;

    const sizes = labels.map((label, sizeIndex) => ({
      name: label.toUpperCase(),
      values: matrix.map((row) => row[sizeIndex] || ""),
    }));

    return { columns, sizes };
  }
  return null;
}

function tableFromRowsAsSizes(rows: string[][]): MeasurementTableBody | null {
  let headerIndex = -1;
  let columns: string[] = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const first = normalizeLine(row[0] || "");
    if (row.length >= 2 && SIZE_HEADER.has(first)) {
      headerIndex = index;
      columns = row.slice(1).map(cleanCell);
      break;
    }
  }

  if (headerIndex === -1) {
    const first = rows[0];
    if (!first || first.length < 2) return null;
    headerIndex = 0;
    columns = first.slice(1).map(cleanCell);
  }

  const sizes = [];
  for (let index = headerIndex + 1; index < rows.length; index += 1) {
    const row = rows[index];
    if (row.length < 2) continue;
    const label = cleanCell(row[0]);
    if (!isSizeLabel(label)) continue;
    const values = columns.map((_, columnIndex) => row[columnIndex + 1] || "");
    if (!values.some(isMeasurementValue)) continue;
    sizes.push({ name: label.toUpperCase(), values });
    if (sizes.length > MAX_TABLE_SIZES) return null;
  }

  if (sizes.length === 0) return null;
  return { columns, sizes };
}

/**
 * Converte texto de CSV/PDF/OCR numa tabela. Aceita tamanhos em linhas
 * (mais comum em CSV) ou tamanhos em colunas (comum em PDF).
 */
export function parseMeasurementText(
  text: string,
  category: string
): ValidationResult<TableInput> {
  if (!text || text.trim().length < 4) {
    return { ok: false, error: "O arquivo não contém texto suficiente para ler a tabela." };
  }

  const rows = rowsFromText(text);
  if (rows.length < 2) {
    return { ok: false, error: "Não encontrei linhas de cabeçalho e tamanhos no arquivo." };
  }

  const body = tableFromRowsAsColumns(rows) || tableFromRowsAsSizes(rows);
  if (!body) {
    return {
      ok: false,
      error: "Não consegui identificar a tabela. Envie um CSV com o tamanho na primeira coluna ou revise o texto extraído.",
    };
  }

  return validateTableInput({
    name: category || "Tabela importada",
    category: category || "Personalizado",
    columns: body.columns,
    sizes: body.sizes,
  });
}
