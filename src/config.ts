/**
 * Настройки приложения.
 * Сервис: nipd.by, eLiteGIS MapServer с двумя слоями (0 — остановки, 1 — маршруты).
 */
export const SERVICE_URL =
  'https://nipd.by/elitegis/rest/services/ec_MART/VeiwmyautoMarkets/MapServer';

export const LAYERS = {
  stops: 0,
  routes: 1,
} as const;

/** Часовой пояс расписаний — Беларусь, UTC+3 (перехода на летнее время нет). */
export const TIME_ZONE = 'Europe/Minsk';

/** Ключ API сервиса maps.by (публичный ключ из документации сервиса). */
const MAPS_BY_KEY =
  '$2a$10$5YxlFLyokKfQDVWrShiNVOwd6I5LeM5uul8KIsZ4blZCxSIPUcA0S*$2a$10$5YxlFLyokKfQDVWrShiNVOtZ9jBbOMvBRH.8nq7.A9V/xKLPZsQJK';

export type BasemapId = 'nav' | 'mmm' | 'aerial';

export type BasemapDefinition = {
  id: BasemapId;
  /** Полное название для подсказки. */
  title: string;
  /** Короткое название для интерфейса. */
  short: string;
  /** Шаблон тайлов; порядок осей — {z}/{y}/{x}. */
  url: string;
  attributions: string;
  maxZoom: number;
};

export const BASEMAPS: BasemapDefinition[] = [
  {
    id: 'nav',
    title: 'Навигационная карта',
    short: 'Навигационная',
    url: `https://api.maps.by/api/wmts/noLabel/QGIS/{z}/{y}/{x}?apiKey=${encodeURIComponent(
      MAPS_BY_KEY,
    )}`,
    attributions: '© maps.by',
    maxZoom: 17,
  },
  {
    id: 'mmm',
    title: 'Мультимасштабная карта',
    short: 'Мультимасштабная',
    url: 'https://nipd.by/elitegis/ogc/ec_Belgeodesy/mmm/tile/default/default28mm/{z}/{y}/{x}',
    attributions: '© nipd.by, Белгеодезия',
    maxZoom: 17,
  },
  {
    id: 'aerial',
    title: 'Мозаика аэрофото',
    short: 'Аэрофото',
    url: 'https://nipd.by/elitegis/ogc/Base_maps/dzz_mp/tile/default/default28mm/{z}/{y}/{x}',
    attributions: '© nipd.by, Белгеодезия',
    maxZoom: 18,
  },
];

/** Навигационная карта включена по умолчанию. */
export const DEFAULT_BASEMAP: BasemapId = 'nav';

/** Остановка считается «прибудет в течение часа», если до прибытия меньше 60 минут. */
export const SOON_MINUTES = 60;

/** Остановки показываются при масштабе крупнее ~1:640 000 (как в исходном сервисе). */
export const STOP_MAX_RESOLUTION = 170;

/** Адреса остановок подписываются с zoom 15 (разрешение EPSG:3857 ≈ 4.78 м/пиксель). */
export const STOP_ADDRESS_LABEL_MAX_RESOLUTION = 4.78;

export const REFRESH_INTERVAL_MS = 60 * 1000;
export const STATE_TICK_MS = 20 * 1000;

export const INITIAL_VIEW = {
  center: [30.233, 53.48] as [number, number],
  zoom: 10,
};

/** Цвета организаций из стиля исходного сервиса (слегка затемнены для светлой подложки). */
export const ORG_COLORS: Record<string, string> = {
  'ИП Кузьменков А.А.': '#4faa3a',
  'Могилевское районное потребительское общество': '#6745ce',
  'ОАО "Булочно-кондитерская компания "Домочай"': '#c8454c',
  'РУП Белпочта': '#0e9aa6',
};

export const ORG_ORDER = Object.keys(ORG_COLORS);

const FALLBACK_COLORS = ['#2563eb', '#db2777', '#ea580c', '#0d9488', '#7c3aed', '#ca8a04'];

/** Приводит название организации к виду, пригодному для сравнения (кавычки, регистр, пробелы). */
export function normalizeOrg(name: string): string {
  return name
    .toLowerCase()
    .replace(/[«»"“”'’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function colorForOrg(org: string | null | undefined): string {
  if (!org) return '#64748b';
  const known = ORG_COLORS[org];
  if (known) return known;

  let hash = 0;
  for (let i = 0; i < org.length; i += 1) {
    hash = (hash * 31 + org.charCodeAt(i)) | 0;
  }
  return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length]!;
}
