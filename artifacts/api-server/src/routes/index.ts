import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import aiRouter from "./ai";
import examplesRouter from "./examples";
import usageRouter from "./usage";

const router: IRouter = Router();

router.use(authRouter);
router.use(healthRouter);
router.use(aiRouter);
router.use(examplesRouter);
router.use(usageRouter);

export default router;
