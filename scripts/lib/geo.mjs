/**
 * Geospatial geometry utilities for campus boundary validation (WGS84).
 * Implements ray-casting point-in-polygon and local equirectangular
 * meter-accurate distance from a point to a polygon ring (for 30m buffer checks).
 */

const EARTH_RADIUS_M = 6371008.8;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Project [lng, lat] to local tangent-plane meters [x, y] relative to [refLng, refLat].
 */
function projectToLocalMeters([lng, lat], [refLng, refLat]) {
  const cosLat = Math.cos(toRad(refLat));
  const x = toRad(lng - refLng) * EARTH_RADIUS_M * cosLat;
  const y = toRad(lat - refLat) * EARTH_RADIUS_M;
  return [x, y];
}

/**
 * Check if point [lng, lat] is inside or on the boundary of a linear ring.
 */
export function isPointInRing(point, ring) {
  const [px, py] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];

    // Check exact vertex coincidence
    if (px === xi && py === yi) {
      return true;
    }

    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Check if point [lng, lat] lies inside a GeoJSON Polygon or MultiPolygon.
 */
export function isPointInGeometry(point, geometry) {
  if (!geometry) return false;
  if (geometry.type === 'Polygon') {
    return isPointInPolygonRings(point, geometry.coordinates);
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((rings) => isPointInPolygonRings(point, rings));
  }
  return false;
}

function isPointInPolygonRings(point, rings) {
  if (!rings || rings.length === 0) return false;
  if (!isPointInRing(point, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) {
    if (isPointInRing(point, rings[i])) return false;
  }
  return true;
}

/**
 * Distance in meters from point P to segment AB in local meter coordinates.
 */
function pointToSegmentDistanceMeters(p, a, b) {
  const [px, py] = p;
  const [ax, ay] = a;
  const [bx, by] = b;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}

/**
 * Compute minimum distance in meters from [lng, lat] to a GeoJSON Polygon/MultiPolygon.
 * Returns 0 if the point is inside the polygon; positive meters if outside.
 */
export function distanceToGeometryMeters(point, geometry) {
  if (isPointInGeometry(point, geometry)) {
    return 0;
  }
  const polygons =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates
        : [];

  const origin = [0, 0];
  let minDist = Infinity;

  for (const rings of polygons) {
    for (const ring of rings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const a = projectToLocalMeters(ring[i], point);
        const b = projectToLocalMeters(ring[i + 1], point);
        const d = pointToSegmentDistanceMeters(origin, a, b);
        if (d < minDist) {
          minDist = d;
        }
      }
    }
  }
  return minDist;
}

/**
 * Check if point [lng, lat] is inside geometry or within bufferMeters of its boundary.
 */
export function isPointWithinBufferedGeometry(point, geometry, bufferMeters = 30) {
  const distanceMeters = distanceToGeometryMeters(point, geometry);
  return {
    inside: distanceMeters <= bufferMeters,
    distanceMeters,
  };
}
