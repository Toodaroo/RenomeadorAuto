import * as pdfjs from "pdfjs-dist";
import { preprocessarCanvas, escalarCanvas } from "./preprocessamento";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

/* ─────────────────────────────────────────
   RENDERIZAÇÃO
   ───────────────────────────────────────── */
export async function renderizarPaginaPdf(
  file: File,
  numeroPagina = 1,
  escala = 2.0
): Promise<HTMLCanvasElement> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  const page = await pdf.getPage(numeroPagina);
  const viewport = page.getViewport({ scale: escala });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
  return canvas;
}

export async function obterNumeroPaginas(file: File): Promise<number> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  return pdf.numPages;
}

/* ─────────────────────────────────────────
   EXTRAÇÃO NATIVA DE TEXTO (POR PÁGINA)
   ───────────────────────────────────────── */

/** Retorna um array com o texto nativo de cada página (sem OCR). */
export async function extrairTextoPdfPorPagina(
  file: File,
  maxPaginas = 3
): Promise<string[]> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
    const total = Math.min(pdf.numPages, maxPaginas);
    const paginas: string[] = [];
    for (let i = 1; i <= total; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      // Preservar quebras de linha usando transform.y
      const items = content.items as Array<{ str: string; transform: number[] }>;
      let lastY: number | null = null;
      let texto = "";
      for (const item of items) {
        const y = item.transform[5];
        if (lastY !== null && Math.abs(y - lastY) > 4) {
          texto += "\n";
        }
        texto += item.str + " ";
        lastY = y;
      }
      paginas.push(texto.trim());
    }
    return paginas;
  } catch {
    return [];
  }
}

/** Legado — retorna texto de todas as páginas concatenadas. */
export async function extrairTextoPdf(file: File): Promise<string> {
  const paginas = await extrairTextoPdfPorPagina(file, 3);
  return paginas.join("\n");
}

/* ─────────────────────────────────────────
   OCR (TESSERACT)
   ───────────────────────────────────────── */
export type OcrProgressoCallback = (etapa: string, pct: number) => void;

export async function rodarOcr(
  canvas: HTMLCanvasElement,
  onProgresso?: OcrProgressoCallback
): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  onProgresso?.("Iniciando OCR...", 10);
  const worker = await createWorker("por+eng", 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") {
        onProgresso?.("Reconhecendo texto...", 10 + Math.round(m.progress * 80));
      }
    },
  });
  onProgresso?.("Processando imagem...", 15);
  const resultado = await worker.recognize(canvas);
  await worker.terminate();
  onProgresso?.("OCR concluído.", 100);
  return resultado.data.text;
}

/** Retorna OCR de cada página como array de strings. */
export async function obterOcrPorPagina(
  file: File,
  maxPaginas = 2,
  onProgresso?: OcrProgressoCallback
): Promise<string[]> {
  const total = await obterNumeroPaginas(file);
  const n = Math.min(maxPaginas, total);
  const textos: string[] = [];

  for (let i = 1; i <= n; i++) {
    const base = Math.round(((i - 1) / n) * 50) + 10;
    const faixa = Math.round((1 / n) * 80);

    onProgresso?.(`Renderizando página ${i}/${n}...`, base);

    let canvas = await renderizarPaginaPdf(file, i, 2.0);
    canvas = escalarCanvas(canvas, 1.0);
    canvas = preprocessarCanvas(canvas, { grayscale: true, contraste: 1.3, brilho: 5 });

    const texto = await rodarOcr(canvas, (etapa, pct) => {
      onProgresso?.(
        `Pág ${i}: ${etapa}`,
        Math.min(95, base + Math.round((pct / 100) * faixa))
      );
    });

    textos.push(texto);
  }

  return textos;
}

/* ─────────────────────────────────────────
   API PRINCIPAL — TEXTO POR PÁGINA
   ───────────────────────────────────────── */

/**
 * Retorna um array onde cada elemento é o texto de uma página.
 * Usa extração nativa quando possível; OCR para PDFs escaneados.
 */
export async function obterTextosPorPagina(
  file: File,
  onProgresso?: OcrProgressoCallback
): Promise<string[]> {
  onProgresso?.("Extraindo texto nativo...", 5);

  const paginasNativas = await extrairTextoPdfPorPagina(file, 3);
  const temTextoReal = paginasNativas.some(
    (t) => t.replace(/\s+/g, "").length > 80
  );

  if (temTextoReal) {
    onProgresso?.("Texto extraído com sucesso.", 100);
    return paginasNativas;
  }

  onProgresso?.("PDF escaneado — iniciando OCR...", 10);
  return await obterOcrPorPagina(
    file,
    Math.max(2, paginasNativas.length),
    onProgresso
  );
}

/* ─────────────────────────────────────────
   IMAGEM DE PÁGINA PARA IA VISUAL
   ───────────────────────────────────────── */

/**
 * Renderiza uma página do PDF e retorna como base64 JPEG.
 * Usa escala reduzida (1.2) para equilibrar qualidade e custo de tokens.
 */
export async function renderizarPaginaComoBase64(
  file: File,
  numeroPagina = 1,
  escala = 1.2
): Promise<string> {
  const canvas = await renderizarPaginaPdf(file, numeroPagina, escala);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return dataUrl.split(",")[1] ?? "";
}

/**
 * Renderiza múltiplas páginas como array de base64 JPEG.
 */
export async function renderizarPaginasComoBase64(
  file: File,
  numPaginas: number,
  escala = 1.2
): Promise<string[]> {
  const imagens: string[] = [];
  for (let i = 1; i <= numPaginas; i++) {
    const b64 = await renderizarPaginaComoBase64(file, i, escala);
    imagens.push(b64);
  }
  return imagens;
}

/* ─────────────────────────────────────────
   LEGADO — mantido para compatibilidade
   ───────────────────────────────────────── */
export async function obterTextoCompleto(
  file: File,
  paginas = 2,
  onProgresso?: OcrProgressoCallback
): Promise<string> {
  const arr = await obterOcrPorPagina(file, paginas, onProgresso);
  return arr.join("\n\n---PÁGINA---\n\n");
}

export async function obterTextoParaClassificacao(
  file: File,
  onProgresso?: OcrProgressoCallback
): Promise<string> {
  const paginas = await obterTextosPorPagina(file, onProgresso);
  return paginas.join("\n\n---PÁGINA---\n\n");
}
