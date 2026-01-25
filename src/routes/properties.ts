import { Router } from "express";
import { pool } from "../db";
import {
  buildNearbyAmenitiesQuery,
  buildSearchPropertiesQuery,
  buildUpdatePropertyQuery,
  DELETE_PROPERTY_SQL,
  INSERT_PROPERTY_SQL,
  LIST_PROPERTIES_BY_OWNER_SQL,
  LIST_RECENT_PROPERTIES_SQL,
  SELECT_PROPERTY_LOCATION_SQL,
  UPDATE_PROPERTY_NEARBY_SQL
} from "../queries/properties";
import { SELECT_PROPERTY_BY_ID_SQL } from "../queries/properties/sql";
import {
  parseBbox,
  parseBoundedInt,
  sanitizeStringArray,
  toFiniteNumber,
  toNonEmptyString
} from "../utils/validation";
import {
  buildPropertyImageKey,
  createPresignedUploadUrl,
  createPresignedReadUrl,
  getS3Config
} from "../utils/s3";

const router = Router();
const MEDIA_URL_EXPIRES_IN = 300;

type PropertyRow = {
  lat?: unknown;
  lng?: unknown;
  media_files?: unknown;
};

function addPropertyAliases<T extends PropertyRow>(row: T): T & {
  latitude?: unknown;
  longitude?: unknown;
  mediaFiles?: unknown;
} {
  const withAliases: T & {
    latitude?: unknown;
    longitude?: unknown;
    mediaFiles?: unknown;
  } = { ...row };

  if (row.lat !== undefined) {
    withAliases.latitude = row.lat;
  }

  if (row.lng !== undefined) {
    withAliases.longitude = row.lng;
  }

  if (Array.isArray(row.media_files)) {
    withAliases.mediaFiles = row.media_files;
  }

  return withAliases;
}

function attachMediaUrls<T extends { media_files?: unknown }>(rows: T[]): T[] {
  return rows.map((row) => {
    if (!Array.isArray(row.media_files)) {
      return addPropertyAliases(row as T & PropertyRow) as T;
    }

    const updatedRow = {
      ...row,
      media_files: row.media_files.map((key: string) =>
        createPresignedReadUrl({
          key,
          expiresIn: MEDIA_URL_EXPIRES_IN
        }).url
      )
    } as T & PropertyRow;

    return addPropertyAliases(updatedRow) as T;
  });
}

// Create a presigned URL for property image reads
router.get("/api/properties/presigned-url", async (req, res, next) => {
  try {
    const key = toNonEmptyString(req.query.key);
    if (!key) {
      return res.status(400).json({ error: "key required" });
    }

    const { error } = getS3Config();
    if (error) {
      return res.status(500).json({ error });
    }

    const payload = createPresignedReadUrl({
      key,
      expiresIn: MEDIA_URL_EXPIRES_IN
    });

    return res.json(payload);
  } catch (err) {
    return next(err);
  }
});

// Create a presigned URL for property image uploads
router.post("/api/properties/presigned-url", async (req, res, next) => {
  try {
    const { ownerId, fileName, contentType, expiresIn } = req.body ?? {};

    const safeFileName = toNonEmptyString(fileName);
    if (!safeFileName) {
      return res.status(400).json({ error: "fileName required" });
    }

    const safeContentType = toNonEmptyString(contentType);
    if (!safeContentType) {
      return res.status(400).json({ error: "contentType required" });
    }
    if (!safeContentType.startsWith("image/")) {
      return res.status(400).json({ error: "contentType must be an image/* type" });
    }

    const { error } = getS3Config();
    if (error) {
      return res.status(500).json({ error });
    }

    const safeOwnerId = toNonEmptyString(ownerId);
    const safeExpiresIn = parseBoundedInt(expiresIn ?? 900, 900, 60, 3600);

    const key = buildPropertyImageKey(safeOwnerId, safeFileName);
    const payload = createPresignedUploadUrl({
      key,
      contentType: safeContentType,
      expiresIn: safeExpiresIn
    });

    return res.json(payload);
  } catch (err) {
    return next(err);
  }
});

