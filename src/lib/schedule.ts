import { SOON_MINUTES } from '../config';
import { minskNow, type MinskNow } from './time';

export type ScheduleEntry = {
  /** 0 — воскресенье, 1 — понедельник, … */
  day: number;
  /** Начало стоянки, минуты от начала суток. */
  start: number;
  /** Конец стоянки, минуты от начала суток. */
  end: number;
  /** Организация, которой принадлежит автолавка. */
  org: string;
};

export type StopStatus = 'arrived' | 'soon' | 'later';

export type StopState = {
  status: StopStatus;
  /** Минут до прибытия (0, если автолавка уже на остановке). */
  minutes: number | null;
  arrival: Date | null;
  departure: Date | null;
  /** Стоянка, которая идёт прямо сейчас. */
  current: ScheduleEntry | null;
  /** Ближайшее окно стоянки, если сейчас автолавки на остановке нет. */
  nextEntry: ScheduleEntry | null;
  /** Значение, полученное из поля сервиса time_to_arrival_text. */
  serviceMinutes: number | null;
};

export const DAY_LABELS = [
  'Воскресенье',
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
];

const DAY_INDEX: Record<string, number> = {
  воскресенье: 0,
  вс: 0,
  понедельник: 1,
  пн: 1,
  вторник: 2,
  вт: 2,
  среда: 3,
  ср: 3,
  четверг: 4,
  чт: 4,
  пятница: 5,
  пт: 5,
  суббота: 6,
  сб: 6,
};

const DAY_KEYS = Object.keys(DAY_INDEX).sort((a, b) => b.length - a.length);

const TIME_RANGE = /(\d{1,2})[:.](\d{2})\s*[-–—−]\s*(\d{1,2})[:.](\d{2})/;

function findDay(text: string): number | null {
  const normalized = text.toLowerCase();
  for (const key of DAY_KEYS) {
    if (new RegExp(`(^|[^а-яё])${key}([^а-яё]|$)`, 'u').test(normalized)) {
      return DAY_INDEX[key]!;
    }
  }
  return null;
}

/** Возвращает все дни недели, упомянутые в строке (например, «Понедельник, пятница»). */
export function parseDays(text?: string | null): Set<number> {
  const days = new Set<number>();
  if (!text) return days;

  const normalized = text.toLowerCase();

  for (const key of DAY_KEYS) {
    if (new RegExp(`(^|[^а-яё])${key}([^а-яё]|$)`, 'u').test(normalized)) {
      days.add(DAY_INDEX[key]!);
    }
  }

  return days;
}

/**
 * Разбирает строку расписания остановки:
 * «Среда - 16:00–16:30, Могилевское районное потребительское общество; Суббота - …».
 */
export function parseSchedule(raw?: string | null): ScheduleEntry[] {
  const entries: ScheduleEntry[] = [];
  if (!raw) return entries;

  for (const chunk of raw.split(/[;\n]+/)) {
    const text = chunk.trim();
    if (!text) continue;

    const range = TIME_RANGE.exec(text);
    if (!range) continue;

    const start = Number(range[1]) * 60 + Number(range[2]);
    const end = Number(range[3]) * 60 + Number(range[4]);
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;

    const day = findDay(text.slice(0, range.index));
    if (day === null) continue;

    const tail = text.slice(range.index + range[0].length);
    const org = tail.replace(/^[\s,;–—-]+/, '').replace(/[\s,;]+$/, '').trim();

    entries.push({
      day,
      start,
      end: end < start ? end + 1440 : end,
      org,
    });
  }

  return entries;
}

/**
 * Определяет состояние остановки:
 *  - arrived — сейчас идёт окно стоянки;
 *  - soon — ближайшее прибытие менее чем через час;
 *  - later — в остальных случаях.
 */
export function computeStopState(
  entries: ScheduleEntry[],
  serviceMinutes: number | null,
  now: MinskNow = minskNow(),
): StopState {
  let current: ScheduleEntry | null = null;
  let next: { entry: ScheduleEntry; diff: number } | null = null;

  for (const entry of entries) {
    const daysAhead = (entry.day - now.day + 7) % 7;

    if (daysAhead === 0 && now.minutes >= entry.start && now.minutes <= entry.end) {
      current = entry;
      break;
    }

    let diff: number;
    if (daysAhead === 0) {
      diff = entry.start - now.minutes;
      if (diff < 0) diff += 7 * 1440;
    } else {
      diff = daysAhead * 1440 + entry.start - now.minutes;
    }

    if (!next || diff < next.diff) {
      next = { entry, diff };
    }
  }

  const nowMs = Date.now();

  if (current) {
    return {
      status: 'arrived',
      minutes: 0,
      arrival: new Date(nowMs + (current.start - now.minutes) * 60_000),
      departure: new Date(nowMs + (current.end - now.minutes) * 60_000),
      current,
      nextEntry: current,
      serviceMinutes,
    };
  }

  if (next) {
    const minutes = Math.max(0, next.diff);
    return {
      status: minutes < SOON_MINUTES ? 'soon' : 'later',
      minutes,
      arrival: new Date(nowMs + minutes * 60_000),
      departure: null,
      current: null,
      nextEntry: next.entry,
      serviceMinutes,
    };
  }

  if (serviceMinutes !== null) {
    return {
      status: serviceMinutes < SOON_MINUTES ? 'soon' : 'later',
      minutes: serviceMinutes,
      arrival: new Date(nowMs + serviceMinutes * 60_000),
      departure: null,
      current: null,
      nextEntry: null,
      serviceMinutes,
    };
  }

  return {
    status: 'later',
    minutes: null,
    arrival: null,
    departure: null,
    current: null,
    nextEntry: null,
    serviceMinutes,
  };
}

export function stopStatusLabel(state: StopState): string {
  switch (state.status) {
    case 'arrived':
      return 'Автолавка на остановке';
    case 'soon': {
      const minutes = Math.max(1, Math.floor(state.minutes ?? 0));
      return `Прибудет через ${minutes} мин`;
    }
    default:
      return 'Автолавки на остановке нет';
  }
}
