import { obterTextosPorPagina, renderizarPaginasComoBase64 } from "./ocr";
import { classificarDocumento } from "./classificador";
import { extractFieldsByTypePaged, avaliarConfiancaFormulario } from "./extrator";
import { chamarIaExtract, aiResultToFormulario, precisaDeIa } from "./aiClient";
import type { OcrResultado, OcrProgressoCallback } from "@/types/ocr";
import type { DocumentType } from "@/types/document";

export async function autoPreencherArquivo(
  file: File,
  onProgresso: OcrProgressoCallback
): Promise<OcrResultado> {
  try {
    /* ── 1. Extrair texto por página (nativo ou OCR) ── */
    onProgresso("Analisando documento...", 2);

    const paginas = await obterTextosPorPagina(file, (etapa, pct) => {
      onProgresso(etapa, Math.round(2 + pct * 0.6));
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

    /* ── 2. Classificar ── */
    onProgresso("Classificando documento...", 65);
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

    /* ── 3. Extração local (parser + regex) ── */
    onProgresso("Extraindo campos...", 75);
    let formulario = extractFieldsByTypePaged(paginas, classificacao.tipo);

    /* ── 4. Avaliar qualidade do resultado local ── */
    onProgresso("Avaliando resultado...", 85);
    const { confianca: confFormulario, camposFaltando } =
      avaliarConfiancaFormulario(classificacao.tipo, formulario);

    const confiancaLocal = Math.round(
      classificacao.confianca * 0.4 + confFormulario * 0.6
    );

    const statusLocal =
      camposFaltando.length === 0 && confiancaLocal >= 55 ? "pronto" : "revisar";

    /* ── 5. Reforço via IA (apenas quando necessário) ── */
    if (precisaDeIa(classificacao.tipo as DocumentType, formulario, statusLocal)) {
      onProgresso("Refinando com IA...", 88);
      try {
        /* Captura imagens das páginas para leitura visual — resolve OCR ruim */
        onProgresso("Preparando imagens para IA...", 89);
        let pageImages: string[] | undefined;
        try {
          pageImages = await renderizarPaginasComoBase64(file, Math.min(paginas.length, 2));
        } catch {
          pageImages = undefined;
        }

        const aiResult = await chamarIaExtract(
          classificacao.tipo as DocumentType,
          paginas,
          pageImages
        );

        const formularioAi = aiResultToFormulario(
          classificacao.tipo as DocumentType,
          aiResult
        );

        /* Mescla: IA preenche campos que o parser local não conseguiu */
        formulario = mergeFormularios(formulario, formularioAi, classificacao.tipo as DocumentType);

        onProgresso("Avaliando resultado com IA...", 94);
        const { confianca: confAi, camposFaltando: faltandoAi } =
          avaliarConfiancaFormulario(classificacao.tipo, formulario);

        const confiancaFinal = Math.round(
          classificacao.confianca * 0.4 + confAi * 0.6
        );

        const statusFinal =
          faltandoAi.length === 0 && confiancaFinal >= 55
            ? "pronto"
            : aiResult.reviewNeeded
              ? "revisar"
              : faltandoAi.length === 0
                ? "pronto"
                : "revisar";

        const motivoFinal =
          faltandoAi.length > 0
            ? `Campos não preenchidos: ${faltandoAi.join(", ")}`
            : aiResult.reviewNeeded
              ? "IA sinalizou revisão necessária"
              : classificacao.motivo;

        onProgresso("Concluído.", 100);

        return {
          status: statusFinal,
          textoExtraido: textoCompleto,
          tipoDetectado: classificacao.tipo,
          formularioSugerido: formulario,
          confianca: confiancaFinal,
          motivo: motivoFinal,
        };
      } catch (aiErr) {
        /* IA falhou — continua com o resultado local sem travar o fluxo */
        const aiMsg = aiErr instanceof Error ? aiErr.message : "Erro na IA";
        onProgresso("IA indisponível, usando resultado local...", 94);

        const motivoLocal =
          camposFaltando.length > 0
            ? `Campos não preenchidos: ${camposFaltando.join(", ")} (IA falhou: ${aiMsg})`
            : classificacao.motivo;

        onProgresso("Concluído.", 100);

        return {
          status: statusLocal,
          textoExtraido: textoCompleto,
          tipoDetectado: classificacao.tipo,
          formularioSugerido: formulario,
          confianca: confiancaLocal,
          motivo: motivoLocal,
        };
      }
    }

    /* ── Resultado apenas local (sem necessidade de IA) ── */
    const motivo =
      camposFaltando.length > 0
        ? `Campos não preenchidos: ${camposFaltando.join(", ")}`
        : classificacao.motivo;

    onProgresso("Concluído.", 100);

    return {
      status: statusLocal,
      textoExtraido: textoCompleto,
      tipoDetectado: classificacao.tipo,
      formularioSugerido: formulario,
      confianca: confiancaLocal,
      motivo,
    };
  } catch (err) {
    const mensagem =
      err instanceof Error ? err.message : "Erro desconhecido no processamento.";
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

/**
 * Mescla o formulário local com o resultado da IA.
 * A IA só preenche campos que o parser local deixou vazios.
 */
function mergeFormularios(
  local: Record<string, unknown>,
  ai: Record<string, unknown>,
  tipo: DocumentType
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...local, tipo };

  const camposTexto = ["nome", "objeto", "termo"];
  for (const campo of camposTexto) {
    const localVal = local[campo];
    const aiVal = ai[campo];
    if ((!localVal || String(localVal).trim() === "") && aiVal && String(aiVal).trim() !== "") {
      merged[campo] = aiVal;
    }
  }

  const camposLista = ["pats", "nelmacs", "series", "imeis"];
  for (const campo of camposLista) {
    const localList = local[campo] as unknown[] | undefined;
    const aiList = ai[campo] as unknown[] | undefined;
    if ((!localList || localList.length === 0) && aiList && aiList.length > 0) {
      merged[campo] = aiList;
    }
  }

  /* Para devolucao: mescla identificadores se vazio */
  if (tipo === "devolucao") {
    const localIds = local["identificadores"] as unknown[] | undefined;
    const aiIds = ai["identificadores"] as unknown[] | undefined;
    if ((!localIds || localIds.length === 0) && aiIds && aiIds.length > 0) {
      merged["identificadores"] = aiIds;
    }
  }

  return merged;
}
