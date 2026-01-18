import { Router } from "express";
import { pool } from "../db";

const router = Router();

// Create amenity
router.post("/api/amenities", async (req, res, next) => {
  try {
    const { name, category, lat, lng } = req.body ?? {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ error: "name required" });
    }
    if (typeof category !== "string" || !category.trim()) {
      return res.status(400).json({ error: "category required" });
    }
    if (typeof lat !== "number" || typeof lng !== "number") {
      return res.status(400).json({ error: "lat/lng required" });
    }

    const q = `
      INSERT INTO amenities (name, category, location)
      VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography)
      RETURNING id, name, category,
                ST_Y(location::geometry) AS lat,
                ST_X(location::geometry) AS lng,
                created_at, updated_at
    `;
    const r = await pool.query(q, [name.trim(), category.trim(), lng, lat]);
    return res.status(201).json(r.rows[0]);
  } catch (err) {
    return next(err);
  }
});

// List amenities (optional category)
router.get("/api/amenities", async (req, res, next) => {
  try {
    const { category, limit = "50" } = req.query as Record<string, string>;
    const lim = Math.min(parseInt(limit, 10) || 50, 200);

    if (category) {
      const r = await pool.query(
        `
        SELECT id, name, category,
               ST_Y(location::geometry) AS lat,
               ST_X(location::geometry) AS lng,
               created_at, updated_at
        FROM amenities
        WHERE category = $1
        ORDER BY id DESC
        LIMIT $2
        `,
        [category, lim]
      );
      return res.json(r.rows);
    }

    const r = await pool.query(
      `
      SELECT id, name, category,
             ST_Y(location::geometry) AS lat,
             ST_X(location::geometry) AS lng,
             created_at, updated_at
      FROM amenities
      ORDER BY id DESC
      LIMIT $1
      `,
      [lim]
    );
    return res.json(r.rows);
  } catch (err) {
    return next(err);
  }
});

// Delete amenity
router.delete("/api/amenities/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: "invalid id" });
    }

    const r = await pool.query("DELETE FROM amenities WHERE id = $1 RETURNING id", [id]);
    if (r.rowCount === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
