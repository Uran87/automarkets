import Icon from 'ol/style/Icon';

export type PinGlyph = 'bus' | 'clock' | 'check';

const GLYPHS: Record<PinGlyph, string> = {
  bus: '<path d="M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z" fill="#ffffff"/>',
  clock:
    '<circle cx="12" cy="12" r="8.4" fill="none" stroke="#ffffff" stroke-width="2.6"/>' +
    '<path d="M12 7v5.2l3.5 2.1" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  check:
    '<path d="M5.2 12.6l4.4 4.4 9.2-9.6" fill="none" stroke="#ffffff" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>',
};

const PIN_BODY =
  'M16 41C16 41 29.6 25.6 29.6 16.2C29.6 8.1 23.5 2 16 2C8.5 2 2.4 8.1 2.4 16.2C2.4 25.6 16 41 16 41Z';

function pinSvg(color: string, glyph: PinGlyph): string {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42">' +
    `<path d="${PIN_BODY}" fill="${color}" stroke="#ffffff" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<g transform="translate(8.6 8.6) scale(0.62)">${GLYPHS[glyph]}</g>` +
    '</svg>'
  );
}

const cache = new Map<string, Icon>();

/** Маркер-«пин» с пиктограммой внутри. Кэшируется по цвету, глифу и масштабу. */
export function pinIcon(color: string, glyph: PinGlyph, scale = 1): Icon {
  const key = `${color}|${glyph}|${scale}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const icon = new Icon({
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pinSvg(color, glyph))}`,
    anchor: [0.5, 1],
    anchorXUnits: 'fraction',
    anchorYUnits: 'fraction',
    scale,
  });

  cache.set(key, icon);
  return icon;
}
