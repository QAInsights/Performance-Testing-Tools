// Shared 64-unit Cutout artwork for Astro, social cards and install icons.
export const graphite = '#171A1E';
export const yellow = '#FFDA38';
export const cutoutPath =
  'M16 4H43C56 4 63 13 60 25C58 37 48 44 35 44H25L20 60H4ZM33 10L18 28H30L24 42L47 20H35L44 10Z';

export function brandMark(x, y, size) {
  return `<g transform="translate(${x} ${y}) scale(${size / 64})"><path fill="${yellow}" fill-rule="evenodd" d="${cutoutPath}"/></g>`;
}

export function brandIcon(size, { padding = 0.09375, tiled = true } = {}) {
  const offset = size * padding;
  const radius = tiled ? size * 0.1875 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Performance Testing Tools">
  <rect width="${size}" height="${size}" rx="${radius}" fill="${graphite}"/>
  ${brandMark(offset, offset, size - 2 * offset)}
</svg>\n`;
}
