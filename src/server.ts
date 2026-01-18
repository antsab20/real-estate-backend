import dotenv from "dotenv";
import app from "./app";
import { verifyDb } from "./db";

dotenv.config();

const port = Number(process.env.PORT ?? 3000);

verifyDb()
  .then(() => {
    app.listen(port, () => {
      console.log(`Backend listening on http://localhost:${port}`);
    });
  })
  .catch(err => {
    console.error("Failed to start:", err);
    process.exit(1);
  });
