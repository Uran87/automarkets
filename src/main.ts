import 'ol/ol.css';
import './style.css';

import Feature from 'ol/Feature';
import OlMap from 'ol/Map';
import View from 'ol/View';
import { defaults as defaultControls, ScaleLine } from 'ol/control';
import { createEmpty, extend, getCenter, containsCoordinate, isEmpty as isEmptyExtent } from 'ol/extent';
import MultiLineString from 'ol/geom/MultiLineString';
import Point from 'ol/geom/Point';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import { fromLonLat } from 'ol/proj';
import VectorSource from 'ol/source/Vector';
import XYZ from 'ol/source/XYZ';
import type { FeatureLike } from 'ol/Feature';
import type { Coordinate } from 'ol/coordinate';

import {
  BASEMAPS,
  DEFAULT_BASEMAP,
  INITIAL_VIEW,
  ORG_ORDER,
  REFRESH_INTERVAL_MS,
  STATE_TICK_MS,
  STOP_MAX_RESOLUTION,
  TIME_ZONE,
  colorForOrg,
  normalizeOrg,
  type BasemapDefinition,
  type BasemapId,
} from './config';
import { fetchRoutes, fetchStops, parseArrivalText } from './lib/arcgis';
import type { RouteAttributes, StopAttributes } from './lib/arcgis';
import { computeStopState, parseDays, parseSchedule } from './lib/schedule';
import type { ScheduleEntry, StopState } from './lib/schedule';
import { buildRouteStops, type RouteStopItem } from './lib/route-stops';
import { minskNow } from './lib/time';
import { isStopVisible, mapState, routeStyle, stopAddressStyle, stopStyle } from './map/styles';
import { buildRouteDetails, buildStopDetails } from './ui/details';
import { BasemapSwitcher } from './ui/basemaps';
import { OnlineBoard, type BoardItem } from './ui/board';
import { Panel, type OrgView, type RouteView } from './ui/panel';
import { Popup } from './ui/popup';
import { StopSearch } from './ui/search';

type StopFeature = Feature<Point>;
type RouteFeature = Feature<MultiLineString>;

type RawStop = { attributes: StopAttributes; geometry?: { x: number; y: number } };
type RawRoute = { attributes: RouteAttributes; geometry?: { paths: number[][][] } };

function dom<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Не найден элемент #${id}`);
  return node as T;
}

/* ------------------------------------------------------------------ */
/* Карта                                                              */
/* ------------------------------------------------------------------ */

const popup = new Popup(dom<HTMLElement>('popup'));

const stopSource = new VectorSource();
const routeSource = new VectorSource();

const stopLayer = new VectorLayer({
  source: stopSource,
  style: stopStyle,
  zIndex: 20,
});

const stopLabelLayer = new VectorLayer({
  source: stopSource,
  style: stopAddressStyle,
  declutter: true,
  zIndex: 21,
});

const routeLayer = new VectorLayer({
  source: routeSource,
  style: routeStyle,
  zIndex: 10,
});

function createBasemapLayer(definition: BasemapDefinition): TileLayer {
  return new TileLayer({
    source: new XYZ({
      url: definition.url,
      attributions: definition.attributions,
      maxZoom: definition.maxZoom,
      crossOrigin: 'anonymous',
      transition: 150,
    }),
    visible: definition.id === DEFAULT_BASEMAP,
    zIndex: 0,
  });
}

const basemapLayers = BASEMAPS.map(createBasemapLayer);

const map = new OlMap({
  target: 'map',
  layers: [...basemapLayers, routeLayer, stopLayer, stopLabelLayer],
  view: new View({
    center: fromLonLat(INITIAL_VIEW.center),
    zoom: INITIAL_VIEW.zoom,
    minZoom: 7,
    maxZoom: 18,
  }),
  controls: defaultControls({
    attributionOptions: { collapsible: false },
  }).extend([new ScaleLine({ units: 'metric', bar: false })]),
  overlays: [popup.overlay],
});

