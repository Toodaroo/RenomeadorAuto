import { Router, type IRouter, type Request, type Response } from "express";
import { saveExample, type ApprovedExample } from "../lib/examplesStore";

const router: IRouter = Router();

router.post("/examples/save", (req: Request, res: Response) => {
  const body = req.body as Partial<ApprovedExample>;

  if (!body.docType || typeof body.docType !== "string") {
    res.status(400).json({ ok: false, message: "Campo 'docType' obrigatório." });
    return;
  }
  if (!body.fields || typeof body.fields !== "object") {
    res.status(400).json({ ok: false, message: "Campo 'fields' obrigatório." });
    return;
  }
  if (!body.nomeFinal || typeof body.nomeFinal !== "string") {
    res.status(400).json({ ok: false, message: "Campo 'nomeFinal' obrigatório." });
    return;
  }

  saveExample({
    docType: body.docType,
    ocrSnippet: typeof body.ocrSnippet === "string" ? body.ocrSnippet.slice(0, 600) : "",
    fields: body.fields,
    nomeFinal: body.nomeFinal,
    savedAt: new Date().toISOString(),
  });

  res.json({ ok: true });
});

export default router;
