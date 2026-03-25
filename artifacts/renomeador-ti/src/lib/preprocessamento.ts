export function preprocessarCanvas(
  original: HTMLCanvasElement,
  opcoes: {
    grayscale?: boolean;
    contraste?: number;
    brilho?: number;
  } = {}
): HTMLCanvasElement {
  const { grayscale = true, contraste = 1.4, brilho = 10 } = opcoes;

  const out = document.createElement("canvas");
  out.width = original.width;
  out.height = original.height;

  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(original, 0, 0);

  const imageData = ctx.getImageData(0, 0, out.width, out.height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i]!;
    let g = data[i + 1]!;
    let b = data[i + 2]!;

    if (grayscale) {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = g = b = gray;
    }

    if (contraste !== 1 || brilho !== 0) {
      r = clamp(contraste * (r - 128) + 128 + brilho);
      g = clamp(contraste * (g - 128) + 128 + brilho);
      b = clamp(contraste * (b - 128) + 128 + brilho);
    }

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }

  ctx.putImageData(imageData, 0, 0);
  return out;
}

function clamp(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function escalarCanvas(
  canvas: HTMLCanvasElement,
  fator: number
): HTMLCanvasElement {
  if (fator === 1) return canvas;
  const out = document.createElement("canvas");
  out.width = Math.round(canvas.width * fator);
  out.height = Math.round(canvas.height * fator);
  const ctx = out.getContext("2d")!;
  ctx.drawImage(canvas, 0, 0, out.width, out.height);
  return out;
}