// Create property
// NOTE: owner_id is passed in body for now. Once you add auth, derive owner_id from JWT/session.
router.post("/api/properties", async (req, res, next) => {
  try {
    const {
      ownerId,
      listingIntent,
      listingTitle,
      desiredPrice,
      propertyType,
      useMapLocation,
      latitude,
      longitude,
      rooms,
      bedrooms,
      bathrooms,
      squareFeet,
      houseSquareMeters,
      landSquareMeters,
      landType,
      landClassification,
      landFrontage,
      houseType,
      levelsAboveParter,
      houseLevels,
      commercialCategory,
      compartmentalization,
      confort,
      level,
      constructionYear,
      propertyCondition,
      address,
      city,
      neighborhood,
      postalCode,
      highlights,
      description,
      mediaKeys,
      images,
      contactName,
      contactEmail,
      contactPhone,
      contactAgency,
      lat,
      lng,
      price
    } = req.body ?? {};

    const safeOwnerId = '1';
    const safeListingIntent = toNonEmptyString(listingIntent);
    if (!safeListingIntent) {
      return res.status(400).json({ error: "listingIntent required" });
    }
    const safeListingTitle = toNonEmptyString(listingTitle);
    if (!safeListingTitle) {
      return res.status(400).json({ error: "listingTitle required" });
    }
    const safeDesiredPrice = toFiniteNumber(desiredPrice ?? price);
    if (safeDesiredPrice === null) {
      return res.status(400).json({ error: "desiredPrice required" });
    }
    const safePropertyType = toNonEmptyString(propertyType);
    if (!safePropertyType) {
      return res.status(400).json({ error: "propertyType required" });
    }
    const safeLat = toFiniteNumber(latitude ?? lat);
    const safeLng = toFiniteNumber(longitude ?? lng);
    if (safeLat === null || safeLng === null) {
      return res.status(400).json({ error: "lat/lng required" });
    }

    const safeRooms = toFiniteNumber(rooms);
    const safeBedrooms = toFiniteNumber(bedrooms);
    const safeBathrooms = toFiniteNumber(bathrooms);
    const safeSquareFeet = toFiniteNumber(squareFeet);
    const safeHouseSquareMeters = toFiniteNumber(houseSquareMeters);
    const safeLandSquareMeters = toFiniteNumber(landSquareMeters);
    const safeLandType = toNonEmptyString(landType);
    const safeLandClassification = toNonEmptyString(landClassification);
    const safeLandFrontage = toFiniteNumber(landFrontage);
    const safeHouseType = toNonEmptyString(houseType);
    const safeLevelsAboveParter = toFiniteNumber(levelsAboveParter);
    const safeHouseLevels = sanitizeStringArray(houseLevels);
    const safeCommercialCategory = toNonEmptyString(commercialCategory);
    const safeCompartmentalization = toNonEmptyString(compartmentalization);
    const safeConfort = toNonEmptyString(confort);
    const safeLevel = toNonEmptyString(level);
    const safeConstructionYear = toNonEmptyString(constructionYear);
    const safePropertyCondition = toNonEmptyString(propertyCondition);
    const safeAddress = toNonEmptyString(address);
    const safeCity = toNonEmptyString(city);
    const safeNeighborhood = toNonEmptyString(neighborhood);
    const safePostalCode = toNonEmptyString(postalCode);
    const safeHighlights = sanitizeStringArray(highlights);
    const safeDescription = toNonEmptyString(description);
    const safeMediaKeys = toNonEmptyString(mediaKeys);
    const safeContactName = toNonEmptyString(contactName);
    const safeContactEmail = toNonEmptyString(contactEmail);
    const safeContactPhone = toNonEmptyString(contactPhone);
    const safeContactAgency = toNonEmptyString(contactAgency);
    const safeUseMapLocation =
      typeof useMapLocation === "boolean" ? useMapLocation : null;

    const r = await pool.query(INSERT_PROPERTY_SQL, [
      safeOwnerId,
      safeListingIntent,
      safeListingTitle,
      safeDesiredPrice,
      safePropertyType,
      safeUseMapLocation,
      safeRooms ?? null,
      safeBedrooms ?? null,
      safeBathrooms ?? null,
      safeSquareFeet ?? null,
      safeHouseSquareMeters ?? null,
      safeLandSquareMeters ?? null,
      safeLandType,
      safeLandClassification,
      safeLandFrontage ?? null,
      safeHouseType,
      safeLevelsAboveParter ?? null,
      safeHouseLevels,
      safeCommercialCategory,
      safeCompartmentalization,
      safeConfort,
      safeLevel,
      safeConstructionYear,
      safePropertyCondition,
      safeAddress,
      safeCity,
      safeNeighborhood,
      safePostalCode,
      safeHighlights,
      safeDescription,
      mediaKeys,
      safeContactName,
      safeContactEmail,
      safeContactPhone,
      safeContactAgency,
      safeLng,
      safeLat
    ]);
    return res.status(201).json(addPropertyAliases(r.rows[0] as PropertyRow));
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

    return res.json(attachMediaUrls(r.rows));
  } catch (err) {
    return next(err);
  }
});