const basemapSwitcher = new BasemapSwitcher(BASEMAPS, DEFAULT_BASEMAP, (id) => setBasemap(id));

function setBasemap(id: BasemapId): void {
  BASEMAPS.forEach((definition, index) => {
    basemapLayers[index]?.setVisible(definition.id === id);
  });
  basemapSwitcher.setActive(id);
}

// Удобный доступ к карте при разработке (в production-сборке отсутствует).
if (import.meta.env.DEV) {
  (window as unknown as { __map?: OlMap }).__map = map;
}

/* ------------------------------------------------------------------ */
/* Состояние приложения                                               */
/* ------------------------------------------------------------------ */

let stopFeatures: StopFeature[] = [];
let routeFeatures: RouteFeature[] = [];
let routeViews: RouteView[] = [];
let orgViews: OrgView[] = [];
const routeStopsByRoute = new Map<string, RouteStopItem[]>();
let visibleOrgs = new Set<string>();
let knownOrgs = new Set<string>();
let isLoading = false;

const clockEl = dom<HTMLElement>('clock');
const loaderEl = dom<HTMLElement>('loader');
const loaderText = dom<HTMLElement>('loader-text');
const loaderRetry = dom<HTMLButtonElement>('loader-retry');
const loaderCard = loaderEl.querySelector<HTMLElement>('.loader__card');
const toastEl = dom<HTMLElement>('toast');
const stopsHint = dom<HTMLElement>('stops-hint');

const panel = new Panel({
  onToggleOrg: (org, visible) => {
    if (visible) visibleOrgs.add(org);
    else visibleOrgs.delete(org);

    mapState.visibleOrgs = new Set(visibleOrgs);
    stopLayer.changed();
    stopLabelLayer.changed();
    routeLayer.changed();
    panel.setRoutes(routeViews, visibleOrgs);
    refreshBoard();

    if (mapState.selectedId) {
      const selected = [...stopFeatures, ...routeFeatures].find(
        (feature) => String(feature.getId()) === mapState.selectedId,
      );
      if (selected && !isFeatureVisible(selected)) {
        popup.hide();
        setSelection(null);
      }
    }
  },
  onSelectRoute: (id) => selectRouteById(id),
  onHoverRoute: (id) => {
    if (mapState.hoveredId === id) return;
    mapState.hoveredId = id;
    routeLayer.changed();
  },
});

const search = new StopSearch((feature) => focusStopOnMap(feature));
const board = new OnlineBoard(() => {
  panel.close();
  refreshBoard();
});

/* ------------------------------------------------------------------ */
/* Выбор объектов и попап                                             */
/* ------------------------------------------------------------------ */

function setSelection(id: string | null): void {
  mapState.selectedId = id;
  panel.setSelected(id);
  stopLayer.changed();
  routeLayer.changed();
}

function isFeatureVisible(feature: FeatureLike): boolean {
  if (feature.get('kind') === 'stop') return isStopVisible(feature);
  const org = feature.get('org') as string | undefined;
  return !org || visibleOrgs.has(org);
}

function selectStop(feature: StopFeature, placement?: 'above' | 'below'): void {
  const id = String(feature.getId());
  const geometry = feature.getGeometry();
  if (!geometry) return;

  const size = map.getSize();
  const pixel = map.getPixelFromCoordinate(geometry.getCoordinates());
  const below =
    placement === 'below' ||
    (placement !== 'above' && !!size && !!pixel && pixel[1] < size[1] * 0.55);

  setSelection(id);
  popup.show(
    geometry.getCoordinates(),
    buildStopDetailsFor(feature),
    below ? 22 : -50,
    () => setSelection(null),
    below,
  );
}

