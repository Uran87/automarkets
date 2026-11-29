import Overlay from 'ol/Overlay';
import type { Coordinate } from 'ol/coordinate';

/** Всплывающая карточка, привязанная к координате карты. */
export class Popup {
  readonly overlay: Overlay;

  private readonly element: HTMLElement;
  private readonly body: HTMLElement;
  private onClose: (() => void) | null = null;

  constructor(element: HTMLElement) {
    const body = element.querySelector<HTMLElement>('.popup__body');
    const close = element.querySelector<HTMLButtonElement>('.popup__close');
    if (!body || !close) throw new Error('Неверная разметка попапа');

    this.element = element;
    this.body = body;
    this.overlay = new Overlay({
      element,
      positioning: 'bottom-center',
      offset: [0, -14],
      autoPan: { animation: { duration: 250 }, margin: 24 },
      stopEvent: true,
    });

    close.addEventListener('click', () => this.hide());
  }

  get isOpen(): boolean {
    return this.overlay.getPosition() !== undefined;
  }

  show(
    coordinate: Coordinate,
    content: Node,
    offsetY: number,
    onClose?: () => void,
    below = false,
  ): void {
    this.setContent(content);
    this.element.classList.toggle('popup--below', below);
    this.overlay.setPositioning(below ? 'top-center' : 'bottom-center');
    this.overlay.setOffset([0, offsetY]);
    this.overlay.setPosition(coordinate);
    this.onClose = onClose ?? null;
    this.body.scrollTop = 0;
  }

  setContent(content: Node): void {
    this.body.replaceChildren(content);
  }

  hide(): void {
    if (!this.isOpen) {
      this.onClose = null;
      return;
    }

    this.overlay.setPosition(undefined);
    const callback = this.onClose;
    this.onClose = null;
    callback?.();
  }
}
