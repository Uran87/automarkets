import { TIME_ZONE } from '../config';

export type MinskNow = {
  /** День недели: 0 — воскресенье, 1 — понедельник, … */
  day: number;
  /** Минуты от начала суток (с долями секунды). */
  minutes: number;
};

const partsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const weekdayFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: TIME_ZONE,
  weekday: 'short',
});

const timeFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});

function numericParts(date: Date) {
  const parts = partsFormatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

/** Текущие день недели и время в Минске, независимо от часового пояса браузера. */
export function minskNow(date: Date = new Date()): MinskNow {
  const parts = numericParts(date);
  const weekday = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day),
  ).getUTCDay();

  return {
    day: weekday,
    minutes: parts.hour * 60 + parts.minute + parts.second / 60,
  };
}

function dayNumber(date: Date): number {
  const parts = numericParts(date);
  return Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000;
}

export function formatMinskTime(date: Date): string {
  return timeFormatter.format(date);
}

export function formatArrival(date: Date, now: Date = new Date()): string {
  const diffDays = dayNumber(date) - dayNumber(now);
  const time = formatMinskTime(date);

  if (diffDays === 0) return `Сегодня, ${time}`;
  if (diffDays === 1) return `Завтра, ${time}`;

  const weekday = weekdayFormatter.format(date).replace('.', '');
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${time}`;
}

export function formatMinutes(total: number): string {
  const minutes = Math.max(0, Math.floor(total));
  if (minutes < 60) return `${minutes} мин`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `${hours} ч ${rest} мин` : `${hours} ч`;

  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return restHours ? `${days} д ${restHours} ч` : `${days} д`;
}

/** Минуты от начала суток → «ЧЧ:ММ» (с переходом через полночь). */
export function minutesToHHMM(value: number): string {
  const normalized = ((Math.round(value) % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
