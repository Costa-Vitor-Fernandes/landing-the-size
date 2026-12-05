import type {
  MeasurementKind,
  MeasurementTableBody,
  MeasurementValue,
} from "./repo";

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

export interface ParsedMeasurement {
  value: MeasurementValue | null;
  display: string;
}

const NUM = "(\\d+(?:\\.\\d+)?)";

function formatNumber(value: number): string {
  return Number.isInteger(value)
    ? String(value)
    : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function displayMeasurementValue(value: MeasurementValue | null): string {
  if (!value) return "";
  if (value.kind === "fixed") return formatNumber(value.value || 0);
  const min = value.min ?? null;
  const max = value.max ?? null;
  if (min !== null && max !== null) return `${formatNumber(min)}-${formatNumber(max)}`;
  if (min !== null) return `${formatNumber(min)}+`;
  if (max !== null) return `até ${formatNumber(max)}`;
  return "";
}

/**
 * Aceita valor fixo ("80"), faixa ("75-80", "75 a 80") e limites abertos
 * ("até 80", "80+"). O app recebe sempre a versão estruturada.
 */
export function parseMeasurementValue(raw: unknown): ValidationResult<ParsedMeasurement> {
  const original = String(raw ?? "").trim();
  if (!original) return { ok: true, value: { value: null, display: "" } };

  const text = original
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/(\d)\s*,\s*(\d)/g, "$1.$2")
    .replace(/\s*(?:cm|centimetros?)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

  let min: number | null = null;
  let max: number | null = null;

  let match = text.match(new RegExp(`^${NUM}\\s*(?:-|~|a|ate|to)\\s*${NUM}$`, "i"));
  if (match) {
    min = Number(match[1]);
    max = Number(match[2]);
  } else {
    match = text.match(new RegExp(`^(?:ate|<=?|menor que|max(?:imo)?)\\s*${NUM}$`, "i"));
    if (match) {
      max = Number(match[1]);
    } else {
      match = text.match(new RegExp(`^${NUM}\\s*(?:\\+|>=?|ou mais|mais)$`, "i"));
      if (match) {
        min = Number(match[1]);
      } else {
        match = text.match(new RegExp(`^${NUM}$`));
        if (match) {
          const value = Number(match[1]);
          return {
            ok: true,
            value: {
              value: { kind: "fixed", value },
              display: displayMeasurementValue({ kind: "fixed", value }),
            },
          };
        }
      }
    }
  }

  if (min === null && max === null) {
    return {
      ok: false,
      error: `Medida inválida "${original}". Use 80, 75-80, até 80 ou 80+.`,
    };
  }
  if (min !== null && max !== null && min > max) {
    [min, max] = [max, min];
  }
  if (min !== null && max !== null && min === max) {
    return {
      ok: true,
      value: {
        value: { kind: "fixed", value: min },
        display: displayMeasurementValue({ kind: "fixed", value: min }),
      },
    };
  }

  const value: MeasurementValue = { kind: "range", min, max };
  return { ok: true, value: { value, display: displayMeasurementValue(value) } };
}

export function inferColumnModes(
  columns: string[],
  sizes: Array<{ measures?: (MeasurementValue | null)[]; values?: string[] }>
): Record<string, MeasurementKind> {
  const modes: Record<string, MeasurementKind> = {};
  columns.forEach((column, index) => {
    let range = false;
    for (const size of sizes) {
      const raw = size.values?.[index];
      const parsed = raw ? parseMeasurementValue(raw) : null;
      const value =
        size.measures?.[index] ?? (parsed && parsed.ok ? parsed.value.value : null) ?? null;
      if (value?.kind === "range") range = true;
    }
    modes[column] = range ? "range" : "fixed";
  });
  return modes;
}

export function normalizeTableBody(body: MeasurementTableBody | null | undefined): MeasurementTableBody {
  const columns = Array.isArray(body?.columns)
    ? body.columns.map((column) => String(column)).filter(Boolean)
    : [];

  const sizes = Array.isArray(body?.sizes)
    ? body.sizes.map((size) => {
        const values = Array.isArray(size.values) ? size.values.map((value) => String(value)) : [];
        const measures =
          Array.isArray(size.measures) && size.measures.length === columns.length
            ? size.measures
            : columns.map((_, index) => {
                const parsed = parseMeasurementValue(values[index]);
                return parsed.ok ? parsed.value.value : null;
              });
        return {
          name: String(size.name || ""),
          values: measures.map((measure, index) =>
            measure ? displayMeasurementValue(measure) : values[index] || ""
          ),
          measures,
        };
      })
    : [];

  const modes =
    body?.columnModes && typeof body.columnModes === "object"
      ? Object.fromEntries(
          columns
            .map((column) => [column, body.columnModes?.[column]])
            .filter((entry): entry is [string, MeasurementKind] =>
              entry[1] === "fixed" || entry[1] === "range"
            )
        )
      : inferColumnModes(columns, sizes);

  return { version: 2, unit: "cm", columns, sizes, columnModes: modes };
}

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

  const sizes: {
    name: string;
    values: string[];
    measures: (MeasurementValue | null)[];
  }[] = [];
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

    const values: string[] = [];
    const measures: (MeasurementValue | null)[] = [];
    for (let index = 0; index < item.values.length; index += 1) {
      const parsed = parseMeasurementValue(item.values[index]);
      if (!parsed.ok) {
        return {
          ok: false,
          error: `Medida inválida em ${sizeName} / ${columns[index]}: ${parsed.error}`,
        };
      }
      values.push(parsed.value.display);
      measures.push(parsed.value.value);
      if (parsed.value.value) hasValue = true;
    }
    sizes.push({ name: sizeName, values, measures });
  }

  if (!hasValue) {
    return { ok: false, error: "Preencha pelo menos uma medida em cm." };
  }

  const providedModes =
    data.columnModes && typeof data.columnModes === "object"
      ? (data.columnModes as Record<string, unknown>)
      : null;
  const inferredModes = inferColumnModes(columns, sizes);
  const columnModes: Record<string, MeasurementKind> = {};
  for (const column of columns) {
    const mode = providedModes?.[column];
    columnModes[column] = mode === "range" || mode === "fixed" ? mode : inferredModes[column];
  }

  return {
    ok: true,
    value: {
      name,
      category,
      body: { version: 2, unit: "cm", columns, sizes, columnModes },
    },
  };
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
