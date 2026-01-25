import type { QueryValues, SearchFilters } from "./types";
import { addNumberFilter, addStringFilter, type SqlFilterBuilder } from "./utils";

export function buildSearchPropertiesQuery(filters: SearchFilters): {
  text: string;
  values: QueryValues;
} {
  const builder: SqlFilterBuilder = {
    where: [],
    values: [],
    nextIndex: 1
  };

  addNumberFilter(builder, "p.desired_price", ">=", filters.minDesiredPrice);
  addNumberFilter(builder, "p.desired_price", "<=", filters.maxDesiredPrice);
  addNumberFilter(builder, "p.rooms", "=", filters.rooms);
  addNumberFilter(builder, "p.bedrooms", "=", filters.bedrooms);
  addNumberFilter(builder, "p.bathrooms", "=", filters.bathrooms);
  addNumberFilter(builder, "p.square_feet", ">=", filters.minSquareFeet);
  addNumberFilter(builder, "p.square_feet", "<=", filters.maxSquareFeet);
  addNumberFilter(
    builder,
    "p.house_square_meters",
    ">=",
    filters.minHouseSquareMeters
  );
  addNumberFilter(
    builder,
    "p.house_square_meters",
    "<=",
    filters.maxHouseSquareMeters
  );
  addNumberFilter(
    builder,
    "p.land_square_meters",
    ">=",
    filters.minLandSquareMeters
  );
  addNumberFilter(
    builder,
    "p.land_square_meters",
    "<=",
    filters.maxLandSquareMeters
  );
  addNumberFilter(builder, "p.land_frontage", ">=", filters.minLandFrontage);
  addNumberFilter(builder, "p.land_frontage", "<=", filters.maxLandFrontage);
  addNumberFilter(
    builder,
    "p.levels_above_parter",
    ">=",
    filters.minLevelsAboveParter
  );
  addNumberFilter(
    builder,
    "p.levels_above_parter",
    "<=",
    filters.maxLevelsAboveParter
  );
  addStringFilter(builder, "p.level", filters.level);
  addStringFilter(builder, "p.listing_intent", filters.listingIntent);
  addStringFilter(builder, "p.property_type", filters.propertyType);
  addStringFilter(builder, "p.city", filters.city);
  addStringFilter(builder, "p.neighborhood", filters.neighborhood);
  addStringFilter(builder, "p.land_type", filters.landType);
  addStringFilter(builder, "p.land_classification", filters.landClassification);
  addStringFilter(builder, "p.house_type", filters.houseType);
  addStringFilter(builder, "p.commercial_category", filters.commercialCategory);

  if (filters.location && filters.location.trim()) {
    const locationIndex = builder.nextIndex++;
    builder.where.push(`
      (
        p.address ILIKE $${locationIndex}
        OR p.city ILIKE $${locationIndex}
        OR p.neighborhood ILIKE $${locationIndex}
      )
    `);
    builder.values.push(`%${filters.location.trim()}%`);
  }

  // Spatial bounding-box filter keeps the placeholder ordering predictable.
  if (filters.bbox) {
    builder.where.push(`
      ST_Intersects(
        p.location::geometry,
        ST_MakeEnvelope($${builder.nextIndex++}, $${builder.nextIndex++}, $${builder.nextIndex++}, $${builder.nextIndex++}, 4326)
      )
    `);
    builder.values.push(...filters.bbox);
  }

  // Nearby amenities filter is optional and depends on category + distance.
  if (
    typeof filters.nearCategory === "string" &&
    filters.nearCategory.trim() &&
    filters.nearDistanceM !== null &&
    Number.isFinite(filters.nearDistanceM)
  ) {
    builder.where.push(`
      EXISTS (
        SELECT 1
        FROM amenities a
        WHERE a.category = $${builder.nextIndex++}
          AND ST_DWithin(p.location, a.location, $${builder.nextIndex++})
      )
    `);
    builder.values.push(filters.nearCategory.trim(), filters.nearDistanceM);
  }

  const whereSql = builder.where.length ? `WHERE ${builder.where.join(" AND ")}` : "";

  const limitIndex = builder.nextIndex++;
  const offsetIndex = builder.nextIndex++;
  builder.values.push(filters.limit, filters.offset);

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
    LIMIT $${limitIndex} OFFSET $${offsetIndex}
  `;

  return { text, values: builder.values };
}
