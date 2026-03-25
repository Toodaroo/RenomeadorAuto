import { Router, type IRouter, type Request, type Response } from "express";

const router: IRouter = Router();

router.post("/auth/login", (req: Request, res: Response) => {
  const { password } = req.body as { password?: string };

  const appPassword = process.env["APP_PASSWORD"];

  if (!appPassword) {
    req.log.error("APP_PASSWORD environment variable is not set");
    res.status(500).json({ ok: false, message: "Configuração do servidor incompleta." });
    return;
  }

  if (!password || password !== appPassword) {
    res.status(401).json({ ok: false, message: "Senha incorreta. Tente novamente." });
    return;
  }

  (req.session as { authenticated?: boolean }).authenticated = true;

  res.json({ ok: true });
});

router.post("/auth/logout", (req: Request, res: Response) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

router.get("/auth/check", (req: Request, res: Response) => {
  const authenticated = (req.session as { authenticated?: boolean }).authenticated === true;
  res.json({ authenticated });
});

export default router;
