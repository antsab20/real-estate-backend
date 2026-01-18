import { Router } from "express";

const router = Router();

// Health check (optional, but helpful during development)
router.get("/health", async (_req, res) => {
  res.status(200).send("ok");
});

export default router;
