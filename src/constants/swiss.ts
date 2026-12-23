/** Civil time zone used for Swiss observations and local dates. */
export const swissTimeZone = 'Europe/Zurich';

/** Coordinate ranges accepted by the Swiss location and elevation tools (WGS84 / LV95). */
export const swissCoordinates = {
  latitude: { min: 45.7, max: 47.95 },
  longitude: { min: 5.85, max: 10.55 },
  easting: { min: 2_385_000, max: 2_935_000 },
  northing: { min: 974_000, max: 1_404_000 },
} as const;