// List newest properties for carousel/pagination
router.get("/api/properties/new", async (req, res, next) => {
  try {
    const { limit = "8", offset = "0" } = req.query as Record<string, string>;
    const lim = parseBoundedInt(limit, 8, 1, 50);
    const off = parseBoundedInt(offset, 0, 0, Number.MAX_SAFE_INTEGER);

    const r = await pool.query(LIST_RECENT_PROPERTIES_SQL, [lim, off]);
    return res.json(attachMediaUrls(r.rows));
  } catch (err) {
    return next(err);
  }
});

// Public search with filters (price/rooms/sqm/level + optional bbox + optional "near amenity category within X meters")
router.get("/api/properties/search", async (req, res, next) => {
  try {
    const q = req.query as Record<string, string>;

    const minDesiredPrice = toFiniteNumber(q.minDesiredPrice ?? q.minPrice);
    const maxDesiredPrice = toFiniteNumber(q.maxDesiredPrice ?? q.maxPrice);
    const rooms = toFiniteNumber(q.rooms);
    const bedrooms = toFiniteNumber(q.bedrooms);
    const bathrooms = toFiniteNumber(q.bathrooms);
    const minSquareFeet = toFiniteNumber(q.minSquareFeet);
    const maxSquareFeet = toFiniteNumber(q.maxSquareFeet);
    const minHouseSquareMeters = toFiniteNumber(q.minHouseSquareMeters);
    const maxHouseSquareMeters = toFiniteNumber(q.maxHouseSquareMeters);
    const minLandSquareMeters = toFiniteNumber(q.minLandSquareMeters);
    const maxLandSquareMeters = toFiniteNumber(q.maxLandSquareMeters);
    const minLandFrontage = toFiniteNumber(q.minLandFrontage);
    const maxLandFrontage = toFiniteNumber(q.maxLandFrontage);
    const minLevelsAboveParter = toFiniteNumber(q.minLevelsAboveParter);
    const maxLevelsAboveParter = toFiniteNumber(q.maxLevelsAboveParter);
    const level = toNonEmptyString(q.level);
    const listingIntent = toNonEmptyString(q.listingIntent);
    const propertyType = toNonEmptyString(q.propertyType);
    const location = toNonEmptyString(q.location);
    const city = toNonEmptyString(q.city);
    const neighborhood = toNonEmptyString(q.neighborhood);
    const landType = toNonEmptyString(q.landType);
    const landClassification = toNonEmptyString(q.landClassification);
    const houseType = toNonEmptyString(q.houseType);
    const commercialCategory = toNonEmptyString(q.commercialCategory);

    // bbox: west,south,east,north (lng/lat)
    const bbox = parseBbox(q.bbox);

    // proximity filter
    const nearCategory = toNonEmptyString(q.nearCategory); // e.g. "SCHOOL"
    const nearDistanceM = toFiniteNumber(q.nearDistanceM);

    const limit = parseBoundedInt(q.limit ?? 20, 20, 1, 200);
    const offset = parseBoundedInt(q.offset ?? 0, 0, 0, Number.MAX_SAFE_INTEGER);

    const searchQuery = buildSearchPropertiesQuery({
      minDesiredPrice,
      maxDesiredPrice,
      rooms,
      bedrooms,
      bathrooms,
      minSquareFeet,
      maxSquareFeet,
      minHouseSquareMeters,
      maxHouseSquareMeters,
      minLandSquareMeters,
      maxLandSquareMeters,
      minLandFrontage,
      maxLandFrontage,
      minLevelsAboveParter,
      maxLevelsAboveParter,
      level,
      listingIntent,
      propertyType,
      location,
      city,
      neighborhood,
      landType,
      landClassification,
      houseType,
      commercialCategory,
      bbox,
      nearCategory,
      nearDistanceM,
      limit,
      offset
    });

    const r = await pool.query(searchQuery.text, searchQuery.values);
    return res.json(attachMediaUrls(r.rows));
  } catch (err) {
    return next(err);
  }
});

