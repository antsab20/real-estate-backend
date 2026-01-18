import { Router } from "express";
import { pool } from "../db";
import {
  buildNearbyAmenitiesQuery,
  buildSearchPropertiesQuery,
  buildUpdatePropertyQuery,
  DELETE_PROPERTY_SQL,
  INSERT_PROPERTY_SQL,
  LIST_PROPERTIES_BY_OWNER_SQL,
  SELECT_PROPERTY_LOCATION_SQL,
  UPDATE_PROPERTY_NEARBY_SQL
} from "../queries/properties";
import {
  parseBbox,
  parseBoundedInt,
  sanitizeStringArray,
  toFiniteNumber,
  toNonEmptyString
} from "../utils/validation";

const router = Router();

// Create property
// NOTE: owner_id is passed in body for now. Once you add auth, derive owner_id from JWT/session.
router.post("/api/properties", async (req, res, next) => {
  try {
    const { ownerId, price, sqm, rooms, level, lat, lng, images } = req.body ?? {};

    const safeOwnerId = toNonEmptyString(ownerId);
    if (!safeOwnerId) {
      return res.status(400).json({ error: "ownerId required" });
    }
    const safePrice = toFiniteNumber(price);
    if (safePrice === null) {
      return res.status(400).json({ error: "price required" });
    }
    const safeSqm = toFiniteNumber(sqm);
    if (safeSqm === null) {
      return res.status(400).json({ error: "sqm required" });
    }
    const safeLat = toFiniteNumber(lat);
    const safeLng = toFiniteNumber(lng);
    if (safeLat === null || safeLng === null) {
      return res.status(400).json({ error: "lat/lng required" });
    }

    const imgArr = sanitizeStringArray(images);

    const safeRooms = toFiniteNumber(rooms);
    const safeLevel = toFiniteNumber(level);

    const r = await pool.query(INSERT_PROPERTY_SQL, [
      safeOwnerId,
      safePrice,
      safeSqm,
      safeRooms ?? null,
      safeLevel ?? null,
      imgArr,
      safeLng,
      safeLat
    ]);
    return res.status(201).json(r.rows[0]);
  } catch (err) {
    return next(err);
  }
});

// List my properties
router.get("/api/properties/mine/:ownerId", async (req, res, next) => {
  try {
    const ownerId = toNonEmptyString(req.params.ownerId);
    if (!ownerId) {
      return res.status(400).json({ error: "ownerId required" });
    }

    const { limit = "50", offset = "0" } = req.query as Record<string, string>;
    const lim = parseBoundedInt(limit, 50, 1, 200);
    const off = parseBoundedInt(offset, 0, 0, Number.MAX_SAFE_INTEGER);

    const r = await pool.query(LIST_PROPERTIES_BY_OWNER_SQL, [ownerId, lim, off]);

    return res.json(r.rows);
  } catch (err) {
    return next(err);
  }
});

// Public search with filters (price/rooms/sqm/level + optional bbox + optional "near amenity category within X meters")
router.get("/api/properties/search", async (req, res, next) => {
  try {
    const q = req.query as Record<string, string>;

    const minPrice = toFiniteNumber(q.minPrice);
    const maxPrice = toFiniteNumber(q.maxPrice);
    const rooms = toFiniteNumber(q.rooms);
    const minSqm = toFiniteNumber(q.minSqm);
    const maxSqm = toFiniteNumber(q.maxSqm);
    const level = toFiniteNumber(q.level);

    // bbox: west,south,east,north (lng/lat)
    const bbox = parseBbox(q.bbox);

    // proximity filter
    const nearCategory = toNonEmptyString(q.nearCategory); // e.g. "SCHOOL"
    const nearDistanceM = toFiniteNumber(q.nearDistanceM);

    const limit = parseBoundedInt(q.limit ?? 20, 20, 1, 200);
    const offset = parseBoundedInt(q.offset ?? 0, 0, 0, Number.MAX_SAFE_INTEGER);

    const searchQuery = buildSearchPropertiesQuery({
      minPrice,
      maxPrice,
      rooms,
      minSqm,
      maxSqm,
      level,
      bbox,
      nearCategory,
      nearDistanceM,
      limit,
      offset
    });

    const r = await pool.query(searchQuery.text, searchQuery.values);
    return res.json(r.rows);
  } catch (err) {
    return next(err);
  }
});

