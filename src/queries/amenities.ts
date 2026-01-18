export const INSERT_AMENITY_SQL = `
  INSERT INTO amenities (name, category, location)
  VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography)
  RETURNING id, name, category,
            ST_Y(location::geometry) AS lat,
            ST_X(location::geometry) AS lng,
            created_at, updated_at
`;

export const LIST_AMENITIES_BY_CATEGORY_SQL = `
  SELECT id, name, category,
         ST_Y(location::geometry) AS lat,
         ST_X(location::geometry) AS lng,
         created_at, updated_at
  FROM amenities
  WHERE category = $1
  ORDER BY id DESC
  LIMIT $2
`;

export const LIST_AMENITIES_SQL = `
  SELECT id, name, category,
         ST_Y(location::geometry) AS lat,
         ST_X(location::geometry) AS lng,
         created_at, updated_at
  FROM amenities
  ORDER BY id DESC
  LIMIT $1
`;

export const DELETE_AMENITY_SQL = "DELETE FROM amenities WHERE id = $1 RETURNING id";
