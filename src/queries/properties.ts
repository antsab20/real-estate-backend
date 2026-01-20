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
  RETURNING id, owner_id, listing_intent, listing_title, desired_price,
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

export const LIST_PROPERTIES_BY_OWNER_SQL = `
  SELECT id, owner_id, listing_intent, listing_title, desired_price,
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

export const DELETE_PROPERTY_SQL =
  "DELETE FROM properties WHERE id = $1 RETURNING id";

export const SELECT_PROPERTY_LOCATION_SQL =
  "SELECT id, location FROM properties WHERE id = $1";

export const UPDATE_PROPERTY_NEARBY_SQL =
  "UPDATE properties SET nearby = $1::jsonb WHERE id = $2";

type QueryValues = Array<string | number | boolean | string[] | null>;

export type SearchFilters = {
  minDesiredPrice: number | null;
  maxDesiredPrice: number | null;
  rooms: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  minSquareFeet: number | null;
  maxSquareFeet: number | null;
  minHouseSquareMeters: number | null;
  maxHouseSquareMeters: number | null;
  minLandSquareMeters: number | null;
  maxLandSquareMeters: number | null;
  minLandFrontage: number | null;
  maxLandFrontage: number | null;
  minLevelsAboveParter: number | null;
  maxLevelsAboveParter: number | null;
  level: string | null;
  listingIntent: string | null;
  propertyType: string | null;
  city: string | null;
  neighborhood: string | null;
  landType: string | null;
  landClassification: string | null;
  houseType: string | null;
  commercialCategory: string | null;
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

  if (
    filters.minDesiredPrice !== null &&
    Number.isFinite(filters.minDesiredPrice)
  ) {
    where.push(`p.desired_price >= $${idx++}`);
    values.push(filters.minDesiredPrice);
  }
  if (
    filters.maxDesiredPrice !== null &&
    Number.isFinite(filters.maxDesiredPrice)
  ) {
    where.push(`p.desired_price <= $${idx++}`);
    values.push(filters.maxDesiredPrice);
  }
  if (filters.rooms !== null && Number.isFinite(filters.rooms)) {
    where.push(`p.rooms = $${idx++}`);
    values.push(filters.rooms);
  }
  if (filters.bedrooms !== null && Number.isFinite(filters.bedrooms)) {
    where.push(`p.bedrooms = $${idx++}`);
    values.push(filters.bedrooms);
  }
  if (filters.bathrooms !== null && Number.isFinite(filters.bathrooms)) {
    where.push(`p.bathrooms = $${idx++}`);
    values.push(filters.bathrooms);
  }
  if (
    filters.minSquareFeet !== null &&
    Number.isFinite(filters.minSquareFeet)
  ) {
    where.push(`p.square_feet >= $${idx++}`);
    values.push(filters.minSquareFeet);
  }
  if (
    filters.maxSquareFeet !== null &&
    Number.isFinite(filters.maxSquareFeet)
  ) {
    where.push(`p.square_feet <= $${idx++}`);
    values.push(filters.maxSquareFeet);
  }
  if (
    filters.minHouseSquareMeters !== null &&
    Number.isFinite(filters.minHouseSquareMeters)
  ) {
    where.push(`p.house_square_meters >= $${idx++}`);
    values.push(filters.minHouseSquareMeters);
  }
  if (
    filters.maxHouseSquareMeters !== null &&
    Number.isFinite(filters.maxHouseSquareMeters)
  ) {
    where.push(`p.house_square_meters <= $${idx++}`);
    values.push(filters.maxHouseSquareMeters);
  }
  if (
    filters.minLandSquareMeters !== null &&
    Number.isFinite(filters.minLandSquareMeters)
  ) {
    where.push(`p.land_square_meters >= $${idx++}`);
    values.push(filters.minLandSquareMeters);
  }
  if (
    filters.maxLandSquareMeters !== null &&
    Number.isFinite(filters.maxLandSquareMeters)
  ) {
    where.push(`p.land_square_meters <= $${idx++}`);
    values.push(filters.maxLandSquareMeters);
  }
  if (
    filters.minLandFrontage !== null &&
    Number.isFinite(filters.minLandFrontage)
  ) {
    where.push(`p.land_frontage >= $${idx++}`);
    values.push(filters.minLandFrontage);
  }
  if (
    filters.maxLandFrontage !== null &&
    Number.isFinite(filters.maxLandFrontage)
  ) {
    where.push(`p.land_frontage <= $${idx++}`);
    values.push(filters.maxLandFrontage);
  }
  if (
    filters.minLevelsAboveParter !== null &&
    Number.isFinite(filters.minLevelsAboveParter)
  ) {
    where.push(`p.levels_above_parter >= $${idx++}`);
    values.push(filters.minLevelsAboveParter);
  }
  if (
    filters.maxLevelsAboveParter !== null &&
    Number.isFinite(filters.maxLevelsAboveParter)
  ) {
    where.push(`p.levels_above_parter <= $${idx++}`);
    values.push(filters.maxLevelsAboveParter);
  }
  if (filters.level !== null) {
    where.push(`p.level = $${idx++}`);
    values.push(filters.level);
  }
  if (filters.listingIntent !== null) {
    where.push(`p.listing_intent = $${idx++}`);
    values.push(filters.listingIntent);
  }
  if (filters.propertyType !== null) {
    where.push(`p.property_type = $${idx++}`);
    values.push(filters.propertyType);
  }
  if (filters.city !== null) {
    where.push(`p.city = $${idx++}`);
    values.push(filters.city);
  }
  if (filters.neighborhood !== null) {
    where.push(`p.neighborhood = $${idx++}`);
    values.push(filters.neighborhood);
  }
  if (filters.landType !== null) {
    where.push(`p.land_type = $${idx++}`);
    values.push(filters.landType);
  }
  if (filters.landClassification !== null) {
    where.push(`p.land_classification = $${idx++}`);
    values.push(filters.landClassification);
  }
  if (filters.houseType !== null) {
    where.push(`p.house_type = $${idx++}`);
    values.push(filters.houseType);
  }
  if (filters.commercialCategory !== null) {
    where.push(`p.commercial_category = $${idx++}`);
    values.push(filters.commercialCategory);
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
    SELECT p.id, p.owner_id, p.listing_intent, p.listing_title, p.desired_price,
           p.property_type, p.use_map_location, p.rooms, p.bedrooms, p.bathrooms,
           p.square_feet, p.house_square_meters, p.land_square_meters, p.land_type,
           p.land_classification, p.land_frontage, p.house_type, p.levels_above_parter,
           p.house_levels, p.commercial_category, p.compartmentalization, p.confort,
           p.level, p.construction_year, p.property_condition, p.address, p.city,
           p.neighborhood, p.postal_code, p.highlights, p.description, p.media_files,
           p.contact_name, p.contact_email, p.contact_phone, p.contact_agency,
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
  listingIntent?: string;
  listingTitle?: string;
  desiredPrice?: number;
  propertyType?: string;
  useMapLocation?: boolean;
  rooms?: number;
  bedrooms?: number;
  bathrooms?: number;
  squareFeet?: number;
  houseSquareMeters?: number;
  landSquareMeters?: number;
  landType?: string;
  landClassification?: string;
  landFrontage?: number;
  houseType?: string;
  levelsAboveParter?: number;
  houseLevels?: string[];
  commercialCategory?: string;
  compartmentalization?: string;
  confort?: string;
  level?: string;
  constructionYear?: string;
  propertyCondition?: string;
  address?: string;
  city?: string;
  neighborhood?: string;
  postalCode?: string;
  highlights?: string[];
  description?: string;
  mediaFiles?: string[];
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactAgency?: string;
  latitude?: number;
  longitude?: number;
};

export function buildUpdatePropertyQuery(
  id: number,
  updates: PropertyUpdateFields
): { text: string; values: QueryValues } | null {
  const sets: string[] = [];
  const values: QueryValues = [];
  let idx = 1;

  if (typeof updates.listingIntent === "string") {
    sets.push(`listing_intent = $${idx++}`);
    values.push(updates.listingIntent);
  }
  if (typeof updates.listingTitle === "string") {
    sets.push(`listing_title = $${idx++}`);
    values.push(updates.listingTitle);
  }
  if (typeof updates.desiredPrice === "number") {
    sets.push(`desired_price = $${idx++}`);
    values.push(updates.desiredPrice);
  }
  if (typeof updates.propertyType === "string") {
    sets.push(`property_type = $${idx++}`);
    values.push(updates.propertyType);
  }
  if (typeof updates.useMapLocation === "boolean") {
    sets.push(`use_map_location = $${idx++}`);
    values.push(updates.useMapLocation);
  }
  if (typeof updates.rooms === "number") {
    sets.push(`rooms = $${idx++}`);
    values.push(updates.rooms);
  }
  if (typeof updates.bedrooms === "number") {
    sets.push(`bedrooms = $${idx++}`);
    values.push(updates.bedrooms);
  }
  if (typeof updates.bathrooms === "number") {
    sets.push(`bathrooms = $${idx++}`);
    values.push(updates.bathrooms);
  }
  if (typeof updates.squareFeet === "number") {
    sets.push(`square_feet = $${idx++}`);
    values.push(updates.squareFeet);
  }
  if (typeof updates.houseSquareMeters === "number") {
    sets.push(`house_square_meters = $${idx++}`);
    values.push(updates.houseSquareMeters);
  }
  if (typeof updates.landSquareMeters === "number") {
    sets.push(`land_square_meters = $${idx++}`);
    values.push(updates.landSquareMeters);
  }
  if (typeof updates.landType === "string") {
    sets.push(`land_type = $${idx++}`);
    values.push(updates.landType);
  }
  if (typeof updates.landClassification === "string") {
    sets.push(`land_classification = $${idx++}`);
    values.push(updates.landClassification);
  }
  if (typeof updates.landFrontage === "number") {
    sets.push(`land_frontage = $${idx++}`);
    values.push(updates.landFrontage);
  }
  if (typeof updates.houseType === "string") {
    sets.push(`house_type = $${idx++}`);
    values.push(updates.houseType);
  }
  if (typeof updates.levelsAboveParter === "number") {
    sets.push(`levels_above_parter = $${idx++}`);
    values.push(updates.levelsAboveParter);
  }
  if (Array.isArray(updates.houseLevels)) {
    sets.push(`house_levels = $${idx++}`);
    values.push(updates.houseLevels);
  }
  if (typeof updates.commercialCategory === "string") {
    sets.push(`commercial_category = $${idx++}`);
    values.push(updates.commercialCategory);
  }
  if (typeof updates.compartmentalization === "string") {
    sets.push(`compartmentalization = $${idx++}`);
    values.push(updates.compartmentalization);
  }
  if (typeof updates.confort === "string") {
    sets.push(`confort = $${idx++}`);
    values.push(updates.confort);
  }
  if (typeof updates.level === "string") {
    sets.push(`level = $${idx++}`);
    values.push(updates.level);
  }
  if (typeof updates.constructionYear === "string") {
    sets.push(`construction_year = $${idx++}`);
    values.push(updates.constructionYear);
  }
  if (typeof updates.propertyCondition === "string") {
    sets.push(`property_condition = $${idx++}`);
    values.push(updates.propertyCondition);
  }
  if (typeof updates.address === "string") {
    sets.push(`address = $${idx++}`);
    values.push(updates.address);
  }
  if (typeof updates.city === "string") {
    sets.push(`city = $${idx++}`);
    values.push(updates.city);
  }
  if (typeof updates.neighborhood === "string") {
    sets.push(`neighborhood = $${idx++}`);
    values.push(updates.neighborhood);
  }
  if (typeof updates.postalCode === "string") {
    sets.push(`postal_code = $${idx++}`);
    values.push(updates.postalCode);
  }
  if (Array.isArray(updates.highlights)) {
    sets.push(`highlights = $${idx++}`);
    values.push(updates.highlights);
  }
  if (typeof updates.description === "string") {
    sets.push(`description = $${idx++}`);
    values.push(updates.description);
  }
  if (Array.isArray(updates.mediaFiles)) {
    sets.push(`media_files = $${idx++}`);
    values.push(updates.mediaFiles);
  }
  if (typeof updates.contactName === "string") {
    sets.push(`contact_name = $${idx++}`);
    values.push(updates.contactName);
  }
  if (typeof updates.contactEmail === "string") {
    sets.push(`contact_email = $${idx++}`);
    values.push(updates.contactEmail);
  }
  if (typeof updates.contactPhone === "string") {
    sets.push(`contact_phone = $${idx++}`);
    values.push(updates.contactPhone);
  }
  if (typeof updates.contactAgency === "string") {
    sets.push(`contact_agency = $${idx++}`);
    values.push(updates.contactAgency);
  }
  if (
    typeof updates.latitude === "number" &&
    typeof updates.longitude === "number"
  ) {
    sets.push(
      `location = ST_SetSRID(ST_MakePoint($${idx++}, $${idx++}), 4326)::geography`
    );
    values.push(updates.longitude, updates.latitude);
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
      RETURNING id, owner_id, listing_intent, listing_title, desired_price,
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
