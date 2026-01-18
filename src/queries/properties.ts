export const INSERT_PROPERTY_SQL = `
  INSERT INTO properties (owner_id, price, sqm, rooms, level, images, location)
  VALUES ($1, $2, $3, $4, $5, $6,
          ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography)
  RETURNING id, owner_id, price, sqm, rooms, level, images,
            ST_Y(location::geometry) AS lat,
            ST_X(location::geometry) AS lng,
            nearby, created_at, updated_at
`;

export const LIST_PROPERTIES_BY_OWNER_SQL = `
  SELECT id, owner_id, price, sqm, rooms, level, images,
         ST_Y(location::geometry) AS lat,
         ST_X(location::geometry) AS lng,
         nearby, created_at, updated_at
  FROM properties
  WHERE owner_id = $1
  ORDER BY updated_at DESC
  LIMIT $2 OFFSET $3
`;

export const DELETE_PROPERTY_SQL =
  "DELETE FROM properties WHERE id = $1 RETURNING id";

export const SELECT_PROPERTY_LOCATION_SQL =
  "SELECT id, location FROM properties WHERE id = $1";

export const UPDATE_PROPERTY_NEARBY_SQL =
  "UPDATE properties SET nearby = $1::jsonb WHERE id = $2";

type QueryValues = Array<string | number | string[]>;

export type SearchFilters = {
  minPrice: number | null;
  maxPrice: number | null;
  rooms: number | null;
  minSqm: number | null;
  maxSqm: number | null;
  level: number | null;
  bbox: [number, number, number, number] | null;
  nearCategory: string | null;
  nearDistanceM: number | null;
  limit: number;
  offset: number;
};

export function buildSearchPropertiesQuery(filters: SearchFilters): {
  text: string;
  values: QueryValues;
} {
  const where: string[] = [];
  const values: QueryValues = [];
  let idx = 1;

  if (filters.minPrice !== null && Number.isFinite(filters.minPrice)) {
    where.push(`p.price >= $${idx++}`);
    values.push(filters.minPrice);
  }
  if (filters.maxPrice !== null && Number.isFinite(filters.maxPrice)) {
    where.push(`p.price <= $${idx++}`);
    values.push(filters.maxPrice);
  }
  if (filters.rooms !== null && Number.isFinite(filters.rooms)) {
    where.push(`p.rooms = $${idx++}`);
    values.push(filters.rooms);
  }
  if (filters.minSqm !== null && Number.isFinite(filters.minSqm)) {
    where.push(`p.sqm >= $${idx++}`);
    values.push(filters.minSqm);
  }
  if (filters.maxSqm !== null && Number.isFinite(filters.maxSqm)) {
    where.push(`p.sqm <= $${idx++}`);
    values.push(filters.maxSqm);
  }
  if (filters.level !== null && Number.isFinite(filters.level)) {
    where.push(`p.level = $${idx++}`);
    values.push(filters.level);
  }

  if (filters.bbox) {
    where.push(`
      ST_Intersects(
        p.location::geometry,
        ST_MakeEnvelope($${idx++}, $${idx++}, $${idx++}, $${idx++}, 4326)
      )
    `);
    values.push(...filters.bbox);
  }

  if (
    typeof filters.nearCategory === "string" &&
    filters.nearCategory.trim() &&
    filters.nearDistanceM !== null &&
    Number.isFinite(filters.nearDistanceM)
  ) {
    where.push(`
      EXISTS (
        SELECT 1
        FROM amenities a
        WHERE a.category = $${idx++}
          AND ST_DWithin(p.location, a.location, $${idx++})
      )
    `);
    values.push(filters.nearCategory.trim(), filters.nearDistanceM);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const text = `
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
  values.push(filters.limit, filters.offset);

  return { text, values };
}

export type PropertyUpdateFields = {
  price?: number;
  sqm?: number;
  rooms?: number;
  level?: number;
  images?: string[];
};

export function buildUpdatePropertyQuery(
  id: number,
  updates: PropertyUpdateFields
): { text: string; values: QueryValues } | null {
  const sets: string[] = [];
  const values: QueryValues = [];
  let idx = 1;

  if (typeof updates.price === "number") {
    sets.push(`price = $${idx++}`);
    values.push(updates.price);
  }
  if (typeof updates.sqm === "number") {
    sets.push(`sqm = $${idx++}`);
    values.push(updates.sqm);
  }
  if (typeof updates.rooms === "number") {
    sets.push(`rooms = $${idx++}`);
    values.push(updates.rooms);
  }
  if (typeof updates.level === "number") {
    sets.push(`level = $${idx++}`);
    values.push(updates.level);
  }
  if (Array.isArray(updates.images)) {
    sets.push(`images = $${idx++}`);
    values.push(updates.images);
  }

  if (!sets.length) {
    return null;
  }

  values.push(id);

  return {
    text: `
      UPDATE properties
      SET ${sets.join(", ")}
      WHERE id = $${idx++}
      RETURNING id, owner_id, price, sqm, rooms, level, images,
                ST_Y(location::geometry) AS lat,
                ST_X(location::geometry) AS lng,
                nearby, created_at, updated_at
    `,
    values
  };
}

export function buildNearbyAmenitiesQuery(includeCategoryFilter: boolean): string {
  const categoryFilterSql = includeCategoryFilter ? "AND a.category = ANY($2::text[])" : "";
  const distanceIndex = includeCategoryFilter ? 3 : 2;

  return `
    SELECT a.id, a.name, a.category,
           round(ST_Distance(p.location, a.location))::int AS "distanceM"
    FROM properties p
    JOIN amenities a
      ON ST_DWithin(p.location, a.location, $${distanceIndex})
    WHERE p.id = $1
    ${categoryFilterSql}
    ORDER BY a.category ASC, "distanceM" ASC
  `;
}
