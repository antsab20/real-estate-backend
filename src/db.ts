import dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config();

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

export async function verifyDb() {
  const r = await pool.query("SELECT 1 as ok");
  if (r.rows?.[0]?.ok !== 1) {
    throw new Error("DB check failed");
  }
  console.log("Connected to Postgres");
}
