import { formatArrival, formatMinskTime } from '../lib/time';

export type BoardItem = {
  address: string;
  org: string;
  color: string;
  /** Автолавка уже стоит на остановке. */
  arrived: boolean;
  /** Минут до прибытия (0, если автолавка уже на остановке). */
  minutes: number;
  arrival: Date;
  /** Конец текущей стоянки, если автолавка уже на остановке. */
  departure: Date | null;
  onSelect: () => void;
};

function must<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Не найден элемент #${id}`);
  return node as T;
}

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

/** Компактное время до прибытия: минуты, часы или дни. */
function etaLabel(minutes: number): { value: string; unit: string; later: boolean } {
  const total = Math.max(1, Math.floor(minutes));
  if (total < 60) return { value: String(total), unit: 'мин', later: false };
  if (total < 1440) return { value: String(Math.floor(total / 60)), unit: 'ч', later: true };
  return { value: String(Math.floor(total / 1440)), unit: 'д', later: true };
}

/** Онлайн-табло ближайших прибытий в области карты. */
export class OnlineBoard {
  private readonly element = must<HTMLElement>('board');
  private readonly list = must<HTMLElement>('board-list');
  private readonly footerCount = must<HTMLElement>('board-count');
  private readonly toggle = must<HTMLButtonElement>('board-toggle');
  private readonly toggleLabel = must<HTMLElement>('board-toggle-label');
  private readonly toggleCount = must<HTMLElement>('board-toggle-count');

  private open = false;
  private items: BoardItem[] = [];

  constructor(private readonly onOpen: () => void) {
    this.toggle.addEventListener('click', () => this.setOpen(!this.open));
    must<HTMLButtonElement>('board-close').addEventListener('click', () => this.setOpen(false));

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.open) this.setOpen(false);
    });
  }

  setItems(items: BoardItem[]): void {
    this.items = items;
    this.toggleCount.textContent = String(items.length);
    this.footerCount.textContent = String(items.length);
    this.render();
  }

  private render(): void {
    if (this.items.length === 0) {
      this.list.replaceChildren(
        el(
          'div',
          'board__empty',
          'В области карты нет остановок с автолавкой или ожидаемым прибытием.',
        ),
      );
      return;
    }

    const fragment = document.createDocumentFragment();

    for (const item of this.items) {
      const row = el('button', 'board-row');
      row.type = 'button';
      row.title = item.arrived
        ? `Перейти к остановке: ${item.address} · Прибыла${
            item.departure ? `, стоянка до ${formatMinskTime(item.departure)}` : ''
          }`
        : `Перейти к остановке: ${item.address} · ${formatArrival(item.arrival)}`;

      const eta = el('span', 'board-row__eta');
      if (item.arrived) {
        eta.classList.add('board-row__eta--arrived');
        eta.append(el('span', 'board-row__label', 'Прибыла'));
      } else {
        const etaInfo = etaLabel(item.minutes);
        if (etaInfo.later) eta.classList.add('board-row__eta--later');
        eta.append(
          el('span', 'board-row__minutes', etaInfo.value),
          el('span', 'board-row__unit', etaInfo.unit),
        );
      }

      const main = el('span', 'board-row__main');
      const address = el('span', 'board-row__address', item.address);
      address.title = item.address;

      const meta = el('span', 'board-row__meta');
      const dot = el('span', 'board-row__dot');
      dot.style.background = item.color;
      meta.append(dot, document.createTextNode(item.org || 'Автолавка'));

      main.append(address, meta);

      const time = el('span', 'board-row__time', formatMinskTime(item.arrival));

      row.append(eta, main, time);
      row.addEventListener('click', () => {
        item.onSelect();
      });

      fragment.append(row);
    }

    this.list.replaceChildren(fragment);
  }

  get isOpen(): boolean {
    return this.open;
  }

  private setOpen(open: boolean): void {
    if (this.open === open) return;
    this.open = open;

    this.element.classList.toggle('is-open', open);
    this.element.setAttribute('aria-hidden', String(!open));
    this.toggle.setAttribute('aria-expanded', String(open));
    this.toggleLabel.textContent = open ? 'Скрыть табло' : 'Онлайн-табло';

    document.getElementById('app')?.classList.toggle('board-open', open);

    if (open) {
      this.onOpen();
      this.list.scrollTop = 0;
    }
  }
}
