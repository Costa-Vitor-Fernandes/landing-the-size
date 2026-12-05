import { useMemo, useRef, useState } from "react";
import { Icon } from "./Icons";
import type { MeasurementKind, MeasurementTable, MeasurementTableBody } from "@/lib/repo";
import {
  MEASUREMENT_TEMPLATES,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_SIZES,
  inferColumnModes,
} from "@/lib/validation";

type SizeRow = { name: string; values: string[] };

function emptySizes(columnCount: number): SizeRow[] {
  return ["P", "M", "G"].map((name) => ({
    name,
    values: Array.from({ length: columnCount }, () => ""),
  }));
}

function fromBody(body: MeasurementTableBody): {
  columns: string[];
  sizes: SizeRow[];
  modes: MeasurementKind[];
} {
  const columns = body.columns.length
    ? body.columns
    : MEASUREMENT_TEMPLATES["Blusa / Camiseta"];
  const sizes = body.sizes.length
    ? body.sizes.map((size) => ({ name: size.name, values: [...size.values] }))
    : emptySizes(columns.length);
  const inferred = inferColumnModes(columns, body.sizes);
  return {
    columns,
    sizes,
    modes: columns.map((column) => body.columnModes?.[column] || inferred[column] || "fixed"),
  };
}

export function MeasurementEditor({
  initial,
  onSaved,
  onCancel,
}: {
  initial?: MeasurementTable | null;
  onSaved: (table: MeasurementTable) => void;
  onCancel: () => void;
}) {
  const start = useMemo(
    () =>
      initial
        ? fromBody(initial)
        : {
            columns: [...MEASUREMENT_TEMPLATES["Blusa / Camiseta"]],
            sizes: emptySizes(MEASUREMENT_TEMPLATES["Blusa / Camiseta"].length),
            modes: MEASUREMENT_TEMPLATES["Blusa / Camiseta"].map(
              () => "fixed" as MeasurementKind
            ),
          },
    [initial]
  );

  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "Blusa / Camiseta");
  const [columns, setColumns] = useState<string[]>(start.columns);
  const [sizes, setSizes] = useState<SizeRow[]>(start.sizes);
  const [modes, setModes] = useState<MeasurementKind[]>(start.modes);
  const [csv, setCsv] = useState("");
  const [showCsv, setShowCsv] = useState(false);
  const [error, setError] = useState("");
  const [importNotice, setImportNotice] = useState("");
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const categories = Object.keys(MEASUREMENT_TEMPLATES);

  function applyTemplate(nextCategory: string) {
    const template = MEASUREMENT_TEMPLATES[nextCategory] || [];
    setCategory(nextCategory);
    if (template.length === 0) return;
    const currentModes = Object.fromEntries(
      columns.map((column, index) => [column, modes[index] || "fixed"])
    );
    setColumns(template);
    setModes(template.map((column) => currentModes[column] || "fixed"));
    setSizes((current) =>
      (current.length ? current : emptySizes(template.length)).map((size) => ({
        name: size.name,
        values: template.map((_, index) => size.values[index] ?? ""),
      }))
    );
  }

  function updateColumn(index: number, value: string) {
    setColumns((current) => current.map((column, i) => (i === index ? value : column)));
  }

  function addColumn() {
    if (columns.length >= MAX_TABLE_COLUMNS) return;
    setColumns((current) => [...current, ""]);
    setModes((current) => [...current, "fixed"]);
    setSizes((current) => current.map((size) => ({ ...size, values: [...size.values, ""] })));
  }

  function removeColumn(index: number) {
    if (columns.length <= 1) return;
    setColumns((current) => current.filter((_, i) => i !== index));
    setModes((current) => current.filter((_, i) => i !== index));
    setSizes((current) =>
      current.map((size) => ({ ...size, values: size.values.filter((_, i) => i !== index) }))
    );
  }

  function updateSizeName(index: number, value: string) {
    setSizes((current) => current.map((size, i) => (i === index ? { ...size, name: value } : size)));
  }

  function updateValue(sizeIndex: number, columnIndex: number, value: string) {
    setSizes((current) =>
      current.map((size, i) =>
        i === sizeIndex
          ? { ...size, values: size.values.map((cell, j) => (j === columnIndex ? value : cell)) }
          : size
      )
    );
  }

  function addSize() {
    if (sizes.length >= MAX_TABLE_SIZES) return;
    setSizes((current) => [...current, { name: "", values: columns.map(() => "") }]);
  }

  function removeSize(index: number) {
    if (sizes.length <= 1) return;
    setSizes((current) => current.filter((_, i) => i !== index));
  }

  function importCsv() {
    setError("");
    const lines = csv
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setError("Cole o cabeçalho e pelo menos uma linha de tamanhos.");
      return;
    }
    const separator = lines[0].includes(";") ? ";" : lines[0].includes("\t") ? "\t" : ",";
    const header = lines[0].split(separator).map((cell) => cell.trim());
    header.shift();
    const parsedSizes = lines.slice(1).map((line) => {
      const cells = line.split(separator).map((cell) => cell.trim());
      return { name: cells.shift() || "", values: cells };
    });
    if (header.length === 0) {
      setError("Inclua pelo menos uma coluna de medida depois do tamanho.");
      return;
    }
    setColumns(header);
    setSizes(parsedSizes.map((size) => ({ name: size.name, values: header.map((_, i) => size.values[i] ?? "") })));
    setModes(header.map((_, index) => {
      const hasRange = parsedSizes.some((size) => /[-–—~]|\ba\b|até|ate/i.test(size.values[index] || ""));
      return hasRange ? "range" : "fixed";
    }));
    setShowCsv(false);
  }

  function applyImportedBody(body: MeasurementTableBody, filename: string) {
    const nextColumns = body.columns.length ? body.columns : columns;
    setColumns(nextColumns);
    setSizes(
      body.sizes.length
        ? body.sizes.map((size) => ({ name: size.name, values: [...size.values] }))
        : sizes
    );
    setModes(nextColumns.map((column) => body.columnModes?.[column] || "fixed"));
    if (!name.trim()) setName(filename.replace(/\.[^.]+$/, "").slice(0, 80));
    setImportNotice(
      `${body.sizes.length} ${body.sizes.length === 1 ? "tamanho" : "tamanhos"} e ${
        body.columns.length
      } ${body.columns.length === 1 ? "medida" : "medidas"} importados. Revise antes de salvar.`
    );
  }

  function loadTesseract(): Promise<any> {
    const win = window as typeof window & {
      Tesseract?: any;
      __usizeTesseractPromise?: Promise<any>;
    };
    if (win.Tesseract) return Promise.resolve(win.Tesseract);
    if (win.__usizeTesseractPromise) return win.__usizeTesseractPromise;

    win.__usizeTesseractPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
      script.async = true;
      script.onload = () => resolve(win.Tesseract);
      script.onerror = () =>
        reject(new Error("Não foi possível carregar o OCR. Use CSV/PDF ou cole o texto."));
      document.head.appendChild(script);
    });
    return win.__usizeTesseractPromise;
  }

  async function fileToBase64(file: File): Promise<string> {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    const chunk = 0x8000;
    for (let index = 0; index < bytes.length; index += chunk) {
      const slice = bytes.subarray(index, index + chunk);
      for (let offset = 0; offset < slice.length; offset += 1) {
        binary += String.fromCharCode(slice[offset]);
      }
    }
    return btoa(binary);
  }

  async function importFile(file: File) {
    if (file.size > 8 * 1024 * 1024) {
      setError("Arquivo muito grande. Use até 8 MB.");
      return;
    }

    setImporting(true);
    setError("");
    setImportNotice("Lendo arquivo…");
    try {
      let payload: {
        kind: "csv" | "text" | "pdf";
        text?: string;
        dataBase64?: string;
        category: string;
      };

      if (file.type.startsWith("image/")) {
        setImportNotice("Lendo imagem com OCR… isso pode levar alguns segundos.");
        const Tesseract = await loadTesseract();
        const worker = await Tesseract.createWorker("por+eng", 1, {
          logger: (message: { status?: string; progress?: number }) => {
            if (message.status === "recognizing text") {
              setImportNotice(`Lendo imagem… ${Math.round((message.progress || 0) * 100)}%`);
            }
          },
        });
        try {
          const result = await worker.recognize(file);
          payload = { kind: "text", text: result.data.text, category };
        } finally {
          await worker.terminate();
        }
      } else if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
        setImportNotice("Extraindo texto do PDF…");
        payload = { kind: "pdf", dataBase64: await fileToBase64(file), category };
      } else {
        payload = { kind: "csv", text: await file.text(), category };
      }

      const response = await fetch("/api/import/table", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as {
        body?: MeasurementTableBody;
        error?: string;
      };
      if (!response.ok || !data.body) {
        setError(data.error || "Não foi possível importar o arquivo.");
        setImportNotice("");
        return;
      }
      applyImportedBody(data.body, file.name);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Falha ao importar o arquivo.");
      setImportNotice("");
    } finally {
      setImporting(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const columnModes = Object.fromEntries(
        columns.map((column, index) => [column, modes[index] || "fixed"])
      );
      const response = await fetch(initial ? `/api/tables/${initial.id}` : "/api/tables", {
        method: initial ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, category, columns, sizes, columnModes }),
      });
      const data = (await response.json()) as { table?: MeasurementTable; error?: string };
      if (!response.ok || !data.table) {
        setError(data.error || "Não foi possível salvar a tabela.");
        return;
      }
      onSaved(data.table);
    } catch {
      setError("Falha de conexão. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[22px] border border-ink/12 bg-white p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold">
          {initial ? "Editar tabela" : "Nova tabela de medidas"}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink/45 hover:text-ink"
        >
          <Icon name="close" className="h-3.5 w-3.5" />
          Fechar
        </button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="table-name" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink/45">
            Nome da tabela
          </label>
          <input
            id="table-name"
            type="text"
            required
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex.: Camisetas verão 2027"
            className="min-h-[46px] w-full rounded-xl border border-ink/15 bg-cream/30 px-3.5 text-sm outline-none focus:border-ink focus:bg-white"
          />
        </div>
        <div>
          <label htmlFor="table-category" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-ink/45">
            Categoria
          </label>
          <select
            id="table-category"
            value={category}
            onChange={(event) => applyTemplate(event.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-ink/15 bg-cream/30 px-3.5 text-sm outline-none focus:border-ink focus:bg-white"
          >
            {categories.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-ink/40">Modelo:</span>
        {["Blusa / Camiseta", "Calça", "Vestido", "Saia"].map((template) => (
          <button
            key={template}
            type="button"
            onClick={() => applyTemplate(template)}
            className="rounded-full border border-ink/12 bg-cream/40 px-2.5 py-1 text-[11px] font-semibold text-ink/60 transition hover:border-ink/30 hover:text-ink"
          >
            {template}
          </button>
        ))}
      </div>

      <div className="mt-5 overflow-x-auto rounded-xl border border-ink/10">
        <table className="w-full min-w-[540px] border-collapse text-sm">
          <thead>
            <tr className="bg-cream/60">
              <th className="w-28 border-b border-ink/10 p-2 text-left text-[11px] font-bold uppercase tracking-wider text-ink/45">
                Tamanho
              </th>
              {columns.map((column, index) => (
                <th key={index} className="border-b border-l border-ink/10 p-1.5">
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      required
                      maxLength={30}
                      value={column}
                      onChange={(event) => updateColumn(index, event.target.value)}
                      placeholder="Medida"
                      aria-label={`Nome da medida ${index + 1}`}
                      className="min-h-[34px] w-full min-w-[92px] rounded-md bg-transparent px-1.5 text-xs font-semibold outline-none focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => removeColumn(index)}
                      disabled={columns.length <= 1}
                      className="grid h-6 w-6 shrink-0 place-items-center rounded text-ink/25 hover:bg-coral/10 hover:text-coral disabled:opacity-30"
                      aria-label={`Remover medida ${column || index + 1}`}
                    >
                      <Icon name="close" className="h-3 w-3" />
                    </button>
                  </div>
                  <select
                    value={modes[index] || "fixed"}
                    onChange={(event) =>
                      setModes((current) =>
                        current.map((mode, i) =>
                          i === index ? (event.target.value as MeasurementKind) : mode
                        )
                      )
                    }
                    aria-label={`Formato de ${column || "medida"}`}
                    className="mt-1 w-full rounded-md border border-ink/8 bg-white/70 px-1 py-0.5 text-[10px] font-semibold text-ink/45 outline-none focus:border-ink/30"
                  >
                    <option value="fixed">Valor fixo</option>
                    <option value="range">Faixa / limiar</option>
                  </select>
                </th>
              ))}
              <th className="w-9 border-b border-l border-ink/10" />
            </tr>
          </thead>
          <tbody>
            {sizes.map((size, sizeIndex) => (
              <tr key={sizeIndex} className="odd:bg-white even:bg-cream/20">
                <td className="border-b border-ink/8 p-1.5">
                  <input
                    type="text"
                    required
                    maxLength={12}
                    value={size.name}
                    onChange={(event) => updateSizeName(sizeIndex, event.target.value)}
                    placeholder="P"
                    aria-label={`Tamanho da linha ${sizeIndex + 1}`}
                    className="min-h-[38px] w-full rounded-md border border-ink/10 bg-white px-2 text-center text-sm font-bold outline-none focus:border-ink"
                  />
                </td>
                {columns.map((column, columnIndex) => (
                  <td key={columnIndex} className="border-b border-l border-ink/8 p-1.5">
                    <input
                      type="text"
                      inputMode={modes[columnIndex] === "range" ? "text" : "decimal"}
                      maxLength={12}
                      value={size.values[columnIndex] ?? ""}
                      onChange={(event) => updateValue(sizeIndex, columnIndex, event.target.value)}
                      placeholder={modes[columnIndex] === "range" ? "75-80" : "cm"}
                      title={
                        modes[columnIndex] === "range"
                          ? "Aceita 75-80, até 80 ou 80+"
                          : "Aceita 80 ou 75-80"
                      }
                      aria-label={`${column || "Medida"} do tamanho ${size.name || sizeIndex + 1}`}
                      className="min-h-[38px] w-full rounded-md border border-transparent bg-transparent px-2 text-center text-sm outline-none transition focus:border-ink/20 focus:bg-white"
                    />
                  </td>
                ))}
                <td className="border-b border-l border-ink/8 p-1">
                  <button
                    type="button"
                    onClick={() => removeSize(sizeIndex)}
                    disabled={sizes.length <= 1}
                    className="grid h-7 w-7 place-items-center rounded text-ink/25 hover:bg-coral/10 hover:text-coral disabled:opacity-30"
                    aria-label={`Remover tamanho ${size.name || sizeIndex + 1}`}
                  >
                    <Icon name="trash" className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-2 text-[11px] leading-5 text-ink/40">
        Cada medida aceita um valor fixo (<strong className="text-ink/60">80</strong>) ou um
        limiar (<strong className="text-ink/60">75-80</strong>,{" "}
        <strong className="text-ink/60">até 80</strong>,{" "}
        <strong className="text-ink/60">80+</strong>). O app recebe os dois formatos
        normalizados.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={addSize}
          disabled={sizes.length >= MAX_TABLE_SIZES}
          className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink/65 hover:border-ink/35 hover:text-ink disabled:opacity-40"
        >
          <Icon name="plus" className="h-3.5 w-3.5" />
          Adicionar tamanho
        </button>
        <button
          type="button"
          onClick={addColumn}
          disabled={columns.length >= MAX_TABLE_COLUMNS}
          className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink/65 hover:border-ink/35 hover:text-ink disabled:opacity-40"
        >
          <Icon name="plus" className="h-3.5 w-3.5" />
          Adicionar medida
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt,.pdf,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void importFile(file);
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink/65 hover:border-ink/35 hover:text-ink disabled:opacity-40"
        >
          {importing ? (
            <Icon name="loader" className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Icon name="upload" className="h-3.5 w-3.5" />
          )}
          {importing ? "Importando…" : "Importar arquivo"}
        </button>
        <button
          type="button"
          onClick={() => setShowCsv((value) => !value)}
          className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-ink/45 underline decoration-ink/20 underline-offset-2 hover:text-ink"
        >
          <Icon name="upload" className="h-3.5 w-3.5" />
          Colar CSV
        </button>
      </div>

      {showCsv ? (
        <div className="mt-4 rounded-xl border border-ink/10 bg-cream/40 p-4">
          <label htmlFor="csv" className="text-xs font-semibold text-ink/60">
            Cole o CSV com o tamanho na primeira coluna:
          </label>
          <textarea
            id="csv"
            rows={5}
            value={csv}
            onChange={(event) => setCsv(event.target.value)}
            placeholder={"Tamanho;Busto;Cintura;Quadril;Comprimento\nP;88;70;96;60\nM;94;76;102;62"}
            className="mt-2 w-full rounded-lg border border-ink/15 bg-white p-3 font-mono text-xs outline-none focus:border-ink"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={importCsv}
              className="rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-cream"
            >
              Importar
            </button>
            <button
              type="button"
              onClick={() => setCsv("")}
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-ink/45 hover:text-ink"
            >
              Limpar
            </button>
          </div>
        </div>
      ) : null}

      {importNotice ? (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-moss/10 p-3 text-sm text-moss">
          <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" />
          {importNotice}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-coral/10 p-3 text-sm text-[#8f2f19]">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold text-ink/55 hover:bg-ink/5"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-bold text-cream transition hover:-translate-y-0.5 disabled:opacity-50"
        >
          {saving ? <Icon name="loader" className="h-4 w-4 animate-spin" /> : <Icon name="check" className="h-4 w-4" />}
          {saving ? "Salvando…" : initial ? "Salvar alterações" : "Criar tabela"}
        </button>
      </div>
    </form>
  );
}
