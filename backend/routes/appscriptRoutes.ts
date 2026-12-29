import express from "express";
import { generatePDF } from "../controllers/appscriptController";

export const appscriptRouter = express.Router();

// POST → /api/appscript/generate
appscriptRouter.post("/generate", generatePDF);