// Update property (owner check should be enforced via auth later)
router.patch("/api/properties/:id", async (req, res, next) => {
  try {
    const id = toFiniteNumber(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: "invalid id" });
    }

    const { price, sqm, rooms, level, images } = req.body ?? {};

    const updateQuery = buildUpdatePropertyQuery(id, {
      price: typeof price === "number" ? price : undefined,
      sqm: typeof sqm === "number" ? sqm : undefined,
      rooms: toFiniteNumber(rooms) ?? undefined,
      level: toFiniteNumber(level) ?? undefined,
      images: Array.isArray(images) ? sanitizeStringArray(images) : undefined
    });

    if (!updateQuery) {
      return res.status(400).json({ error: "no valid fields to update" });
    }

    const r = await pool.query(updateQuery.text, updateQuery.values);

    if (r.rowCount === 0) {
      return res.status(404).json({ error: "Not found" });
    }
    return res.json(r.rows[0]);
  } catch (err) {
    return next(err);
  }
});

// Delete property
router.delete("/api/properties/:id", async (req, res, next) => {
  try {
    const id = toFiniteNumber(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: "invalid id" });
    }

    const r = await pool.query(DELETE_PROPERTY_SQL, [id]);
    if (r.rowCount === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

// Compute nearby amenities for a property and cache in properties.nearby
// POST /api/properties/:id/compute-nearby
// body: { radiusM?: number, categories?: string[], perCategoryLimit?: number }
router.post("/api/properties/:id/compute-nearby", async (req, res, next) => {
  try {
    const id = toFiniteNumber(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: "invalid id" });
    }

    const { radiusM = 1500, categories, perCategoryLimit = 10 } = req.body ?? {};
    const cats = sanitizeStringArray(categories);
    const safeCategories = cats.length ? cats : null;
    const safeRadius = toFiniteNumber(radiusM);
    const safePerCategoryLimit =
      toFiniteNumber(perCategoryLimit) ?? 10;
    const cappedPerCategoryLimit = Math.max(Math.floor(safePerCategoryLimit), 1);

    const propR = await pool.query(SELECT_PROPERTY_LOCATION_SQL, [id]);
    if (propR.rowCount === 0) {
      return res.status(404).json({ error: "Property not found" });
    }

    const includeCategoryFilter = Boolean(safeCategories);
    const params: Array<number | string[]> = includeCategoryFilter
      ? [id, safeCategories as string[], safeRadius ?? 1500]
      : [id, safeRadius ?? 1500];
    const amenitiesSql = buildNearbyAmenitiesQuery(includeCategoryFilter);

    const aR = await pool.query(amenitiesSql, params);

    // Group by category + cap perCategoryLimit
    const grouped: Record<string, Array<{ id: number; name: string; distanceM: number }>> = {};
    for (const row of aR.rows) {
      const cat = String(row.category);
      if (!grouped[cat]) {
        grouped[cat] = [];
      }
      if (grouped[cat].length >= cappedPerCategoryLimit) {
        continue;
      }
      grouped[cat].push({ id: row.id, name: row.name, distanceM: row.distanceM });
    }

    const computedAt = Math.floor(Date.now() / 1000);
    const nearbyPayload = { computedAt, byCategory: grouped };

    await pool.query(UPDATE_PROPERTY_NEARBY_SQL, [
      JSON.stringify(nearbyPayload),
      id
    ]);

    return res.json({ propertyId: id, ...nearbyPayload });
  } catch (err) {
    return next(err);
  }
});

export default router;
