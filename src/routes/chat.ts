import { Router, Request, Response, NextFunction } from "express";

type ChatRequestBody = {
  message: string;
};

const router = Router();

// Required endpoint
router.post(
  "/api/chat",
  async (req: Request<{}, {}, ChatRequestBody>, res: Response, next: NextFunction) => {
    try {
      const { message } = req.body ?? {};

      if (typeof message !== "string" || message.trim().length === 0) {
        return res
          .status(400)
          .type("text/plain")
          .send("Invalid payload: message must be a non-empty string");
      }

      // Artificial delay: 5 seconds
      await new Promise(resolve => setTimeout(resolve, 5000));

      const reply = `You said: ${message.trim()}`;

      return res.status(200).type("text/plain").send(reply);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
