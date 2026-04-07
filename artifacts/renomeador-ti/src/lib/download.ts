export function baixarArquivoRenomeado(
  arquivo: File,
  nomeNovo: string
): void {
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeNovo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface ItemParaZip {
  arquivo: File;
  nomeNovo: string;
}

export async function baixarTudoZip(itens: ItemParaZip[]): Promise<void> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();

  for (const { arquivo, nomeNovo } of itens) {
    try {
      const bytes = await arquivo.arrayBuffer();
      zip.file(nomeNovo, bytes);
    } catch {
      /* arquivo individual falhou — continua com os outros */
    }
  }

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "documentos.zip";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
