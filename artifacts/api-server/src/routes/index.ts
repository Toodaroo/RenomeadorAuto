import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import aiRouter from "./ai";

const router: IRouter = Router();

router.use(authRouter);
router.use(healthRouter);
router.use(aiRouter);

export default router;
