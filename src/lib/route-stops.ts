import type { Coordinate } from 'ol/coordinate';
import type Feature from 'ol/Feature';
import type MultiLineString from 'ol/geom/MultiLineString';
import type Point from 'ol/geom/Point';
import { normalizeOrg } from '../config';
import { parseDays, type ScheduleEntry } from './schedule';

export type RouteStopItem = {
  feature: Feature<Point>;
  address: string;
  /** Начало стоянки, минуты от начала суток. */
  start: number;
  /** Конец стоянки, минуты от начала суток. */
  end: number;
};

/** Допуск привязки остановки к линии маршрута, метры EPSG:3857 (~140 м на земле). */
const MAX_DISTANCE = 240;

function distanceToLines(lines: Coordinate[][], point: Coordinate): number {
  let minSquared = Number.POSITIVE_INFINITY;

  for (const line of lines) {
    for (let i = 0; i < line.length - 1; i += 1) {
      const a = line[i];
      const b = line[i + 1];
      if (!a || !b) continue;

      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const lengthSquared = dx * dx + dy * dy;
      const t = lengthSquared
        ? Math.max(
            0,
            Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared),
          )
        : 0;

      const px = a[0] + t * dx;
      const py = a[1] + t * dy;
      const distanceSquared = (point[0] - px) ** 2 + (point[1] - py) ** 2;

      if (distanceSquared < minSquared) minSquared = distanceSquared;
    }
  }

  return Math.sqrt(minSquared);
}

/**
 * Остановки маршрута: та же организация, день недели из расписания маршрута
 * и остановка расположена рядом с линией маршрута. Сортировка — по времени стоянки.
 */
export function buildRouteStops(
  route: Feature<MultiLineString>,
  stops: Feature<Point>[],
): RouteStopItem[] {
  const geometry = route.getGeometry();
  const routeOrg = String(route.get('org') ?? '');
  const days = parseDays(String(route.get('schedule') ?? ''));
  if (!geometry || !routeOrg || days.size === 0) return [];

  const normalizedRouteOrg = normalizeOrg(routeOrg);
  const extent = geometry.getExtent();
  const minX = extent[0]! - MAX_DISTANCE;
  const minY = extent[1]! - MAX_DISTANCE;
  const maxX = extent[2]! + MAX_DISTANCE;
  const maxY = extent[3]! + MAX_DISTANCE;
  const lines = geometry.getCoordinates();

  const items: RouteStopItem[] = [];

  for (const stop of stops) {
    const orgs = (stop.get('orgs') as string[] | undefined) ?? [];
    if (!orgs.includes(routeOrg)) continue;

    const coordinate = stop.getGeometry()?.getCoordinates();
    if (!coordinate) continue;
    if (coordinate[0] < minX || coordinate[0] > maxX) continue;
    if (coordinate[1] < minY || coordinate[1] > maxY) continue;

    const entries = (stop.get('entries') as ScheduleEntry[] | undefined) ?? [];
    const entry = entries.find(
      (item) =>
        days.has(item.day) && normalizeOrg(item.org) === normalizedRouteOrg,
    );
    if (!entry) continue;

    if (distanceToLines(lines, coordinate) > MAX_DISTANCE) continue;

    items.push({
      feature: stop,
      address: String(stop.get('address') ?? 'Остановка автолавки'),
      start: entry.start,
      end: entry.end,
    });
  }

  items.sort(
    (a, b) => a.start - b.start || a.address.localeCompare(b.address, 'ru'),
  );

  return items;
}
