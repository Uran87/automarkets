function must<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Не найден элемент #${id}`);
  return node as T;
}

/** Показывает презентацию проекта в модальном окне поверх карты. */
export class PresentationViewer {
  private readonly modal = must<HTMLElement>('presentation-modal');
  private readonly frame = must<HTMLIFrameElement>('presentation-frame');
  private readonly closeBtn = must<HTMLButtonElement>('presentation-close');
  private readonly link = must<HTMLButtonElement>('presentation-link');
  private readonly preziModal = must<HTMLElement>('prezi-modal');
  private readonly preziClose = must<HTMLButtonElement>('prezi-close');
  private readonly preziLink = must<HTMLButtonElement>('prezi-link');
  private readonly preziFrame = must<HTMLIFrameElement>('prezi-frame');
  private readonly source = '/presentation/index.html';
  private readonly preziSource = '/presentation/prezi.html';

  private open = false;
  private preziOpen = false;

  constructor() {
    this.link.addEventListener('click', () => this.show());
    this.closeBtn.addEventListener('click', () => this.hide());
    this.preziLink.addEventListener('click', () => this.showPrezi());
    this.preziClose.addEventListener('click', () => this.hidePrezi());

    for (const backdrop of this.modal.querySelectorAll<HTMLElement>(
      '[data-presentation-close]',
    )) {
      backdrop.addEventListener('click', () => this.hide());
    }

    for (const backdrop of this.preziModal.querySelectorAll<HTMLElement>(
      '[data-prezi-close]',
    )) {
      backdrop.addEventListener('click', () => this.hidePrezi());
    }

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (this.open) this.hide();
      if (this.preziOpen) this.hidePrezi();
    });
  }

  private show(): void {
    this.open = true;
    this.modal.hidden = false;

    if (this.frame.getAttribute('src') !== this.source) {
      this.frame.src = this.source;
    }

    this.closeBtn.focus();
  }

  private hide(): void {
    if (!this.open) return;

    this.open = false;
    this.modal.hidden = true;
    this.frame.src = 'about:blank';
    this.link.focus({ preventScroll: true });
  }

  private showPrezi(): void {
    this.preziOpen = true;
    this.preziModal.hidden = false;

    if (this.preziFrame.getAttribute('src') !== this.preziSource) {
      this.preziFrame.src = this.preziSource;
    }

    this.preziClose.focus();
  }

  private hidePrezi(): void {
    if (!this.preziOpen) return;

    this.preziOpen = false;
    this.preziModal.hidden = true;
    this.preziFrame.src = 'about:blank';
    this.preziLink.focus({ preventScroll: true });
  }
}
