import { Router, type IRouter, type Request, type Response } from "express";
import { extractWithAi, isAiSupportedType, type AiExtractionInput } from "../lib/aiExtractor";

const router: IRouter = Router();

router.post("/ai/extract", async (req: Request, res: Response) => {
  const body = req.body as { docType?: unknown; pages?: unknown; pageImages?: unknown };

  if (!body.docType || typeof body.docType !== "string") {
    res.status(400).json({ ok: false, message: "Campo 'docType' obrigatório e deve ser string." });
    return;
  }

  if (!Array.isArray(body.pages) || body.pages.length === 0) {
    res.status(400).json({ ok: false, message: "Campo 'pages' obrigatório e deve ser array não vazio." });
    return;
  }

  const pages = body.pages as unknown[];
  if (!pages.every((p) => typeof p === "string")) {
    res.status(400).json({ ok: false, message: "Todos os elementos de 'pages' devem ser strings." });
    return;
  }

  let pageImages: string[] | undefined;
  if (Array.isArray(body.pageImages)) {
    const imgs = body.pageImages as unknown[];
    if (imgs.every((i) => typeof i === "string")) {
      pageImages = imgs as string[];
    }
  }

  const input: AiExtractionInput = {
    docType: body.docType,
    pages: pages as string[],
    pageImages,
  };

  if (!isAiSupportedType(input.docType)) {
    res.status(422).json({
      ok: false,
      message: `Tipo '${input.docType}' não suportado pela IA. Tipos aceitos: radio, requisicao-materiais, requisicao-servico, devolucao.`,
    });
    return;
  }

  try {
    const result = await extractWithAi(input);
    res.json({ ok: true, data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro desconhecido na extração via IA.";
    req.log.error({ err }, "Erro na rota /ai/extract");

    if (message.includes("abort") || message.includes("timeout")) {
      res.status(504).json({ ok: false, message: "Timeout ao chamar a IA. Tente novamente." });
      return;
    }

    res.status(500).json({ ok: false, message });
  }
});

export default router;
