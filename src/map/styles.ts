import type { FeatureLike } from 'ol/Feature';
import {
  Circle as CircleStyle,
  Fill,
  Stroke,
  Style,
  Text,
} from 'ol/style';
import {
  STOP_ADDRESS_LABEL_MAX_RESOLUTION,
  STOP_MAX_RESOLUTION,
  colorForOrg,
} from '../config';
import type { StopState } from '../lib/schedule';
import { pinIcon } from './icons';

export const mapState = {
  visibleOrgs: new Set<string>(),
  selectedId: null as string | null,
  hoveredId: null as string | null,
};

export function isStopVisible(feature: FeatureLike): boolean {
  const orgs = (feature.get('orgs') as string[] | undefined) ?? [];
  if (orgs.length === 0) return true;
  return orgs.some((org) => mapState.visibleOrgs.has(org));
}

function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function glow(color: string, radius: number, zIndex = 5): Style {
  return new Style({
    image: new CircleStyle({
      radius,
      fill: new Fill({ color }),
      displacement: [0, -19],
    }),
    zIndex,
  });
}

const labelCache = new Map<string, Style>();

function minutesLabel(minutes: number, pinScale: number): Style {
  const rounded = Math.max(1, Math.floor(minutes));
  const offsetY = Math.round(-(42 * pinScale + 7));
  const key = `${rounded}|${offsetY}`;
  const cached = labelCache.get(key);
  if (cached) return cached;

  const style = new Style({
    text: new Text({
      text: `${rounded} мин`,
      font: '700 11px "Inter", "Segoe UI", system-ui, sans-serif',
      offsetY,
      textAlign: 'center',
      fill: new Fill({ color: '#92400e' }),
      backgroundFill: new Fill({ color: 'rgba(255, 255, 255, 0.96)' }),
      backgroundStroke: new Stroke({ color: 'rgba(245, 158, 11, 0.65)', width: 1 }),
      padding: [3, 5, 3, 5],
      overflow: false,
    }),
    zIndex: 60,
  });

  labelCache.set(key, style);
  return style;
}

export function stopStyle(
  feature: FeatureLike,
  resolution: number,
): Style | Style[] | undefined {
  if (resolution > STOP_MAX_RESOLUTION) return undefined;
  if (!isStopVisible(feature)) return undefined;

  const state = feature.get('state') as StopState | undefined;
  if (!state) return undefined;

  const id = feature.getId();
  const isSelected = mapState.selectedId !== null && mapState.selectedId === id;
  const isHovered = mapState.hoveredId !== null && mapState.hoveredId === id;
  const compact = resolution > 100;

  const styles: Style[] = [];

  if (isSelected) styles.push(glow('rgba(15, 23, 42, 0.2)', 23, 5));
  else if (isHovered) styles.push(glow('rgba(15, 23, 42, 0.12)', 21, 5));

  const baseZ = isSelected ? 50 : isHovered ? 45 : 20;

  if (state.status === 'arrived') {
    styles.push(glow('rgba(22, 163, 74, 0.18)', compact ? 15 : 20, baseZ + 6));
    styles.push(
      new Style({
        image: pinIcon('#16a34a', 'check', compact ? 0.95 : 1.12),
        zIndex: baseZ + 10,
      }),
    );
  } else if (state.status === 'soon') {
    const scale = compact ? 0.82 : 1.04;
    styles.push(
      new Style({ image: pinIcon('#f59e0b', 'clock', scale), zIndex: baseZ + 5 }),
    );
    if (state.minutes !== null) styles.push(minutesLabel(state.minutes, scale));
  } else {
    styles.push(
      new Style({
        image: pinIcon('#94a3b8', 'bus', compact ? 0.66 : 0.92),
        zIndex: baseZ,
      }),
    );
  }

  return styles;
}

const addressLabelCache = new Map<string, Style>();

/** Короткий адрес для подписи: без районного префикса. */
function shortAddress(address: string): string {
  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length > 1 && /р-н$/i.test(parts[0] ?? '')) parts.shift();

  return parts.join(', ') || address;
}

/** Подпись остановки адресом — с zoom 15. */
export function stopAddressStyle(
  feature: FeatureLike,
  resolution: number,
): Style | undefined {
  if (resolution > STOP_ADDRESS_LABEL_MAX_RESOLUTION) return undefined;
  if (!isStopVisible(feature)) return undefined;

  const address = String(feature.get('address') ?? '').trim();
  if (!address) return undefined;

  const text = shortAddress(address);
  const cached = addressLabelCache.get(text);
  if (cached) return cached;

  const style = new Style({
    text: new Text({
      text,
      font: '500 10px "Inter", "Segoe UI", system-ui, sans-serif',
      offsetY: 14,
      textAlign: 'center',
      fill: new Fill({ color: '#1e293b' }),
      stroke: new Stroke({ color: 'rgba(255, 255, 255, 0.92)', width: 4 }),
      overflow: false,
    }),
    zIndex: 90,
  });

  addressLabelCache.set(text, style);
  return style;
}

export function routeStyle(feature: FeatureLike): Style | Style[] | undefined {
  const org = feature.get('org') as string | null | undefined;
  if (org && !mapState.visibleOrgs.has(org)) return undefined;

  const id = feature.getId();
  const isSelected = mapState.selectedId !== null && mapState.selectedId === id;
  const isHovered = mapState.hoveredId !== null && mapState.hoveredId === id;
  const dimmed = mapState.selectedId !== null && !isSelected;
  const active = isSelected || isHovered;

  const color = String(feature.get('color') ?? colorForOrg(org));

  const casing = new Style({
    stroke: new Stroke({
      color: dimmed ? 'rgba(15, 23, 42, 0.04)' : 'rgba(15, 23, 42, 0.18)',
      width: active ? 11 : 7,
      lineCap: 'round',
      lineJoin: 'round',
    }),
  });

  const line = new Style({
    stroke: new Stroke({
      color: dimmed ? withAlpha(color, 0.25) : color,
      width: active ? 6.5 : 4,
      lineCap: 'round',
      lineJoin: 'round',
    }),
  });

  return [casing, line];
}
