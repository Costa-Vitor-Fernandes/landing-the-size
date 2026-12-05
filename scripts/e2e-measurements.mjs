import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = (process.argv[2] || process.env.E2E_BASE_URL || "").replace(/\/+$/, "");
if (!base) {
  console.error("Informe a URL: npm run test:e2e -- https://seu-preview.vercel.app");
  process.exit(1);
}

const executablePath = process.env.CHROME_PATH || "/usr/bin/chromium";
const tableName = `Tabela E2E ${Date.now()}`;
let tableId = null;

const browser = await chromium.launch({
  executablePath,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  console.log("1. ativando conta de teste no preview");
  await page.goto(`${base}/assinar`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Ativar conta de teste agora" }).click();
  await page.waitForURL(/\/painel/, { timeout: 20000 });
  await page.getByText("Modo de teste (preview)").first().waitFor();

  console.log("2. criando tabela com medida fixa e faixa");
  await page.goto(`${base}/painel/medidas`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Nova tabela/i }).first().click();
  await page.getByLabel("Nome da tabela").fill(tableName);
  await page.getByLabel("Formato de Cintura").selectOption("range");

  await page.getByLabel("Busto do tamanho P").fill("88");
  await page.getByLabel("Cintura do tamanho P").fill("70-74");
  await page.getByLabel("Quadril do tamanho P").fill("96");
  await page.getByLabel("Busto do tamanho M").fill("94");
  await page.getByLabel("Cintura do tamanho M").fill("76-80");
  await page.getByLabel("Quadril do tamanho M").fill("102");

  await page.getByRole("button", { name: "Criar tabela" }).click();
  await page.getByText(tableName, { exact: true }).first().waitFor({ timeout: 15000 });

  console.log("3. conferindo persistência via API");
  const listResponse = await page.request.get(`${base}/api/tables`);
  assert.equal(listResponse.ok(), true);
  const list = await listResponse.json();
  const table = list.tables.find((item) => item.name === tableName);
  assert.ok(table, "tabela criada não apareceu na API");
  tableId = table.id;
  assert.equal(table.columnModes.Cintura, "range");
  const rowP = table.sizes.find((item) => item.name === "P");
  assert.deepEqual(rowP.measures[1], { kind: "range", min: 70, max: 74 });
  assert.deepEqual(rowP.measures[0], { kind: "fixed", value: 88 });

  console.log("4. reabrindo o editor e conferindo valores");
  await page.reload({ waitUntil: "networkidle" });
  const card = page.locator("article", { hasText: tableName }).first();
  await card.getByRole("button", { name: "Editar" }).click();
  assert.equal(await page.getByLabel("Formato de Cintura").inputValue(), "range");
  assert.equal(await page.getByLabel("Cintura do tamanho P").inputValue(), "70-74");

  console.log("5. limpando tabela de teste");
  const deleteResponse = await page.request.delete(`${base}/api/tables/${tableId}`);
  assert.equal(deleteResponse.ok(), true);
  tableId = null;

  console.log("6. importando CSV pela interface");
  const csvName = `Tabela CSV ${Date.now()}`;
  await page.goto(`${base}/painel/medidas`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Nova tabela/i }).first().click();
  await page.getByLabel("Nome da tabela").fill(csvName);
  await page.locator('input[type="file"]').setInputFiles({
    name: "tabela.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Tamanho;Busto;Cintura;Quadril\nP;88;70-74;96\nM;94;76-80;102"
    ),
  });
  await page.getByText(/tamanhos? e \d+ medidas? importados/i).waitFor({ timeout: 15000 });
  assert.equal(await page.getByLabel("Cintura do tamanho P").inputValue(), "70-74");
  assert.equal(await page.getByLabel("Formato de Cintura").inputValue(), "range");
  await page.getByRole("button", { name: "Criar tabela" }).click();
  await page.getByText(csvName, { exact: true }).first().waitFor({ timeout: 15000 });

  const csvListResponse = await page.request.get(`${base}/api/tables`);
  const csvList = await csvListResponse.json();
  const csvTable = csvList.tables.find((item) => item.name === csvName);
  assert.ok(csvTable, "tabela importada não apareceu na API");
  tableId = csvTable.id;
  assert.equal(csvTable.columnModes.Cintura, "range");
  assert.deepEqual(csvTable.sizes[0].measures[1], { kind: "range", min: 70, max: 74 });

  console.log("7. limpando tabela importada");
  const csvDelete = await page.request.delete(`${base}/api/tables/${tableId}`);
  assert.equal(csvDelete.ok(), true);
  tableId = null;

  console.log("E2E_OK");
} finally {
  if (tableId) {
    console.log("cleanup: tentando remover tabela", tableId);
  }
  await browser.close();
}
