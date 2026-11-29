import type { BasemapDefinition, BasemapId } from '../config';

/** Тайл Минска для миниатюр переключателя. */
const THUMB_ZOOM = 12;
const THUMB_X = 2392;
const THUMB_Y = 1317;

function tileUrl(definition: BasemapDefinition, z: number, x: number, y: number): string {
  return definition.url
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y));
}

/** Переключатель базовых карт в правом нижнем углу. */
export class BasemapSwitcher {
  private readonly row: HTMLElement;
  private readonly title: HTMLElement;
  private readonly buttons = new Map<BasemapId, HTMLButtonElement>();
  private readonly definitions = new Map<BasemapId, BasemapDefinition>();

  constructor(
    definitions: BasemapDefinition[],
    initial: BasemapId,
    private readonly onChange: (id: BasemapId) => void,
  ) {
    const row = document.getElementById('basemaps-row');
    const title = document.getElementById('basemap-current');
    if (!row || !title) throw new Error('Неверная разметка переключателя карт');

    this.row = row;
    this.title = title;

    const fragment = document.createDocumentFragment();

    for (const definition of definitions) {
      this.definitions.set(definition.id, definition);

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'basemap';
      button.title = definition.title;
      button.setAttribute('aria-label', definition.title);
      button.setAttribute('aria-pressed', String(definition.id === initial));
      button.dataset.basemap = definition.id;
      button.style.backgroundImage = `url("${tileUrl(definition, THUMB_ZOOM, THUMB_X, THUMB_Y)}")`;

      button.addEventListener('click', () => {
        this.setActive(definition.id);
        this.onChange(definition.id);
      });

      this.buttons.set(definition.id, button);
      fragment.append(button);
    }

    this.row.replaceChildren(fragment);
    this.setActive(initial);
  }

  setActive(id: BasemapId): void {
    for (const [buttonId, button] of this.buttons) {
      const active = buttonId === id;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }

    const definition = this.definitions.get(id);
    if (definition) this.title.textContent = definition.title;
  }
}
