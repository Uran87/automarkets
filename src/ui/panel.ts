export type RouteView = {
  id: string;
  org: string;
  label: string;
  schedule: string;
  color: string;
};

export type OrgView = {
  name: string;
  color: string;
  count: number;
};

export type PanelCallbacks = {
  onToggleOrg: (org: string, visible: boolean) => void;
  onSelectRoute: (id: string) => void;
  onHoverRoute: (id: string | null) => void;
};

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

function must<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Не найден элемент #${id}`);
  return node as T;
}

export class Panel {
  private readonly panel = must<HTMLElement>('panel');
  private readonly orgsEl = must<HTMLElement>('org-filter');
  private readonly routesEl = must<HTMLElement>('route-list');
  private readonly routesCountEl = must<HTMLElement>('routes-count');
  private readonly toggleBtn = must<HTMLButtonElement>('btn-panel');
  private readonly openBtn = must<HTMLButtonElement>('btn-panel-open');

  private selectedId: string | null = null;

  constructor(private readonly callbacks: PanelCallbacks) {
    this.orgsEl.addEventListener('change', (event) => {
      const target = event.target;
      if (target instanceof HTMLInputElement && target.dataset.org) {
        this.callbacks.onToggleOrg(target.dataset.org, target.checked);
      }
    });

    this.toggleBtn.addEventListener('click', () => {
      if (this.panel.classList.contains('is-open')) this.close();
      else this.open();
    });

    this.openBtn.addEventListener('click', () => {
      this.open();
    });

    for (const toggle of document.querySelectorAll<HTMLButtonElement>('.block__toggle')) {
      toggle.addEventListener('click', () => {
        const targetId = toggle.getAttribute('aria-controls');
        const target = targetId ? document.getElementById(targetId) : null;
        if (!target) return;

        const willOpen = target.hidden;
        target.hidden = !willOpen;
        toggle.setAttribute('aria-expanded', String(willOpen));
      });
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.panel.classList.contains('is-open')) {
        this.close();
      }
    });
  }

  setOrgs(orgs: OrgView[], visible: Set<string>): void {
    const fragment = document.createDocumentFragment();

    for (const org of orgs) {
      const label = el('label', 'org');
      label.title = org.name;

      const input = document.createElement('input');
      input.type = 'checkbox';
      input.className = 'org__input';
      input.checked = visible.has(org.name);
      input.dataset.org = org.name;

      const dot = el('span', 'org__dot');
      dot.style.background = org.color;

      label.append(input, dot, el('span', 'org__name', org.name), el('span', 'org__count', String(org.count)));
      fragment.append(label);
    }

    this.orgsEl.replaceChildren(fragment);
  }

  setRoutes(routes: RouteView[], visible: Set<string>): void {
    const visibleRoutes = routes.filter((route) => visible.has(route.org));
    this.routesCountEl.textContent = String(visibleRoutes.length);

    const groups = new Map<string, RouteView[]>();
    for (const route of visibleRoutes) {
      const list = groups.get(route.org) ?? [];
      list.push(route);
      groups.set(route.org, list);
    }

    const fragment = document.createDocumentFragment();

    for (const [org, list] of groups) {
      const group = el('div', 'route-group');

      const head = el('div', 'route-group__head');
      const dot = el('span', 'route-group__dot');
      dot.style.background = list[0]?.color ?? '#64748b';
      head.append(dot, el('span', 'route-group__name', org));
      group.append(head);

      for (const route of list) {
        const button = el('button', 'route');
        button.type = 'button';
        button.dataset.routeId = route.id;
        if (route.id === this.selectedId) button.classList.add('is-active');

        const color = el('span', 'route__color');
        color.style.background = route.color;

        const main = el('span', 'route__main');
        main.append(
          el('span', 'route__title', route.label),
          el('span', 'route__sub', route.schedule || 'Расписание не указано'),
        );

        button.append(color, main);
        button.addEventListener('click', () => {
          this.callbacks.onSelectRoute(route.id);
          if (window.matchMedia('(max-width: 900px)').matches) this.close();
        });
        button.addEventListener('pointerenter', () => this.callbacks.onHoverRoute(route.id));
        button.addEventListener('pointerleave', () => this.callbacks.onHoverRoute(null));
        button.addEventListener('focus', () => this.callbacks.onHoverRoute(route.id));
        button.addEventListener('blur', () => this.callbacks.onHoverRoute(null));

        group.append(button);
      }

      fragment.append(group);
    }

    if (groups.size === 0) {
      fragment.append(el('p', 'routes__empty', 'Нет маршрутов выбранных организаций'));
    }

    this.routesEl.replaceChildren(fragment);
  }

  setSelected(id: string | null): void {
    this.selectedId = id;
    for (const node of this.routesEl.querySelectorAll<HTMLElement>('[data-route-id]')) {
      node.classList.toggle('is-active', node.dataset.routeId === id);
    }
  }

  open(): void {
    this.panel.classList.add('is-open');
    this.toggleBtn.setAttribute('aria-expanded', 'true');
    document.getElementById('app')?.classList.add('panel-open');
  }

  close(): void {
    this.panel.classList.remove('is-open');
    this.toggleBtn.setAttribute('aria-expanded', 'false');
    document.getElementById('app')?.classList.remove('panel-open');
  }
}
