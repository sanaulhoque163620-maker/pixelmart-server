import express from "express";
import { getAiRecommendations } from "./ai.controller.js";

const router = express.Router();

router.post("/recommend", getAiRecommendations);

export default router;