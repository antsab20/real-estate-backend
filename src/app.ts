import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import chatRouter from "./routes/chat";
import healthRouter from "./routes/health";
import amenitiesRouter from "./routes/amenities";
import propertiesRouter from "./routes/properties";

const app = express();

// If Angular runs on a different origin (e.g., :4200 vs :3000), enable CORS.
app.use(
  cors({
    origin: true, // or set explicitly: "http://localhost:4200"
    credentials: true
  })
);

app.use(express.json({ limit: "1mb" }));

app.use(healthRouter);
app.use(chatRouter);
app.use(amenitiesRouter);
app.use(propertiesRouter);

// Basic error handler (keeps response as plain text)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).type("text/plain").send("Internal Server Error");
});

export default app;