/** Маршрут, который обслуживает остановку в указанный день и организации. */
function findRouteForStopEntry(
  stop: StopFeature,
  entry: ScheduleEntry,
): RouteFeature | null {
  const stopId = stop.getId();
  const entryOrg = normalizeOrg(entry.org);

  for (const route of routeFeatures) {
    if (normalizeOrg(String(route.get('org') ?? '')) !== entryOrg) continue;
    if (!parseDays(String(route.get('schedule') ?? '')).has(entry.day)) continue;

    const routeStops = routeStopsByRoute.get(String(route.getId()));
    if (!routeStops?.some((item) => item.feature.getId() === stopId)) continue;

    return route;
  }

  return null;
}

/** Карточка остановки со ссылками на маршруты в расписании. */
function buildStopDetailsFor(feature: StopFeature): HTMLElement {
  return buildStopDetails(feature, (entry) => {
    const route = findRouteForStopEntry(feature, entry);
    if (!route) return null;

    const number = String(route.get('route') ?? '').trim();
    return {
      label: number ? `№ ${number}` : 'б/н',
      onSelect: () => selectRouteById(String(route.getId())),
    };
  });
}

/** Делает организацию остановки видимой, если её скрыл фильтр. */
function ensureStopVisible(feature: StopFeature): void {
  const orgs = (feature.get('orgs') as string[] | undefined) ?? [];
  const hidden = orgs.filter((org) => !visibleOrgs.has(org));
  if (hidden.length === 0) return;

  for (const org of hidden) visibleOrgs.add(org);

  mapState.visibleOrgs = new Set(visibleOrgs);
  panel.setOrgs(orgViews, visibleOrgs);
  panel.setRoutes(routeViews, visibleOrgs);
  stopLayer.changed();
  stopLabelLayer.changed();
  routeLayer.changed();
  refreshBoard();
}

/** Выбор остановки: показываем карточку и приближаем карту к остановке. */
function focusStopOnMap(feature: StopFeature): void {
  ensureStopVisible(feature);
  selectStop(feature, 'above');

  const geometry = feature.getGeometry();
  if (!geometry) return;

  const view = map.getView();
  const size = map.getSize();
  const free = freeViewportRect();
  const targetZoom = Math.max(15, view.getZoom() ?? 15);
  const resolution = view.getResolutionForZoom(targetZoom);
  const coordinate = geometry.getCoordinates();

  // Опускаем остановку ниже центра свободной области, чтобы карточка
  // целиком помещалась на экране и не уходила под шапку.
  let center = coordinate;
  if (size && free && resolution) {
    const targetX = (free.left + free.right) / 2;
    const targetY = free.top + (free.bottom - free.top) * 0.72;
    const dx = targetX - size[0] / 2;
    const dy = targetY - size[1] / 2;
    center = [coordinate[0] - dx * resolution, coordinate[1] + dy * resolution];
  }

  view.animate({
    center,
    zoom: targetZoom,
    duration: 500,
  });
}

function routeAnchor(feature: RouteFeature): Coordinate {
  const geometry = feature.getGeometry();
  if (!geometry) return fromLonLat(INITIAL_VIEW.center);

  const lines = geometry.getCoordinates();
  let longest: Coordinate[] = [];
  for (const line of lines) {
    if (line.length > longest.length) longest = line;
  }

  return longest[Math.floor(longest.length / 2)] ?? getCenter(geometry.getExtent()) ?? fromLonLat(INITIAL_VIEW.center);
}

function viewPadding(): [number, number, number, number] {
  const mobile = window.matchMedia('(max-width: 900px)').matches;
  if (mobile) return [24, 24, 24, 24];

  return [32, board.isOpen ? 368 : 48, 48, 380];
}

/** Область карты, не занятая шапкой и боковой панелью. */
function freeViewportRect(): { left: number; top: number; right: number; bottom: number } | null {
  const size = map.getSize();
  if (!size) return null;

  const mobile = window.matchMedia('(max-width: 900px)').matches;
  const left = mobile ? 16 : 364;
  const top = 16;
  const rightInset = mobile ? 16 : board.isOpen ? 368 : 16;
  const right = size[0] - rightInset;

  if (right <= left || size[1] - 16 <= top) return null;

  return { left, top, right, bottom: size[1] - 16 };
}

