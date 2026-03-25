import * as pdfjs from "pdfjs-dist";
import { preprocessarCanvas, escalarCanvas } from "./preprocessamento";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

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

  const ctx = canvas.getContext("2d")!;
  await page.render({ canvasContext: ctx, viewport }).promise;

  return canvas;
}

export async function obterNumeroPaginas(file: File): Promise<number> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  return pdf.numPages;
}

export async function extrairTextoPdf(file: File): Promise<string> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
    const paginas = Math.min(pdf.numPages, 3);
    const textos: string[] = [];
    for (let i = 1; i <= paginas; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const texto = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");
      textos.push(texto);
    }
    return textos.join("\n");
  } catch {
    return "";
  }
}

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
        onProgresso?.(
          "Reconhecendo texto...",
          10 + Math.round(m.progress * 80)
        );
      }
    },
  });

  onProgresso?.("Processando imagem...", 15);

  const resultado = await worker.recognize(canvas);
  await worker.terminate();

  onProgresso?.("OCR concluído.", 100);

  return resultado.data.text;
}

export async function obterTextoCompleto(
  file: File,
  paginas = 2,
  onProgresso?: OcrProgressoCallback
): Promise<string> {
  const totalPaginas = await obterNumeroPaginas(file);
  const paginasAnalisar = Math.min(paginas, totalPaginas);
  const textos: string[] = [];

  for (let i = 1; i <= paginasAnalisar; i++) {
    onProgresso?.(
      `Renderizando página ${i}...`,
      Math.round(((i - 1) / paginasAnalisar) * 30)
    );

    let canvas = await renderizarPaginaPdf(file, i, 2.0);
    canvas = escalarCanvas(canvas, 1.0);
    canvas = preprocessarCanvas(canvas, {
      grayscale: true,
      contraste: 1.3,
      brilho: 5,
    });

    const texto = await rodarOcr(canvas, (etapa, pct) => {
      const base = Math.round(((i - 1) / paginasAnalisar) * 30) + 30;
      const faixa = Math.round((1 / paginasAnalisar) * 60);
      onProgresso?.(
        `Pág ${i}: ${etapa}`,
        Math.min(95, base + Math.round((pct / 100) * faixa))
      );
    });

    textos.push(texto);
  }

  return textos.join("\n\n---PÁGINA---\n\n");
}

export async function obterTextoParaClassificacao(
  file: File,
  onProgresso?: OcrProgressoCallback
): Promise<string> {
  onProgresso?.("Extraindo texto nativo...", 5);

  const textoNativo = await extrairTextoPdf(file);
  const temTextoReal =
    textoNativo.replace(/\s+/g, "").length > 80;

  if (temTextoReal) {
    onProgresso?.("Texto extraído com sucesso.", 100);
    return textoNativo;
  }

  onProgresso?.("PDF escaneado — iniciando OCR...", 10);
  return await obterTextoCompleto(file, 2, onProgresso);
}
