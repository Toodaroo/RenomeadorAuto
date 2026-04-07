import { Router, type IRouter, type Request, type Response } from "express";
import { getAiUsageSummary } from "../lib/usageTracker";

const router: IRouter = Router();

router.get("/usage/summary", (_req: Request, res: Response) => {
  res.json({ ok: true, data: getAiUsageSummary() });
});

export default router;