function visibleCenterCoordinate(): Coordinate | null {
  const rect = freeViewportRect();
  if (!rect) return null;

  const x = (rect.left + rect.right) / 2;
  const y = rect.top + (rect.bottom - rect.top) * 0.7;
  return map.getCoordinateFromPixel([x, y]);
}

/**
 * Точка на маршруте, которая после приближения окажется в видимой области карты.
 * Карточка привязывается к ней снизу, поэтому остаётся на экране.
 */
function routePopupAnchor(feature: RouteFeature): Coordinate | null {
  const rect = freeViewportRect();
  const geometry = feature.getGeometry();
  if (!rect || !geometry) return null;

  const targetX = (rect.left + rect.right) / 2;
  const targetY = rect.top + (rect.bottom - rect.top) * 0.7;

  let best: Coordinate | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const line of geometry.getCoordinates()) {
    const stride = Math.max(1, Math.floor(line.length / 250));

    for (let i = 0; i < line.length; i += stride) {
      const coordinate = line[i];
      if (!coordinate) continue;

      const pixel = map.getPixelFromCoordinate(coordinate);
      if (!pixel) continue;
      if (pixel[0] < rect.left || pixel[0] > rect.right) continue;
      if (pixel[1] < rect.top || pixel[1] > rect.bottom) continue;

      const distance = (pixel[0] - targetX) ** 2 + (pixel[1] - targetY) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = coordinate;
      }
    }
  }

  return best;
}

function fitRoute(feature: RouteFeature): void {
  const geometry = feature.getGeometry();
  if (!geometry) return;

  map.getView().fit(geometry.getExtent(), {
    padding: viewPadding(),
    duration: 450,
    maxZoom: 14,
  });
}

let routePopupSequence = 0;

function selectRoute(feature: RouteFeature): void {
  const id = String(feature.getId());

  // Закрываем прежнюю карточку, но оставляем подсветку нового маршрута.
  popup.hide();
  setSelection(id);

  const sequence = ++routePopupSequence;

  const placePopup = (): void => {
    map.un('moveend', onMoveEnd);
    window.clearTimeout(fallbackTimer);

    if (sequence !== routePopupSequence) return;
    if (mapState.selectedId !== id) return;

    const anchor =
      routePopupAnchor(feature) ?? visibleCenterCoordinate() ?? routeAnchor(feature);

    popup.show(
      anchor,
      buildRouteDetails(feature, routeStopsByRoute.get(id) ?? [], (stop) =>
        focusStopOnMap(stop),
      ),
      -14,
      () => setSelection(null),
    );
  };

  const onMoveEnd = (): void => {
    placePopup();
  };

  // Карточку показываем после приближения, когда известно итоговое положение маршрута.
  map.on('moveend', onMoveEnd);
  const fallbackTimer = window.setTimeout(placePopup, 800);

  fitRoute(feature);
}

function selectRouteById(id: string): void {
  const feature = routeFeatures.find((item) => String(item.getId()) === id);
  if (!feature) return;

  const org = String(feature.get('org'));
  if (!visibleOrgs.has(org)) {
    visibleOrgs.add(org);
    mapState.visibleOrgs = new Set(visibleOrgs);
    panel.setOrgs(orgViews, visibleOrgs);
    panel.setRoutes(routeViews, visibleOrgs);
    stopLayer.changed();
    stopLabelLayer.changed();
    routeLayer.changed();
    refreshBoard();
  }

  selectRoute(feature);
}

/* ------------------------------------------------------------------ */
/* Загрузка и подготовка данных                                       */
/* ------------------------------------------------------------------ */

