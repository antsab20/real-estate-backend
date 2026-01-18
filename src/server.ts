import express, { Request, Response, NextFunction } from "express";
import cors from "cors";

type ChatRequestBody = {
  message: string;
};

const app = express();

// If Angular runs on a different origin (e.g., :4200 vs :3000), enable CORS.
app.use(
  cors({
    origin: true, // or set explicitly: "http://localhost:4200"
    credentials: true
  })
);

app.use(express.json({ limit: "1mb" }));

// Health check (optional, but helpful during development)
app.get("/health", (_req, res) => res.status(200).send("ok"));

// Required endpoint
app.post(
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


// Basic error handler (keeps response as plain text)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).type("text/plain").send("Internal Server Error");
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
