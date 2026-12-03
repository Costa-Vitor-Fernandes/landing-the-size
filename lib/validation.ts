import type { MeasurementTableBody } from "./repo";

export const MEASUREMENT_TEMPLATES: Record<string, string[]> = {
  "Blusa / Camiseta": ["Busto", "Cintura", "Quadril", "Comprimento"],
  Calça: ["Cintura", "Quadril", "Comprimento", "Coxa"],
  Vestido: ["Busto", "Cintura", "Quadril", "Comprimento"],
  Saia: ["Cintura", "Quadril", "Comprimento"],
  Short: ["Cintura", "Quadril", "Comprimento"],
  "Jaqueta / Casaco": ["Busto", "Cintura", "Ombro", "Comprimento"],
  Personalizado: [],
};

export const MAX_TABLE_COLUMNS = 12;
export const MAX_TABLE_SIZES = 30;

export function isValidEmail(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const email = value.trim();
  if (email.length < 5 || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (clean.length === 0 || clean.length > maxLength) return null;
  return clean;
}

export function cleanStoreUrl(value: unknown): string | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  let raw = value.trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    if (!url.hostname.includes(".")) return undefined;
    return url.toString().replace(/\/$/, "");
  } catch {
    return undefined;
  }
}

export interface TableInput {
  name: string;
  category: string;
  body: MeasurementTableBody;
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function validateTableInput(payload: unknown): ValidationResult<TableInput> {
  if (!payload || typeof payload !== "object") {
    return { ok: false, error: "Dados inválidos." };
  }
  const data = payload as Record<string, unknown>;
  const name = cleanText(data.name, 80);
  const category = cleanText(data.category, 40);
  if (!name || name.length < 2) return { ok: false, error: "Informe um nome para a tabela." };
  if (!category) return { ok: false, error: "Informe a categoria da tabela." };

  if (!Array.isArray(data.columns) || !Array.isArray(data.sizes)) {
    return { ok: false, error: "Formato da tabela inválido." };
  }
  if (data.columns.length < 1 || data.columns.length > MAX_TABLE_COLUMNS) {
    return { ok: false, error: `Use entre 1 e ${MAX_TABLE_COLUMNS} colunas de medidas.` };
  }
  if (data.sizes.length < 1 || data.sizes.length > MAX_TABLE_SIZES) {
    return { ok: false, error: `Use entre 1 e ${MAX_TABLE_SIZES} tamanhos.` };
  }

  const columns: string[] = [];
  const seenColumns = new Set<string>();
  for (const column of data.columns) {
    const clean = cleanText(column, 30);
    if (!clean) return { ok: false, error: "Nome de medida inválido." };
    const key = clean.toLowerCase();
    if (seenColumns.has(key)) return { ok: false, error: `Medida duplicada: ${clean}.` };
    seenColumns.add(key);
    columns.push(clean);
  }

  const sizes: { name: string; values: string[] }[] = [];
  const seenSizes = new Set<string>();
  let hasValue = false;

  for (const size of data.sizes) {
    if (!size || typeof size !== "object") {
      return { ok: false, error: "Tamanho inválido." };
    }
    const item = size as Record<string, unknown>;
    const sizeName = cleanText(item.name, 12);
    if (!sizeName) return { ok: false, error: "Informe o nome de cada tamanho." };
    const sizeKey = sizeName.toLowerCase();
    if (seenSizes.has(sizeKey)) return { ok: false, error: `Tamanho duplicado: ${sizeName}.` };
    seenSizes.add(sizeKey);

    if (!Array.isArray(item.values) || item.values.length !== columns.length) {
      return { ok: false, error: `A linha ${sizeName} não tem todas as medidas.` };
    }

    const values = item.values.map((value) => {
      if (typeof value !== "string" && typeof value !== "number") return "";
      const clean = String(value).replace(",", ".").trim();
      return clean.slice(0, 12);
    });
    if (values.some((value) => value.length > 0)) hasValue = true;
    sizes.push({ name: sizeName, values });
  }

  if (!hasValue) {
    return { ok: false, error: "Preencha pelo menos uma medida em cm." };
  }

  return { ok: true, value: { name, category, body: { columns, sizes } } };
}

/**
 * Aceita CSV simples no formato:
 * Tamanho;Busto;Cintura;Quadril;Comprimento
 * P;88;70;96;60
 */
export function parseMeasurementCsv(
  csv: string,
  category: string
): ValidationResult<TableInput> {
  const lines = csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { ok: false, error: "Cole o cabeçalho e pelo menos uma linha de tamanhos." };
  }

  const separator = lines[0].includes(";") ? ";" : lines[0].includes("\t") ? "\t" : ",";
  const columns = lines[0].split(separator).map((value) => value.trim());
  const sizeLabel = columns.shift();
  if (!sizeLabel) return { ok: false, error: "A primeira coluna deve ser o tamanho." };

  const sizes = lines.slice(1).map((line) => {
    const cells = line.split(separator).map((value) => value.trim());
    return { name: cells.shift() || "", values: cells };
  });

  return validateTableInput({
    name: category || "Tabela de medidas",
    category: category || "Personalizado",
    columns,
    sizes,
  });
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
