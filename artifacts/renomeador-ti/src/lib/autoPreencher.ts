import { obterTextoParaClassificacao } from "./ocr";
import { classificarDocumento } from "./classificador";
import { extrairCampos, avaliarConfiancaFormulario } from "./extrator";
import type { OcrResultado, OcrProgressoCallback } from "@/types/ocr";

export async function autoPreencherArquivo(
  file: File,
  onProgresso: OcrProgressoCallback
): Promise<OcrResultado> {
  try {
    // 1. Extrair texto (nativo ou OCR)
    onProgresso("Analisando documento...", 2);
    const texto = await obterTextoParaClassificacao(file, (etapa, pct) => {
      onProgresso(etapa, Math.round(pct * 0.7));
    });

    if (!texto || texto.replace(/\s+/g, "").length < 20) {
      return {
        status: "erro",
        textoExtraido: "",
        tipoDetectado: null,
        formularioSugerido: {},
        confianca: 0,
        motivo: "Não foi possível extrair texto do documento.",
      };
    }

    onProgresso("Classificando documento...", 72);

    // 2. Classificar
    const classificacao = classificarDocumento(texto);

    if (!classificacao.tipo) {
      return {
        status: "revisar",
        textoExtraido: texto,
        tipoDetectado: null,
        formularioSugerido: {},
        confianca: 0,
        motivo: `Tipo não identificado: ${classificacao.motivo}`,
      };
    }

    onProgresso("Extraindo campos...", 82);

    // 3. Extrair campos
    const formulario = extrairCampos(texto, classificacao.tipo);

    onProgresso("Avaliando resultado...", 92);

    // 4. Avaliar qualidade do preenchimento
    const { confianca: confFormulario, camposFaltando } =
      avaliarConfiancaFormulario(classificacao.tipo, formulario);

    const confiancaFinal = Math.round(
      (classificacao.confianca * 0.4 + confFormulario * 0.6)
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
      textoExtraido: texto,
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
