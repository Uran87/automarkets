import { SERVICE_URL } from '../config';

export type StopAttributes = {
  address: string | null;
  schedule: string | null;
  time_to_arrival_text: string | null;
};

export type RouteAttributes = {
  id: number;
  ObjectName: string | null;
  Route: string | null;
  shadule: string | null;
};

type ArcgisPoint = { x: number; y: number };
type ArcgisPolyline = { paths: number[][][] };

type ArcgisFeature<P, G> = {
  attributes: P;
  geometry?: G;
};

type ArcgisResponse<P, G> = {
  features?: ArcgisFeature<P, G>[];
  error?: { message?: string };
  exceededTransferLimit?: boolean;
};

async function queryAll<P, G>(
  layerId: number,
  outFields = '*',
): Promise<ArcgisFeature<P, G>[]> {
  const features: ArcgisFeature<P, G>[] = [];
  let offset = 0;

  // Данных немного (197 остановок, 28 маршрутов), но пагинация соблюдает maxRecordCount сервиса.
  for (;;) {
    const params = new URLSearchParams({
      where: '1=1',
      outFields,
      returnGeometry: 'true',
      outSR: '4326',
      f: 'json',
      resultOffset: String(offset),
      resultRecordCount: '1000',
    });

    const response = await fetch(`${SERVICE_URL}/${layerId}/query?${params.toString()}`, {
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`Сервис вернул HTTP ${response.status}`);
    }

    const data = (await response.json()) as ArcgisResponse<P, G>;

    if (data.error) {
      throw new Error(data.error.message || 'Ошибка сервиса');
    }

    const batch = data.features ?? [];
    features.push(...batch);

    if (!data.exceededTransferLimit || batch.length === 0) break;
    offset += batch.length;
  }

  return features;
}

export function fetchStops() {
  return queryAll<StopAttributes, ArcgisPoint>(0);
}

export function fetchRoutes() {
  return queryAll<RouteAttributes, ArcgisPolyline>(1);
}

/**
 * Разбирает строку вида «3 д 0 ч 16 мин» в количество минут.
 * Используется как резервный источник, если расписание не удалось разобрать.
 */
export function parseArrivalText(text?: string | null): number | null {
  if (!text) return null;

  if (/прибыл|на месте|на остановке/i.test(text)) return 0;

  let total = 0;
  let found = false;

  for (const match of text.matchAll(/(\d+)\s*(д|ч|мин)/g)) {
    found = true;
    const value = Number(match[1]);
    const unit = match[2];

    if (unit === 'д') total += value * 1440;
    else if (unit === 'ч') total += value * 60;
    else total += value;
  }

  return found ? total : null;
}
