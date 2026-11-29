import type Feature from 'ol/Feature';
import type Point from 'ol/geom/Point';
import { stopStatusLabel, type StopState } from '../lib/schedule';

type StopFeature = Feature<Point>;

type SearchItem = {
  feature: StopFeature;
  address: string;
  /** Адрес в нормализованном виде для поиска. */
  search: string;
};

const MIN_QUERY_LENGTH = 3;
const MAX_RESULTS = 10;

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

function normalize(value: string): string {
  return value.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Подсвечивает совпадение, учитывая регистр и «е/ё». */
function highlight(address: string, query: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const trimmed = query.trim();

  if (!trimmed) {
    fragment.append(address);
    return fragment;
  }

  let pattern: RegExp;
  try {
    pattern = new RegExp(escapeRegExp(trimmed).replace(/[её]/g, '[её]'), 'gi');
  } catch {
    fragment.append(address);
    return fragment;
  }

  let lastIndex = 0;
  for (const match of address.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > lastIndex) fragment.append(address.slice(lastIndex, index));

    const mark = document.createElement('mark');
    mark.textContent = match[0];
    fragment.append(mark);

    lastIndex = index + match[0].length;
  }

  if (lastIndex < address.length) fragment.append(address.slice(lastIndex));
  if (fragment.childNodes.length === 0) fragment.append(address);

  return fragment;
}

/** Поиск по адресам остановок с подсказками и управлением с клавиатуры. */
export class StopSearch {
  private readonly root = must<HTMLElement>('search');
  private readonly input = must<HTMLInputElement>('search-input');
  private readonly results = must<HTMLElement>('search-results');
  private readonly clearButton = must<HTMLButtonElement>('search-clear');

  private items: SearchItem[] = [];
  private matches: SearchItem[] = [];
  private activeIndex = -1;

  constructor(private readonly onSelect: (feature: StopFeature) => void) {
    this.input.addEventListener('input', () => this.update());
    this.input.addEventListener('focus', () => {
      if (this.input.value.trim().length >= MIN_QUERY_LENGTH) this.update();
    });
    this.input.addEventListener('keydown', (event) => this.onKeyDown(event));
    this.clearButton.addEventListener('click', () => this.reset());

    document.addEventListener('pointerdown', (event) => {
      if (event.target instanceof Node && !this.root.contains(event.target)) {
        this.close();
      }
    });
  }

  /** Пересобирает индекс остановок после загрузки или обновления данных. */
  setStops(features: StopFeature[]): void {
    this.items = features
      .map((feature) => {
        const address = String(feature.get('address') ?? '').trim();
        return { feature, address, search: normalize(address) };
      })
      .filter((item) => item.address.length > 0)
      .sort((a, b) => a.address.localeCompare(b.address, 'ru'));

    // Если список уже открыт, обновляем его. Закрытый список не открываем принудительно.
    if (!this.results.hidden && this.input.value.trim().length >= MIN_QUERY_LENGTH) {
      this.update();
    }
  }

  close(): void {
    this.results.hidden = true;
    this.input.setAttribute('aria-expanded', 'false');
    this.activeIndex = -1;
    this.matches = [];
    this.results.replaceChildren();
  }

  private update(): void {
    const query = this.input.value.trim();
    this.clearButton.hidden = this.input.value.length === 0;

    if (query.length < MIN_QUERY_LENGTH) {
      this.close();
      return;
    }

    const needle = normalize(query);
    const scored: { item: SearchItem; rank: number; index: number }[] = [];

    for (const item of this.items) {
      const index = item.search.indexOf(needle);
      if (index === -1) continue;

      const before = index > 0 ? item.search[index - 1] : '';
      const rank =
        index === 0
          ? 0
          : before === ' ' || before === ',' || before === '-' || before === '.' || before === '('
            ? 1
            : 2;

      scored.push({ item, rank, index });
    }

    scored.sort(
      (a, b) =>
        a.rank - b.rank ||
        a.index - b.index ||
        a.item.address.localeCompare(b.item.address, 'ru'),
    );

    this.matches = scored.slice(0, MAX_RESULTS).map((entry) => entry.item);
    this.activeIndex = this.matches.length > 0 ? 0 : -1;

    this.render(query);
    this.results.hidden = false;
    this.input.setAttribute('aria-expanded', 'true');
  }

  private render(query: string): void {
    const fragment = document.createDocumentFragment();

    if (this.matches.length === 0) {
      fragment.append(el('div', 'search__empty', 'Ничего не найдено'));
      this.results.replaceChildren(fragment);
      return;
    }

    this.matches.forEach((item, index) => {
      const state = item.feature.get('state') as StopState | null;

      const button = el('button', 'search-result');
      button.type = 'button';
      button.setAttribute('role', 'option');
      button.dataset.index = String(index);
      if (index === this.activeIndex) {
        button.classList.add('is-active');
        button.setAttribute('aria-selected', 'true');
      }

      const dot = el('span', 'search-result__dot');
      if (state) dot.classList.add(`search-result__dot--${state.status}`);

      const main = el('span', 'search-result__main');
      const address = el('span', 'search-result__address');
      address.append(highlight(item.address, query));

      const meta = el(
        'span',
        'search-result__meta',
        state ? stopStatusLabel(state) : 'Остановка автолавки',
      );

      main.append(address, meta);
      button.append(dot, main);

      button.addEventListener('click', () => this.choose(index));
      button.addEventListener('pointerenter', () => this.setActive(index));

      fragment.append(button);
    });

    this.results.replaceChildren(fragment);
  }

  private setActive(index: number): void {
    if (index === this.activeIndex) return;
    this.activeIndex = index;

    const nodes = this.results.querySelectorAll<HTMLElement>('.search-result');
    nodes.forEach((node, nodeIndex) => {
      node.classList.toggle('is-active', nodeIndex === index);
      node.setAttribute('aria-selected', String(nodeIndex === index));
    });
  }

  private scrollActiveIntoView(): void {
    const active = this.results.querySelectorAll<HTMLElement>('.search-result')[this.activeIndex];
    active?.scrollIntoView({ block: 'nearest' });
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (this.results.hidden) {
        if (this.input.value.trim().length >= MIN_QUERY_LENGTH) this.update();
        return;
      }

      if (this.matches.length === 0) return;
      event.preventDefault();

      const next =
        event.key === 'ArrowDown'
          ? Math.min(this.activeIndex + 1, this.matches.length - 1)
          : Math.max(this.activeIndex - 1, 0);

      this.setActive(next);
      this.scrollActiveIntoView();
      return;
    }

    if (event.key === 'Enter') {
      if (!this.results.hidden && this.activeIndex >= 0) {
        event.preventDefault();
        this.choose(this.activeIndex);
      }
      return;
    }

    if (event.key === 'Escape') {
      this.close();
      this.input.blur();
    }
  }

  private choose(index: number): void {
    const item = this.matches[index];
    if (!item) return;

    this.close();
    this.input.blur();
    this.onSelect(item.feature);
  }

  private reset(): void {
    this.input.value = '';
    this.clearButton.hidden = true;
    this.close();
    this.input.focus();
  }
}
