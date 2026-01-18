import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config();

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
app.get("/health", async (_req, res) => {
  res.status(200).send("ok");
});

// -------------------------
// Postgres connection
// -------------------------
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

// Optional: verify DB connectivity at startup
async function verifyDb() {
  const r = await pool.query("SELECT 1 as ok");
  if (r.rows?.[0]?.ok !== 1) {
    throw new Error("DB check failed");
  }
  console.log("Connected to Postgres");
}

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

// =========================================================
// Amenities
// =========================================================

// Create amenity
app.post("/api/amenities", async (req, res, next) => {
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
app.get("/api/amenities", async (req, res, next) => {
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
app.delete("/api/amenities/:id", async (req, res, next) => {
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

// =========================================================
// Properties
// =========================================================

// Create property
// NOTE: owner_id is passed in body for now. Once you add auth, derive owner_id from JWT/session.
app.post("/api/properties", async (req, res, next) => {
  try {
    const { ownerId, price, sqm, rooms, level, lat, lng, images } = req.body ?? {};

    if (typeof ownerId !== "string" || !ownerId.trim()) {
      return res.status(400).json({ error: "ownerId required" });
    }
    if (typeof price !== "number") {
      return res.status(400).json({ error: "price required" });
    }
    if (typeof sqm !== "number") {
      return res.status(400).json({ error: "sqm required" });
    }
    if (typeof lat !== "number" || typeof lng !== "number") {
      return res.status(400).json({ error: "lat/lng required" });
    }

    const imgArr: string[] = Array.isArray(images)
      ? images.filter((x: unknown) => typeof x === "string")
      : [];

    const q = `
      INSERT INTO properties (owner_id, price, sqm, rooms, level, images, location)
      VALUES ($1, $2, $3, $4, $5, $6,
              ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography)
      RETURNING id, owner_id, price, sqm, rooms, level, images,
                ST_Y(location::geometry) AS lat,
                ST_X(location::geometry) AS lng,
                nearby, created_at, updated_at
    `;
    const r = await pool.query(q, [
      ownerId.trim(),
      price,
      sqm,
      rooms ?? null,
      level ?? null,
      imgArr,
      lng,
      lat
    ]);
    return res.status(201).json(r.rows[0]);
  } catch (err) {
    return next(err);
  }
});

// List my properties
app.get("/api/properties/mine/:ownerId", async (req, res, next) => {
  try {
    const ownerId = req.params.ownerId;
    const { limit = "50", offset = "0" } = req.query as Record<string, string>;
    const lim = Math.min(parseInt(limit, 10) || 50, 200);
    const off = Math.max(parseInt(offset, 10) || 0, 0);

    const r = await pool.query(
      `
      SELECT id, owner_id, price, sqm, rooms, level, images,
             ST_Y(location::geometry) AS lat,
             ST_X(location::geometry) AS lng,
             nearby, created_at, updated_at
      FROM properties
      WHERE owner_id = $1
      ORDER BY updated_at DESC
      LIMIT $2 OFFSET $3
      `,
      [ownerId, lim, off]
    );

    return res.json(r.rows);
  } catch (err) {
    return next(err);
  }
});

// Public search with filters (price/rooms/sqm/level + optional bbox + optional "near amenity category within X meters")
app.get("/api/properties/search", async (req, res, next) => {
  try {
    const q = req.query as Record<string, string>;

    const minPrice = q.minPrice ? Number(q.minPrice) : null;
    const maxPrice = q.maxPrice ? Number(q.maxPrice) : null;
    const rooms = q.rooms ? Number(q.rooms) : null;
    const minSqm = q.minSqm ? Number(q.minSqm) : null;
    const maxSqm = q.maxSqm ? Number(q.maxSqm) : null;
    const level = q.level ? Number(q.level) : null;

    // bbox: west,south,east,north (lng/lat)
    const bbox = q.bbox ? q.bbox.split(",").map(Number) : null; // [w,s,e,n]

    // proximity filter
    const nearCategory = q.nearCategory || null; // e.g. "SCHOOL"
    const nearDistanceM = q.nearDistanceM ? Number(q.nearDistanceM) : null;

    const limit = Math.min(Number(q.limit ?? 20) || 20, 200);
    const offset = Math.max(Number(q.offset ?? 0) || 0, 0);

    const where: string[] = [];
    const params: Array<string | number> = [];
    let idx = 1;

    if (minPrice !== null && Number.isFinite(minPrice)) {
      where.push(`p.price >= $${idx++}`);
      params.push(minPrice);
    }
    if (maxPrice !== null && Number.isFinite(maxPrice)) {
      where.push(`p.price <= $${idx++}`);
      params.push(maxPrice);
    }
    if (rooms !== null && Number.isFinite(rooms)) {
      where.push(`p.rooms = $${idx++}`);
      params.push(rooms);
    }
    if (minSqm !== null && Number.isFinite(minSqm)) {
      where.push(`p.sqm >= $${idx++}`);
      params.push(minSqm);
    }
    if (maxSqm !== null && Number.isFinite(maxSqm)) {
      where.push(`p.sqm <= $${idx++}`);
      params.push(maxSqm);
    }
    if (level !== null && Number.isFinite(level)) {
      where.push(`p.level = $${idx++}`);
      params.push(level);
    }

    // bbox filter (fast with GiST index)
    // Use geometry envelope then cast property geography to geometry for bbox.
    if (bbox && bbox.length === 4 && bbox.every(Number.isFinite)) {
      const [w, s, e, n] = bbox;
      where.push(`
        ST_Intersects(
          p.location::geometry,
          ST_MakeEnvelope($${idx++}, $${idx++}, $${idx++}, $${idx++}, 4326)
        )
      `);
      params.push(w, s, e, n);
    }

    // proximity filter: property must be within X meters of at least one amenity in category
    // This is the "spatial join" pattern.
    if (
      typeof nearCategory === "string" &&
      nearCategory.trim() &&
      nearDistanceM !== null &&
      Number.isFinite(nearDistanceM)
    ) {
      where.push(`
        EXISTS (
          SELECT 1
          FROM amenities a
          WHERE a.category = $${idx++}
            AND ST_DWithin(p.location, a.location, $${idx++})
        )
      `);
      params.push(nearCategory.trim(), nearDistanceM);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const sql = `
      SELECT p.id, p.price, p.sqm, p.rooms, p.level, p.images,
             ST_Y(p.location::geometry) AS lat,
             ST_X(p.location::geometry) AS lng,
             p.nearby,
             p.created_at, p.updated_at
      FROM properties p
      ${whereSql}
      ORDER BY p.updated_at DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    params.push(limit, offset);

    const r = await pool.query(sql, params);
    return res.json(r.rows);
  } catch (err) {
    return next(err);
  }
});

// Update property (owner check should be enforced via auth later)
app.patch("/api/properties/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: "invalid id" });
    }

    const { price, sqm, rooms, level, images } = req.body ?? {};
    const sets: string[] = [];
    const params: Array<string | number | string[]> = [];
    let idx = 1;

    if (typeof price === "number") {
      sets.push(`price = $${idx++}`);
      params.push(price);
    }
    if (typeof sqm === "number") {
      sets.push(`sqm = $${idx++}`);
      params.push(sqm);
    }
    if (Number.isFinite(rooms)) {
      sets.push(`rooms = $${idx++}`);
      params.push(rooms);
    }
    if (Number.isFinite(level)) {
      sets.push(`level = $${idx++}`);
      params.push(level);
    }
    if (Array.isArray(images)) {
      sets.push(`images = $${idx++}`);
      params.push(images.filter((x: unknown) => typeof x === "string"));
    }

    if (sets.length === 0) {
      return res.status(400).json({ error: "no valid fields to update" });
    }

    params.push(id);

    const r = await pool.query(
      `
      UPDATE properties
      SET ${sets.join(", ")}
      WHERE id = $${idx++}
      RETURNING id, owner_id, price, sqm, rooms, level, images,
                ST_Y(location::geometry) AS lat,
                ST_X(location::geometry) AS lng,
                nearby, created_at, updated_at
      `,
      params
    );

    if (r.rowCount === 0) {
      return res.status(404).json({ error: "Not found" });
    }
    return res.json(r.rows[0]);
  } catch (err) {
    return next(err);
  }
});

// Delete property
app.delete("/api/properties/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: "invalid id" });
    }

    const r = await pool.query("DELETE FROM properties WHERE id = $1 RETURNING id", [id]);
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
app.post("/api/properties/:id/compute-nearby", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ error: "invalid id" });
    }

    const { radiusM = 1500, categories, perCategoryLimit = 10 } = req.body ?? {};
    const cats: string[] | null =
      Array.isArray(categories) && categories.length ? categories : null;

    const propR = await pool.query("SELECT id, location FROM properties WHERE id = $1", [id]);
    if (propR.rowCount === 0) {
      return res.status(404).json({ error: "Property not found" });
    }

    const catFilterSql = cats ? "AND a.category = ANY($2::text[])" : "";
    const params: Array<number | string[]> = cats ? [id, cats, radiusM] : [id, radiusM];

    const amenitiesSql = `
      SELECT a.id, a.name, a.category,
             round(ST_Distance(p.location, a.location))::int AS "distanceM"
      FROM properties p
      JOIN amenities a
        ON ST_DWithin(p.location, a.location, $${cats ? 3 : 2})
      WHERE p.id = $1
      ${catFilterSql}
      ORDER BY a.category ASC, "distanceM" ASC
    `;

    const aR = await pool.query(amenitiesSql, params);

    // Group by category + cap perCategoryLimit
    const grouped: Record<string, Array<{ id: number; name: string; distanceM: number }>> = {};
    for (const row of aR.rows) {
      const cat = String(row.category);
      if (!grouped[cat]) {
        grouped[cat] = [];
      }
      if (grouped[cat].length >= perCategoryLimit) {
        continue;
      }
      grouped[cat].push({ id: row.id, name: row.name, distanceM: row.distanceM });
    }

    const computedAt = Math.floor(Date.now() / 1000);
    const nearbyPayload = { computedAt, byCategory: grouped };

    await pool.query("UPDATE properties SET nearby = $1::jsonb WHERE id = $2", [
      JSON.stringify(nearbyPayload),
      id
    ]);

    return res.json({ propertyId: id, ...nearbyPayload });
  } catch (err) {
    return next(err);
  }
});

// Basic error handler (keeps response as plain text)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).type("text/plain").send("Internal Server Error");
});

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
