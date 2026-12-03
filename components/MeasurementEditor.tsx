import { useMemo, useState } from "react";
import { Icon } from "./Icons";
import type { MeasurementTable, MeasurementTableBody } from "@/lib/repo";
import { MEASUREMENT_TEMPLATES, MAX_TABLE_COLUMNS, MAX_TABLE_SIZES } from "@/lib/validation";

type SizeRow = { name: string; values: string[] };

function emptySizes(columnCount: number): SizeRow[] {
  return ["P", "M", "G"].map((name) => ({
    name,
    values: Array.from({ length: columnCount }, () => ""),
  }));
}

function fromBody(body: MeasurementTableBody): { columns: string[]; sizes: SizeRow[] } {
  return {
    columns: body.columns.length ? body.columns : MEASUREMENT_TEMPLATES["Blusa / Camiseta"],
    sizes: body.sizes.length
      ? body.sizes.map((size) => ({ name: size.name, values: [...size.values] }))
      : emptySizes(body.columns.length || MEASUREMENT_TEMPLATES["Blusa / Camiseta"].length),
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
          },
    [initial]
  );

  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "Blusa / Camiseta");
  const [columns, setColumns] = useState<string[]>(start.columns);
  const [sizes, setSizes] = useState<SizeRow[]>(start.sizes);
  const [csv, setCsv] = useState("");
  const [showCsv, setShowCsv] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const categories = Object.keys(MEASUREMENT_TEMPLATES);

  function applyTemplate(nextCategory: string) {
    const template = MEASUREMENT_TEMPLATES[nextCategory] || [];
    setCategory(nextCategory);
    if (template.length === 0) return;
    setColumns(template);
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
    setSizes((current) => current.map((size) => ({ ...size, values: [...size.values, ""] })));
  }

  function removeColumn(index: number) {
    if (columns.length <= 1) return;
    setColumns((current) => current.filter((_, i) => i !== index));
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
    setShowCsv(false);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await fetch(initial ? `/api/tables/${initial.id}` : "/api/tables", {
        method: initial ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, category, columns, sizes }),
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
                      inputMode="decimal"
                      maxLength={12}
                      value={size.values[columnIndex] ?? ""}
                      onChange={(event) => updateValue(sizeIndex, columnIndex, event.target.value)}
                      placeholder="cm"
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
        <button
          type="button"
          onClick={() => setShowCsv((value) => !value)}
          className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-ink/45 underline decoration-ink/20 underline-offset-2 hover:text-ink"
        >
          <Icon name="upload" className="h-3.5 w-3.5" />
          Importar CSV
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
