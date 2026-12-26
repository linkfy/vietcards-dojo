/**
 * VietCards Dojo v12 — Set de iconos SVG propio (18 iconos, cero emojis)
 * Estilo uniforme: trazo 1.75, terminaciones redondeadas, viewBox 24x24.
 */

export const ICONS = {
  retreat: `<path d="M5 4v16"/><path d="M5 5h10l-2 4 2 4H5"/>`,
  audio: `<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.8a9 9 0 0 1 0 12.4"/>`,
  die: `<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="8.5" cy="8.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.1" fill="currentColor" stroke="none"/>`,
  streak: `<path d="M13 2L4.5 13h6l-1.5 9L19.5 10h-6L13 2z"/>`,
  shield: `<path d="M12 3l7 3v5.5c0 4.5-3 8.1-7 9.5-4-1.4-7-5-7-9.5V6l7-3z"/><path d="M9.5 12.2l1.8 1.8 3.7-4"/>`,
  heart: `<path d="M12 20s-7-4.6-8.6-9A5 5 0 0 1 12 6.8 5 5 0 0 1 20.6 11C19 15.4 12 20 12 20z"/>`,
  coin: `<circle cx="12" cy="12" r="8.5"/><rect x="9.5" y="9.5" width="5" height="5" rx="0.8"/>`,
  lacquer: `<path d="M12 3.2C9.5 7.2 6 10.7 6 14.5a6 6 0 0 0 12 0c0-3.8-3.5-7.3-6-11.3z"/><path d="M9.6 15a2.6 2.6 0 0 0 2.4 2.4"/>`,
  bamboo: `<path d="M12 3v18"/><path d="M8.5 8.5h7"/><path d="M8.5 15.5h7"/><path d="M12 9c2.4-2 5-2 6.5-1.2-1 2.2-3.4 3.5-6.5 3.2"/>`,
  ink: `<path d="M12 3l5.5 7.5L12 18l-5.5-7.5L12 3z"/><path d="M12 3v9"/><circle cx="12" cy="12.5" r="1.2" fill="currentColor" stroke="none"/><path d="M8 21h8"/>`,
  map: `<path d="M3.5 6.5l5.5-2.5 6 2.5 5.5-2.5v13.5L15 20l-6-2.5-5.5 2.5V6.5z"/><path d="M9 4v13.5"/><path d="M15 6.5V20"/>`,
  deck: `<rect x="5" y="6" width="11" height="14" rx="2"/><path d="M9 4h8a2 2 0 0 1 2 2v12"/><path d="M8.5 11h4"/><path d="M8.5 14.5h3"/>`,
  village: `<path d="M3.5 11.5L12 4.5l8.5 7"/><path d="M6 10.5V20h12v-9.5"/><path d="M10 20v-5h4v5"/>`,
  shop: `<path d="M4 9.5L5.8 4.5h12.4L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M6 12.2V20h12v-7.8"/><path d="M10 20v-4h4v4"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
  close: `<path d="M6 6l12 12"/><path d="M18 6L6 18"/>`,
  spark: `<path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3z"/><path d="M18.5 4v3"/><path d="M17 5.5h3"/>`,
  amulet: `<path d="M12 3v3"/><circle cx="12" cy="12" r="5.5"/><path d="M12 9.5l1.6 2.5-1.6 2.5-1.6-2.5L12 9.5z"/><path d="M12 17.5V21"/>`
};

/**
 * Renderiza un icono SVG de la librería propia v12.
 * @param {keyof typeof ICONS} name
 * @param {number} [size=20]
 * @param {string} [className='']
 * @returns {string}
 */
export function icon(name, size = 20, className = '') {
  const body = ICONS[name] || ICONS.spark;
  const cls = className ? ` class="${className}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${cls}>${body}</svg>`;
}
