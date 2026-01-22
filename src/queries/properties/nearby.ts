export function buildNearbyAmenitiesQuery(includeCategoryFilter: boolean): string {
  const categoryFilterSql = includeCategoryFilter
    ? "AND a.category = ANY($2::text[])"
    : "";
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