function applyRoutes(raw: RawRoute[]): void {
  routeSource.clear();
  const features: RouteFeature[] = [];

  raw.forEach((item, index) => {
    const paths = item.geometry?.paths;
    if (!paths?.length) return;

    const geometry = new MultiLineString(
      paths.map((path) => path.map(([lon, lat]) => fromLonLat([lon!, lat!]))),
    );
    const org = item.attributes.ObjectName?.trim() || 'Без организации';
    const feature = new Feature<MultiLineString>({ geometry });

    feature.setId(`route:${item.attributes.id ?? index}`);
    feature.setProperties({
      kind: 'route',
      org,
      route: item.attributes.Route?.trim() ?? '',
      schedule: item.attributes.shadule?.trim() ?? '',
      color: colorForOrg(org),
    });

    features.push(feature);
  });

  routeFeatures = features;
  routeSource.addFeatures(features);
}

function applyStops(raw: RawStop[]): void {
  stopSource.clear();
  const features: StopFeature[] = [];

  // В расписании остановок названия организаций могут отличаться кавычками,
  // например «РУП "Белпочта"» вместо «РУП Белпочта». Приводим их к названиям маршрутов.
  const aliases = new Map<string, string>();
  for (const route of routeFeatures) {
    const org = String(route.get('org') ?? '');
    if (org) aliases.set(normalizeOrg(org), org);
  }

  raw.forEach((item) => {
    const geometry = item.geometry;
    if (!geometry) return;

    const entries = parseSchedule(item.attributes.schedule);
    const orgs = [
      ...new Set(
        entries
          .map((entry) => aliases.get(normalizeOrg(entry.org)) ?? entry.org)
          .filter(Boolean),
      ),
    ];
    const address = item.attributes.address?.trim() || 'Остановка автолавки';
    const feature = new Feature<Point>({
      geometry: new Point(fromLonLat([geometry.x, geometry.y])),
    });

    feature.setId(`stop:${address}|${geometry.x.toFixed(5)}|${geometry.y.toFixed(5)}`);
    feature.setProperties({
      kind: 'stop',
      address,
      serviceText: item.attributes.time_to_arrival_text?.trim() ?? '',
      rawSchedule: item.attributes.schedule ?? '',
      entries,
      orgs,
      state: null,
    });

    features.push(feature);
  });

  stopFeatures = features;
  stopSource.addFeatures(features);
}

/** Связывает остановки с маршрутами по организации, дням расписания и близости к линии. */
function rebuildRouteStops(): void {
  routeStopsByRoute.clear();

  for (const route of routeFeatures) {
    routeStopsByRoute.set(String(route.getId()), buildRouteStops(route, stopFeatures));
  }
}

function compareOrgs(a: string, b: string): number {
  const indexA = ORG_ORDER.indexOf(a);
  const indexB = ORG_ORDER.indexOf(b);
  if (indexA !== -1 || indexB !== -1) {
    return (indexA === -1 ? 99 : indexA) - (indexB === -1 ? 99 : indexB);
  }
  return a.localeCompare(b, 'ru');
}

function syncViews(initial: boolean): void {
  const orgNames = [...new Set(routeFeatures.map((feature) => String(feature.get('org'))))];
  orgNames.sort(compareOrgs);

  if (initial) {
    visibleOrgs = new Set(orgNames);
  } else {
    for (const org of orgNames) {
      if (!knownOrgs.has(org)) visibleOrgs.add(org);
    }
    for (const org of [...visibleOrgs]) {
      if (!orgNames.includes(org)) visibleOrgs.delete(org);
    }
  }

  knownOrgs = new Set(orgNames);
  mapState.visibleOrgs = new Set(visibleOrgs);

  orgViews = orgNames.map((name) => ({
    name,
    color: colorForOrg(name),
    count: routeFeatures.filter((feature) => feature.get('org') === name).length,
  }));

  routeViews = routeFeatures
    .map<RouteView>((feature) => {
      const route = String(feature.get('route') ?? '').trim();
      return {
        id: String(feature.getId()),
        org: String(feature.get('org')),
        label: route ? `Маршрут ${route}` : 'Маршрут без номера',
        schedule: String(feature.get('schedule') ?? ''),
        color: String(feature.get('color')),
      };
    })
    .sort((a, b) => compareOrgs(a.org, b.org) || a.label.localeCompare(b.label, 'ru', { numeric: true }));

  panel.setOrgs(orgViews, visibleOrgs);
  panel.setRoutes(routeViews, visibleOrgs);
  panel.setSelected(mapState.selectedId);
}

