export interface RoutePointLike {
  lat: number;
  lng: number;
  accuracyMeters?: number | null;
  capturedAt: string;
}

const MAX_ACCURACY_METERS = 50;
const MAX_IMPLIED_SPEED_KMH = 150;
const MIN_SPIKE_DISTANCE_METERS = 50;

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  return haversineMeters(a, b) / 1000;
}

/**
 * Filters raw GPS points for polyline rendering and distance calculation
 * without mutating the underlying raw log.
 *
 * Drops:
 * - Points with numeric accuracyMeters > 50m (null/undefined kept if speed check passes)
 * - Exact duplicate timestamps or coordinates
 * - Implied-speed spikes > 150 km/h when jump distance > 50m
 */
export function filterRoutePoints<T extends RoutePointLike>(points: T[]): T[] {
  if (points.length <= 1) {
    return points.filter(
      (p) =>
        p.accuracyMeters === null ||
        p.accuracyMeters === undefined ||
        p.accuracyMeters <= MAX_ACCURACY_METERS,
    );
  }

  const ordered = [...points].sort((a, b) => {
    const ta = Date.parse(a.capturedAt);
    const tb = Date.parse(b.capturedAt);
    if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
    if (Number.isNaN(ta)) return 1;
    if (Number.isNaN(tb)) return -1;
    return ta - tb;
  });

  const accepted: T[] = [];
  let lastAcceptedTs: number | null = null;

  for (const point of ordered) {
    if (
      point.accuracyMeters !== null &&
      point.accuracyMeters !== undefined &&
      point.accuracyMeters > MAX_ACCURACY_METERS
    ) {
      continue;
    }

    const ts = Date.parse(point.capturedAt);
    const last = accepted[accepted.length - 1];

    if (last) {
      if (last.lat === point.lat && last.lng === point.lng) {
        continue;
      }
      if (!Number.isNaN(ts) && lastAcceptedTs !== null) {
        if (ts === lastAcceptedTs) {
          continue;
        }
        const dtSeconds = (ts - lastAcceptedTs) / 1000;
        if (dtSeconds > 0) {
          const distMeters = haversineMeters(last, point);
          const impliedSpeedKmh = (distMeters / dtSeconds) * 3.6;
          if (distMeters > MIN_SPIKE_DISTANCE_METERS && impliedSpeedKmh > MAX_IMPLIED_SPEED_KMH) {
            continue;
          }
        }
      }
    }

    accepted.push(point);
    lastAcceptedTs = Number.isNaN(ts) ? null : ts;
  }

  return accepted;
}