// Get property details
router.get("/api/properties/:id", async (req, res, next) => {
  try {
    const id = toFiniteNumber(req.params.id);
    if (id === null) {
      return res.status(400).json({ error: "invalid id" });
    }

    const r = await pool.query(SELECT_PROPERTY_BY_ID_SQL, [id]);
    if (r.rowCount === 0) {
      return res.status(404).json({ error: "Not found" });
    }

    const [row] = attachMediaUrls(r.rows);
    return res.json(row);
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

    const {
      listingIntent,
      listingTitle,
      desiredPrice,
      propertyType,
      useMapLocation,
      rooms,
      bedrooms,
      bathrooms,
      squareFeet,
      houseSquareMeters,
      landSquareMeters,
      landType,
      landClassification,
      landFrontage,
      houseType,
      levelsAboveParter,
      houseLevels,
      commercialCategory,
      compartmentalization,
      confort,
      level,
      constructionYear,
      propertyCondition,
      address,
      city,
      neighborhood,
      postalCode,
      highlights,
      description,
      mediaFiles,
      images,
      contactName,
      contactEmail,
      contactPhone,
      contactAgency,
      latitude,
      longitude,
      lat,
      lng
    } = req.body ?? {};

    const safeLatitude = toFiniteNumber(latitude ?? lat);
    const safeLongitude = toFiniteNumber(longitude ?? lng);
    if ((safeLatitude === null) !== (safeLongitude === null)) {
      return res.status(400).json({ error: "lat/lng must be provided together" });
    }

    const updateQuery = buildUpdatePropertyQuery(id, {
      listingIntent: toNonEmptyString(listingIntent) ?? undefined,
      listingTitle: toNonEmptyString(listingTitle) ?? undefined,
      desiredPrice: toFiniteNumber(desiredPrice) ?? undefined,
      propertyType: toNonEmptyString(propertyType) ?? undefined,
      useMapLocation:
        typeof useMapLocation === "boolean" ? useMapLocation : undefined,
      rooms: toFiniteNumber(rooms) ?? undefined,
      bedrooms: toFiniteNumber(bedrooms) ?? undefined,
      bathrooms: toFiniteNumber(bathrooms) ?? undefined,
      squareFeet: toFiniteNumber(squareFeet) ?? undefined,
      houseSquareMeters: toFiniteNumber(houseSquareMeters) ?? undefined,
      landSquareMeters: toFiniteNumber(landSquareMeters) ?? undefined,
      landType: toNonEmptyString(landType) ?? undefined,
      landClassification: toNonEmptyString(landClassification) ?? undefined,
      landFrontage: toFiniteNumber(landFrontage) ?? undefined,
      houseType: toNonEmptyString(houseType) ?? undefined,
      levelsAboveParter: toFiniteNumber(levelsAboveParter) ?? undefined,
      houseLevels: Array.isArray(houseLevels)
        ? sanitizeStringArray(houseLevels)
        : undefined,
      commercialCategory: toNonEmptyString(commercialCategory) ?? undefined,
      compartmentalization: toNonEmptyString(compartmentalization) ?? undefined,
      confort: toNonEmptyString(confort) ?? undefined,
      level: toNonEmptyString(level) ?? undefined,
      constructionYear: toNonEmptyString(constructionYear) ?? undefined,
      propertyCondition: toNonEmptyString(propertyCondition) ?? undefined,
      address: toNonEmptyString(address) ?? undefined,
      city: toNonEmptyString(city) ?? undefined,
      neighborhood: toNonEmptyString(neighborhood) ?? undefined,
      postalCode: toNonEmptyString(postalCode) ?? undefined,
      highlights: Array.isArray(highlights)
        ? sanitizeStringArray(highlights)
        : undefined,
      description: toNonEmptyString(description) ?? undefined,
      mediaFiles: Array.isArray(mediaFiles ?? images)
        ? sanitizeStringArray(mediaFiles ?? images)
        : undefined,
      contactName: toNonEmptyString(contactName) ?? undefined,
      contactEmail: toNonEmptyString(contactEmail) ?? undefined,
      contactPhone: toNonEmptyString(contactPhone) ?? undefined,
      contactAgency: toNonEmptyString(contactAgency) ?? undefined,
      latitude: safeLatitude ?? undefined,
      longitude: safeLongitude ?? undefined
    });

    if (!updateQuery) {
      return res.status(400).json({ error: "no valid fields to update" });
    }

    const r = await pool.query(updateQuery.text, updateQuery.values);

    if (r.rowCount === 0) {
      return res.status(404).json({ error: "Not found" });
    }
    return res.json(addPropertyAliases(r.rows[0] as PropertyRow));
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
