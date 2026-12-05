export async function extractTextFromPdf(data: Uint8Array): Promise<string> {
  const { extractText } = await import("unpdf");
  const { text } = await extractText(data, { mergePages: true });
  const trimmed = text.trim();

  if (!trimmed) {
    throw new Error(
      "O PDF não contém texto extraível. Se for uma tabela digitalizada, importe como imagem para usar OCR."
    );
  }

  return trimmed;
}
