import { obterTextosPorPagina } from "./ocr";
import { classificarDocumento } from "./classificador";
import { extractFieldsByTypePaged, avaliarConfiancaFormulario } from "./extrator";
import type { OcrResultado, OcrProgressoCallback } from "@/types/ocr";

export async function autoPreencherArquivo(
  file: File,
  onProgresso: OcrProgressoCallback
): Promise<OcrResultado> {
  try {
    /* ── 1. Extrair texto por página (nativo ou OCR) ── */
    onProgresso("Analisando documento...", 2);

    const paginas = await obterTextosPorPagina(file, (etapa, pct) => {
      onProgresso(etapa, Math.round(2 + pct * 0.68));
    });

    const textoCompleto = paginas.join("\n\n---PÁGINA---\n\n");

    if (textoCompleto.replace(/\s+/g, "").length < 20) {
      return {
        status: "erro",
        textoExtraido: "",
        tipoDetectado: null,
        formularioSugerido: {},
        confianca: 0,
        motivo: "Não foi possível extrair texto do documento.",
      };
    }

    /* ── 2. Classificar (usa texto completo para ter mais contexto) ── */
    onProgresso("Classificando documento...", 72);
    const classificacao = classificarDocumento(textoCompleto);

    if (!classificacao.tipo) {
      return {
        status: "revisar",
        textoExtraido: textoCompleto,
        tipoDetectado: null,
        formularioSugerido: {},
        confianca: 0,
        motivo: `Tipo não identificado: ${classificacao.motivo}`,
      };
    }

    /* ── 3. Extração orientada por página ── */
    onProgresso("Extraindo campos...", 82);
    const formulario = extractFieldsByTypePaged(paginas, classificacao.tipo);

    /* ── 4. Avaliar qualidade ── */
    onProgresso("Avaliando resultado...", 92);
    const { confianca: confFormulario, camposFaltando } =
      avaliarConfiancaFormulario(classificacao.tipo, formulario);

    const confiancaFinal = Math.round(
      classificacao.confianca * 0.4 + confFormulario * 0.6
    );

    const status =
      camposFaltando.length === 0 && confiancaFinal >= 55
        ? "pronto"
        : "revisar";

    const motivo =
      camposFaltando.length > 0
        ? `Campos não preenchidos: ${camposFaltando.join(", ")}`
        : classificacao.motivo;

    onProgresso("Concluído.", 100);

    return {
      status,
      textoExtraido: textoCompleto,
      tipoDetectado: classificacao.tipo,
      formularioSugerido: formulario,
      confianca: confiancaFinal,
      motivo,
    };
  } catch (err) {
    const mensagem =
      err instanceof Error ? err.message : "Erro desconhecido no OCR.";
    return {
      status: "erro",
      textoExtraido: "",
      tipoDetectado: null,
      formularioSugerido: {},
      confianca: 0,
      motivo: mensagem,
    };
  }
}
