import type { FeatureLike } from 'ol/Feature';
import {
  DAY_LABELS,
  stopStatusLabel,
  type ScheduleEntry,
  type StopState,
} from '../lib/schedule';
import type { RouteStopItem } from '../lib/route-stops';
import { formatArrival, formatMinutes, minutesToHHMM } from '../lib/time';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

function hoursRange(entry: ScheduleEntry): string {
  return `${minutesToHHMM(entry.start)}–${minutesToHHMM(entry.end)}`;
}

function kvRow(label: string, value: string, strong = false): HTMLElement {
  const row = el('div', 'kv__row');
  row.append(
    el('dt', 'kv__label', label),
    el('dd', strong ? 'kv__value kv__value--strong' : 'kv__value', value),
  );
  return row;
}

function statusChip(state: StopState): HTMLElement {
  const chip = el('div', `chip chip--${state.status}`);
  chip.append(el('span', 'chip__dot'), el('span', 'chip__text', stopStatusLabel(state)));
  return chip;
}

export type StopScheduleLink = {
  /** Подпись с номером маршрута, например «№ 1057». */
  label: string;
  onSelect: () => void;
};

/** Карточка остановки. Пересобирается при каждом тике, поэтому всегда показывает актуальные минуты. */
export function buildStopDetails(
  feature: FeatureLike,
  routeForEntry?: (entry: ScheduleEntry) => StopScheduleLink | null,
): HTMLElement {
  const state = feature.get('state') as StopState | null;
  const entries = (feature.get('entries') as ScheduleEntry[] | undefined) ?? [];
  const address = String(feature.get('address') ?? 'Остановка автолавки');

  const root = el('div', 'popup__content');
  root.append(el('div', 'popup__eyebrow', 'Остановка автолавки'));
  root.append(el('h3', 'popup__title', address));

  if (state) {
    if (state.status !== 'later') root.append(statusChip(state));

    const list = el('dl', 'kv');

    if (state.status === 'arrived') {
      if (state.current) {
        list.append(
          kvRow('Стоянка', formatMinutes(state.current.end - state.current.start)),
        );
      }
      if (state.departure) {
        const left = (state.departure.getTime() - Date.now()) / 60_000;
        list.append(kvRow('Уедет через', formatMinutes(Math.max(1, left)), true));
      }
    } else {
      if (state.arrival) list.append(kvRow('Прибытие', formatArrival(state.arrival)));
      if (state.minutes !== null) {
        list.append(
          kvRow('До прибытия', formatMinutes(Math.max(1, state.minutes)), true),
        );
      }
      if (state.nextEntry) {
        list.append(
          kvRow('Стоянка', formatMinutes(state.nextEntry.end - state.nextEntry.start)),
        );
      }
    }

    const orgs = unique(entries.map((entry) => entry.org));
    if (orgs.length) list.append(kvRow('Организация', orgs.join('; ')));

    if (list.childElementCount) root.append(list);
  }

  if (entries.length) {
    root.append(el('div', 'section-label', 'Расписание'));

    const schedule = el('ul', 'schedule');
    const sorted = [...entries].sort((a, b) => a.day - b.day || a.start - b.start);

    for (const entry of sorted) {
      const link = routeForEntry?.(entry) ?? null;
      const row = el('li', `schedule__row${link ? ' schedule__row--link' : ''}`);

      row.append(el('span', 'schedule__day', DAY_LABELS[entry.day] ?? '—'));
      row.append(el('span', 'schedule__time', hoursRange(entry)));

      if (entry.org || link) {
        const orgLine = el('span', 'schedule__org');

        if (entry.org) {
          const name = el('span', 'schedule__org-name', entry.org);
          name.title = entry.org;
          orgLine.append(name);
        }

        if (link) orgLine.append(el('span', 'schedule__route', link.label));
        row.append(orgLine);
      }

      if (link) {
        row.tabIndex = 0;
        row.setAttribute('role', 'button');
        row.title = `Открыть маршрут ${link.label}`;
        row.addEventListener('click', link.onSelect);
        row.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            link.onSelect();
          }
        });
      }

      schedule.append(row);
    }

    root.append(schedule);
  }

  return root;
}

/** Карточка маршрута. */
export function buildRouteDetails(
  feature: FeatureLike,
  stops: RouteStopItem[],
  onSelectStop: (stop: RouteStopItem['feature']) => void,
): HTMLElement {
  const org = String(feature.get('org') ?? 'Маршрут');
  const number = String(feature.get('route') ?? '').trim();
  const schedule = String(feature.get('schedule') ?? '').trim();
  const color = String(feature.get('color') ?? '#64748b');

  const root = el('div', 'popup__content popup__content--route');
  const eyebrow = el('div', 'popup__eyebrow');
  const swatch = el('span', 'popup__swatch');
  swatch.style.background = color;
  eyebrow.append(swatch, document.createTextNode(number ? `Маршрут № ${number}` : 'Маршрут без номера'));
  root.append(eyebrow);

  const list = el('dl', 'kv');
  list.append(kvRow('Организация', org));
  list.append(kvRow('Расписание', schedule || 'не указано'));
  root.append(list);
  root.append(buildRouteSchedule(stops, onSelectStop));

  return root;
}

/** Свёрнутый по умолчанию список остановок маршрута с временем стоянки. */
function buildRouteSchedule(
  stops: RouteStopItem[],
  onSelectStop: (stop: RouteStopItem['feature']) => void,
): HTMLElement {
  if (stops.length === 0) {
    return el(
      'p',
      'route-schedule__empty',
      'В данных сервиса не найдены остановки этого маршрута.',
    );
  }

  const section = el('div', 'route-schedule');

  const toggle = el('button', 'route-schedule__toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.append(
    el('span', 'route-schedule__title', 'Расписание по адресам'),
    el('span', 'route-schedule__count', String(stops.length)),
    el('span', 'route-schedule__chevron'),
  );

  const body = el('div', 'route-schedule__body');
  body.hidden = true;

  const hint = el(
    'p',
    'route-schedule__hint',
    'Нажмите на адрес, чтобы перейти к остановке',
  );
  const list = el('ol', 'route-schedule__list');

  for (const stop of stops) {
    const item = el('li');
    const button = el('button', 'route-stop');
    button.type = 'button';
    button.title = 'Перейти к остановке';
    button.append(
      el('span', 'route-stop__time', `${minutesToHHMM(stop.start)}–${minutesToHHMM(stop.end)}`),
      el('span', 'route-stop__address', stop.address),
      el('span', 'route-stop__go', '→'),
    );
    button.addEventListener('click', () => onSelectStop(stop.feature));

    item.append(button);
    list.append(item);
  }

  body.append(hint, list);

  toggle.addEventListener('click', () => {
    const willOpen = body.hidden === true;
    body.hidden = !willOpen;
    toggle.setAttribute('aria-expanded', String(willOpen));
    toggle.classList.toggle('is-open', willOpen);
  });

  section.append(toggle, body);
  return section;
}