/* ------------------------------------------------------------------ */
/* Состояния остановок и статистика                                   */
/* ------------------------------------------------------------------ */

function refreshStates(): void {
  const now = minskNow();

  for (const feature of stopFeatures) {
    const entries = (feature.get('entries') as ScheduleEntry[] | undefined) ?? [];
    const serviceMinutes = parseArrivalText(feature.get('serviceText') as string | undefined);
    feature.set('state', computeStopState(entries, serviceMinutes, now), true);
  }

  stopLayer.changed();
  refreshBoard();

  if (popup.isOpen && mapState.selectedId?.startsWith('stop:')) {
    const selected = stopFeatures.find((feature) => String(feature.getId()) === mapState.selectedId);
    if (selected) popup.setContent(buildStopDetailsFor(selected));
  }
}

/** Табло: все ближайшие прибытия в текущей области карты. */
function refreshBoard(): void {
  const size = map.getSize();
  if (!size) {
    board.setItems([]);
    return;
  }

  const extent = map.getView().calculateExtent(size);
  const items: BoardItem[] = [];

  for (const feature of stopFeatures) {
    const state = feature.get('state') as StopState | null;
    if (!state) continue;
    if (!isStopVisible(feature)) continue;

    const coordinate = feature.getGeometry()?.getCoordinates();
    if (!coordinate || !containsCoordinate(extent, coordinate)) continue;

    if (!state.arrival) continue;
    if (state.status !== 'arrived' && state.minutes === null) continue;

    const orgs = (feature.get('orgs') as string[] | undefined) ?? [];
    const org = orgs[0] ?? '';

    items.push({
      address: String(feature.get('address') ?? ''),
      org,
      color: colorForOrg(org),
      arrived: state.status === 'arrived',
      minutes: state.minutes ?? 0,
      arrival: state.arrival,
      departure: state.departure,
      onSelect: () => focusStopOnMap(feature),
    });
  }

  items.sort((a, b) => {
    if (a.arrived !== b.arrived) return a.arrived ? -1 : 1;

    if (a.arrived) {
      const left = a.departure?.getTime() ?? Number.POSITIVE_INFINITY;
      const right = b.departure?.getTime() ?? Number.POSITIVE_INFINITY;
      if (left !== right) return left - right;
    }

    return a.minutes - b.minutes || a.address.localeCompare(b.address, 'ru');
  });

  board.setItems(items);
}

/* ------------------------------------------------------------------ */
/* Экстент, загрузка, интерфейс                                       */
/* ------------------------------------------------------------------ */

function fitAll(duration: number): void {
  const extent = createEmpty();
  const routeExtent = routeSource.getExtent();
  const stopExtent = stopSource.getExtent();
  if (routeExtent) extend(extent, routeExtent);
  if (stopExtent) extend(extent, stopExtent);
  if (isEmptyExtent(extent)) return;

  map.getView().fit(extent, {
    padding: viewPadding(),
    duration,
    maxZoom: 12,
  });

  updateZoomHint();
}

function updateZoomHint(): void {
  const resolution = map.getView().getResolution();
  stopsHint.hidden = resolution === undefined || resolution <= STOP_MAX_RESOLUTION;
}

let toastTimer: number | undefined;

function showToast(message: string): void {
  toastEl.textContent = message;
  toastEl.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 5000);
}

