export const PROPERTY_RETURNING_COLUMNS = `
  id, owner_id, listing_intent, listing_title, desired_price,
  property_type, use_map_location, rooms, bedrooms, bathrooms,
  square_feet, house_square_meters, land_square_meters, land_type,
  land_classification, land_frontage, house_type, levels_above_parter,
  house_levels, commercial_category, compartmentalization, confort,
  level, construction_year, property_condition, address, city,
  neighborhood, postal_code, highlights, description, media_files,
  contact_name, contact_email, contact_phone, contact_agency,
  ST_Y(location::geometry) AS lat,
  ST_X(location::geometry) AS lng,
  nearby, created_at, updated_at
`;

export const INSERT_PROPERTY_SQL = `
  INSERT INTO properties (
    owner_id,
    listing_intent,
    listing_title,
    desired_price,
    property_type,
    use_map_location,
    rooms,
    bedrooms,
    bathrooms,
    square_feet,
    house_square_meters,
    land_square_meters,
    land_type,
    land_classification,
    land_frontage,
    house_type,
    levels_above_parter,
    house_levels,
    commercial_category,
    compartmentalization,
    confort,
    level,
    construction_year,
    property_condition,
    address,
    city,
    neighborhood,
    postal_code,
    highlights,
    description,
    media_files,
    contact_name,
    contact_email,
    contact_phone,
    contact_agency,
    location
  )
  VALUES (
    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
    $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
    $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
    $31, $32, $33, $34, $35,
    ST_SetSRID(ST_MakePoint($36, $37), 4326)::geography
  )
  RETURNING ${PROPERTY_RETURNING_COLUMNS}
`;

export const LIST_PROPERTIES_BY_OWNER_SQL = `
  SELECT ${PROPERTY_RETURNING_COLUMNS}
  FROM properties
  WHERE owner_id = $1
  ORDER BY updated_at DESC
  LIMIT $2 OFFSET $3
`;

export const LIST_RECENT_PROPERTIES_SQL = `
  SELECT id,
         listing_intent,
         desired_price,
         property_type,
         rooms,
         square_feet,
         media_files
  FROM properties
  ORDER BY created_at DESC
  LIMIT $1 OFFSET $2
`;

export const SELECT_PROPERTY_BY_ID_SQL = `
  SELECT ${PROPERTY_RETURNING_COLUMNS}
  FROM properties
  WHERE id = $1
`;

export const DELETE_PROPERTY_SQL =
  "DELETE FROM properties WHERE id = $1 RETURNING id";

export const SELECT_PROPERTY_LOCATION_SQL =
  "SELECT id, location FROM properties WHERE id = $1";

export const UPDATE_PROPERTY_NEARBY_SQL =
  "UPDATE properties SET nearby = $1::jsonb WHERE id = $2";
