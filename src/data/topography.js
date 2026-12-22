// A deterministic height field shared by the terrain, contours, and waypoints.
export const WIDTH = 13;
export const DEPTH = 10;
export const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

export function heightAt(x, z) {
  const gaussian = (cx, cz, sx, sz, h) => h * Math.exp(-((x-cx)**2 / sx + (z-cz)**2 / sz));
  const edge = clamp(1 - (x / 6.6)**4 - (z / 5.1)**4, 0, 1);
  const mountains = gaussian(-2.6, .3, 2.2, 2.6, 2.5)
    + gaussian(.5, -1.65, 2.1, 2.4, 3.25)
    + gaussian(3.3, .15, 1.5, 2.1, 2.1)
    + gaussian(.5, 2.5, 3.2, 1.2, 1.5)
    + gaussian(-4, -2.2, 1.8, 1.5, .85);
  const texture = .11 * Math.sin(x * 2.1 + Math.sin(z * 1.9))
    + .065 * Math.cos(z * 3.4 + x * 1.7) + .035 * Math.sin(x * 6.2 - z * 2.8);
  return Math.max(0, (mountains + .17 + texture) * edge);
}

export const waypoints = [
  { id: 'projects', number: '01', name: 'Projects', subtitle: 'Games / Simulation / Tools', href: '#projects', x: -2.9, z: .55 },
  { id: 'about', number: '02', name: 'About', subtitle: 'The developer behind the work', href: '#intro/about', x: .35, z: -1.8 },
  { id: 'skills', number: '03', name: 'Skills', subtitle: 'Languages / Engines / Pipelines', href: '#intro/skills', x: 3.25, z: .1 },
  { id: 'contact', number: '04', name: 'Contact', subtitle: 'Links / Email / Résumé', href: '#contact', x: .35, z: 2.6 },
];

export function resolveRoute(hash) {
  const [page, section] = hash.replace(/^#/, '').split('/');
  if (page === 'projects' || page === 'contact') return page;
  if (page === 'intro') return section === 'skills' ? 'skills' : 'about';
  return 'map';
}

export function createTerrainData(columns = 200, rows = 160) {
  const vertices = [], indices = [], heights = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const x = (col / columns - .5) * WIDTH;
      const z = (row / rows - .5) * DEPTH;
      const y = heightAt(x, z);
      vertices.push(x, y, z);
      heights.push(y);
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col, b = a + 1, c = a + columns + 1, d = c + 1;
      if (heights[a] > .04 && heights[b] > .04 && heights[c] > .04 && heights[d] > .04) {
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  return { vertices, indices };
}
