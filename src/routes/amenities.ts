import { Router } from "express";
import { pool } from "../db";
import {
  DELETE_AMENITY_SQL,
  INSERT_AMENITY_SQL,
  LIST_AMENITIES_BY_CATEGORY_SQL,
  LIST_AMENITIES_SQL
} from "../queries/amenities";
import { parseBoundedInt, toFiniteNumber, toNonEmptyString } from "../utils/validation";

const router = Router();

// Create amenity
router.post("/api/amenities", async (req, res, next) => {
  try {
    const { name, category, lat, lng } = req.body ?? {};

    const safeName = toNonEmptyString(name);
    if (!safeName) {
      return res.status(400).json({ error: "name required" });
    }
    const safeCategory = toNonEmptyString(category);
    if (!safeCategory) {
      return res.status(400).json({ error: "category required" });
    }
    const safeLat = toFiniteNumber(lat);
    const safeLng = toFiniteNumber(lng);
    if (safeLat === null || safeLng === null) {
      return res.status(400).json({ error: "lat/lng required" });
    }

    const r = await pool.query(INSERT_AMENITY_SQL, [safeName, safeCategory, safeLng, safeLat]);
    return res.status(201).json(r.rows[0]);
  } catch (err) {
    return next(err);
  }
});

// List amenities (optional category)
router.get("/api/amenities", async (req, res, next) => {
  try {
    const { category, limit = "50" } = req.query as Record<string, string>;
    const lim = parseBoundedInt(limit, 50, 1, 200);
    const safeCategory = toNonEmptyString(category);

    if (safeCategory) {
      const r = await pool.query(
        LIST_AMENITIES_BY_CATEGORY_SQL,
        [safeCategory, lim]
      );
      return res.json(r.rows);
    }

    const r = await pool.query(LIST_AMENITIES_SQL, [lim]);
    return res.json(r.rows);
  } catch (err) {
    return next(err);
  }
});

// Delete amenity
router.delete("/api/amenities/:id", async (req, res, next) => {
  try {
    const id = toFiniteNumber(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: "invalid id" });
    }

    const r = await pool.query(DELETE_AMENITY_SQL, [id]);
    if (r.rowCount === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