function showLoadError(error: unknown): void {
  loaderEl.hidden = false;
  loaderCard?.classList.add('is-error');
  loaderText.textContent =
    error instanceof Error
      ? `Не удалось загрузить данные: ${error.message}`
      : 'Не удалось загрузить данные сервиса';
  loaderRetry.hidden = false;
}

async function loadData(initial: boolean): Promise<void> {
  if (isLoading) return;
  isLoading = true;

  if (initial) {
    loaderEl.hidden = false;
    loaderCard?.classList.remove('is-error');
    loaderText.textContent = 'Загружаем данные сервиса…';
    loaderRetry.hidden = true;
  }

  try {
    const [rawStops, rawRoutes] = await Promise.all([fetchStops(), fetchRoutes()]);
    const previousSelection = mapState.selectedId;

    applyRoutes(rawRoutes);
    applyStops(rawStops);
    syncViews(initial);
    refreshStates();
    search.setStops(stopFeatures);
    rebuildRouteStops();

    if (previousSelection) {
      const stillExists = [...stopFeatures, ...routeFeatures].some(
        (feature) => String(feature.getId()) === previousSelection,
      );

      if (!stillExists) {
        popup.hide();
        setSelection(null);
      } else if (popup.isOpen && previousSelection.startsWith('route:')) {
        const route = routeFeatures.find(
          (feature) => String(feature.getId()) === previousSelection,
        );
        if (route) {
          popup.setContent(
            buildRouteDetails(route, routeStopsByRoute.get(previousSelection) ?? [], (stop) =>
              focusStopOnMap(stop),
            ),
          );
        }
      }
    }

    if (initial) {
      map.updateSize();
      fitAll(0);
      refreshBoard();
      loaderEl.hidden = true;
    }
  } catch (error) {
    if (initial) showLoadError(error);
    else showToast('Не удалось обновить данные. Показаны последние загруженные.');
  } finally {
    isLoading = false;
  }
}

/* ------------------------------------------------------------------ */
/* События карты                                                      */
/* ------------------------------------------------------------------ */

function findFeature(pixel: number[]): FeatureLike | undefined {
  const features = map.getFeaturesAtPixel(pixel, {
    hitTolerance: 6,
    layerFilter: (layer) => layer === stopLayer || layer === routeLayer,
  });
  return features[0];
}

map.on('singleclick', (event) => {
  const feature = findFeature(event.pixel);

  if (!feature) {
    popup.hide();
    setSelection(null);
    return;
  }

  if (feature.get('kind') === 'stop') {
    selectStop(feature as StopFeature);
  } else {
    selectRoute(feature as RouteFeature);
  }
});

map.on('pointermove', (event) => {
  if (event.dragging) return;

  const feature = findFeature(event.pixel);
  const target = map.getTargetElement();
  if (target) target.style.cursor = feature ? 'pointer' : '';

  const id = feature ? String(feature.getId()) : null;
  if (id !== mapState.hoveredId) {
    mapState.hoveredId = id;
    stopLayer.changed();
    routeLayer.changed();
  }
});

map.on('moveend', updateZoomHint);
map.on('moveend', refreshBoard);

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (popup.isOpen) popup.hide();
  else setSelection(null);
});

loaderRetry.addEventListener('click', () => {
  void loadData(true);
});

/* ------------------------------------------------------------------ */
/* Часы и периодические обновления                                    */
/* ------------------------------------------------------------------ */

const clockFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

function updateClock(): void {
  clockEl.textContent = clockFormatter.format(new Date());
}

updateClock();
window.setInterval(updateClock, 1000);

window.setInterval(() => {
  if (stopFeatures.length) refreshStates();
}, STATE_TICK_MS);

window.setInterval(() => {
  void loadData(false);
}, REFRESH_INTERVAL_MS);

window.addEventListener('resize', () => {
  map.updateSize();
  refreshBoard();
});

void loadData(true);
