import { PROPERTY_RETURNING_COLUMNS } from "./sql";
import type { PropertyUpdateFields, QueryValues } from "./types";
import { addUpdateField, type SqlUpdateBuilder } from "./utils";

export function buildUpdatePropertyQuery(
  id: number,
  updates: PropertyUpdateFields
): { text: string; values: QueryValues } | null {
  const builder: SqlUpdateBuilder = {
    sets: [],
    values: [],
    nextIndex: 1
  };

  addUpdateField(
    builder,
    "listing_intent",
    updates.listingIntent,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "listing_title",
    updates.listingTitle,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "desired_price",
    updates.desiredPrice,
    (value) => typeof value === "number"
  );
  addUpdateField(
    builder,
    "property_type",
    updates.propertyType,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "use_map_location",
    updates.useMapLocation,
    (value) => typeof value === "boolean"
  );
  addUpdateField(builder, "rooms", updates.rooms, (value) => typeof value === "number");
  addUpdateField(
    builder,
    "bedrooms",
    updates.bedrooms,
    (value) => typeof value === "number"
  );
  addUpdateField(
    builder,
    "bathrooms",
    updates.bathrooms,
    (value) => typeof value === "number"
  );
  addUpdateField(
    builder,
    "square_feet",
    updates.squareFeet,
    (value) => typeof value === "number"
  );
  addUpdateField(
    builder,
    "house_square_meters",
    updates.houseSquareMeters,
    (value) => typeof value === "number"
  );
  addUpdateField(
    builder,
    "land_square_meters",
    updates.landSquareMeters,
    (value) => typeof value === "number"
  );
  addUpdateField(
    builder,
    "land_type",
    updates.landType,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "land_classification",
    updates.landClassification,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "land_frontage",
    updates.landFrontage,
    (value) => typeof value === "number"
  );
  addUpdateField(
    builder,
    "house_type",
    updates.houseType,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "levels_above_parter",
    updates.levelsAboveParter,
    (value) => typeof value === "number"
  );
  addUpdateField(
    builder,
    "house_levels",
    updates.houseLevels,
    Array.isArray
  );
  addUpdateField(
    builder,
    "commercial_category",
    updates.commercialCategory,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "compartmentalization",
    updates.compartmentalization,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "confort",
    updates.confort,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "level",
    updates.level,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "construction_year",
    updates.constructionYear,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "property_condition",
    updates.propertyCondition,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "address",
    updates.address,
    (value) => typeof value === "string"
  );
  addUpdateField(builder, "city", updates.city, (value) => typeof value === "string");
  addUpdateField(
    builder,
    "neighborhood",
    updates.neighborhood,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "postal_code",
    updates.postalCode,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "highlights",
    updates.highlights,
    Array.isArray
  );
  addUpdateField(
    builder,
    "description",
    updates.description,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "media_files",
    updates.mediaFiles,
    Array.isArray
  );
  addUpdateField(
    builder,
    "contact_name",
    updates.contactName,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "contact_email",
    updates.contactEmail,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "contact_phone",
    updates.contactPhone,
    (value) => typeof value === "string"
  );
  addUpdateField(
    builder,
    "contact_agency",
    updates.contactAgency,
    (value) => typeof value === "string"
  );

  if (
    typeof updates.latitude === "number" &&
    typeof updates.longitude === "number"
  ) {
    builder.sets.push(
      `location = ST_SetSRID(ST_MakePoint($${builder.nextIndex++}, $${builder.nextIndex++}), 4326)::geography`
    );
    builder.values.push(updates.longitude, updates.latitude);
  }

  if (!builder.sets.length) {
    return null;
  }

  const idIndex = builder.nextIndex++;
  builder.values.push(id);

  return {
    text: `
      UPDATE properties
      SET ${builder.sets.join(", ")}
      WHERE id = $${idIndex}
      RETURNING ${PROPERTY_RETURNING_COLUMNS}
    `,
    values: builder.values
  };
}
