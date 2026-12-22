import { waypoints } from '../data/topography.js';
import { featuredProjectIds, projects, projectCategories } from '../data/projects.js';

function renderFeaturedPreview(id) {
  const project = projects.find(project => project.id === id);
  const category = projectCategories.find(category => category.projectIds.includes(id));
  return `<a class="map-featured-card" href="#projects/${category.id}/${project.id}">
    <span class="map-featured-image"><img src="${project.media}" alt="" width="320" height="320" loading="lazy" decoding="async" /></span>
    <span class="map-featured-copy"><strong>${project.title}</strong></span>
  </a>`;
}

export function renderWaypoints() {
  return waypoints.map(point => `
    <a class="waypoint" href="${point.href}" data-waypoint="${point.id}" aria-label="Explore ${point.name}">
      <span class="waypoint-card">
        <span class="waypoint-number">${point.number}</span>
        <span class="waypoint-copy"><strong>${point.name}</strong><span>${point.subtitle}</span></span>
        <span class="waypoint-arrow" aria-hidden="true">↗</span>
      </span>
      <span class="waypoint-stem" aria-hidden="true"></span>
      <span class="waypoint-dot" aria-hidden="true"></span>
    </a>
  `).join('');
}

export function renderMap(root) {
  root.innerHTML = `
    <section class="portfolio-map" aria-labelledby="map-title">
      <div class="map-introduction">
        <span class="banner-code">// Game / Simulation / Systems</span>
        <h1 id="map-title">Logan<br> Larrondo</h1>
        <p>Game / simulation developer, systems designer, with a specialty in source / quality control, build pipelines, and algorithmic programming.</p>
      </div>
      <section class="map-featured" aria-labelledby="map-featured-title">
        <div class="map-featured-heading"><h2 id="map-featured-title">Featured projects</h2></div>
        <div class="map-featured-list">${featuredProjectIds.map(renderFeaturedPreview).join('')}</div>
      </section>
      <div class="map-controls" role="group" aria-label="Map controls">
        <button type="button" data-map-control="view" aria-label="Switch to overhead view" aria-pressed="false" title="Overhead view">◇</button>
        <button type="button" data-map-control="zoom-in" aria-label="Zoom in" title="Zoom in">+</button>
        <button type="button" data-map-control="zoom-out" aria-label="Zoom out" title="Zoom out">−</button>
        <button type="button" data-map-control="palette" aria-label="Use blue contour lines" aria-pressed="false" title="Change contour color"><span class="map-palette-dot"></span></button>
        <button type="button" data-map-control="motion" aria-label="Pause map motion" aria-pressed="false" title="Pause map motion">Ⅱ</button>
      </div>
      <div class="map-readout">
        <div class="map-survey" aria-hidden="true"><span>LL / PORTFOLIO</span><i></i><span>GAME DEVELOPMENT · SIMULATION · TOOLS</span></div>
        <div class="map-gesture-hint"><span class="map-gesture-action"><span aria-hidden="true">✛</span> DRAG TO ROTATE</span><span class="map-gesture-action"><span aria-hidden="true">↗</span> CLICK A WAYPOINT TO EXPLORE</span></div>
      </div>
    </section>
  `;
}

export function createMapControls(root, getLandscape, motionQuery) {
  let overhead = false, blue = false, paused = motionQuery.matches;

  function sync() {
    const view = root.querySelector('[data-map-control="view"]');
    const palette = root.querySelector('[data-map-control="palette"]');
    const motion = root.querySelector('[data-map-control="motion"]');
    view?.setAttribute('aria-pressed', String(overhead));
    view?.setAttribute('aria-label', overhead ? 'Switch to relief view' : 'Switch to overhead view');
    palette?.setAttribute('aria-pressed', String(blue));
    palette?.setAttribute('aria-label', blue ? 'Use orange contour lines' : 'Use blue contour lines');
    motion?.setAttribute('aria-pressed', String(paused));
    motion?.setAttribute('aria-label', paused ? 'Resume map motion' : 'Pause map motion');
    if (motion) motion.textContent = paused ? '▷' : 'Ⅱ';
    for (const button of [view, palette, motion]) if (button) button.title = button.getAttribute('aria-label');
    document.documentElement.dataset.mapPalette = blue ? 'blue' : 'orange';
  }

  function apply() {
    const scene = getLandscape();
    scene?.setView(overhead);
    scene?.setPalette(blue ? 'glacial' : 'ember');
    scene?.setMotion(paused);
    sync();
  }

  function click(event) {
    const control = event.target.closest('[data-map-control]')?.dataset.mapControl;
    if (!control) return;
    if (control === 'view') overhead = !overhead;
    if (control === 'palette') blue = !blue;
    if (control === 'motion') paused = !paused;
    if (control === 'zoom-in') getLandscape()?.zoom(-1.5);
    else if (control === 'zoom-out') getLandscape()?.zoom(1.5);
    else apply();
  }

  function preferenceChanged(event) {
    paused = event.matches;
    getLandscape()?.setReducedMotion(event.matches);
    getLandscape()?.setMotion(paused);
    sync();
  }
  root.addEventListener('click', click);
  motionQuery.addEventListener('change', preferenceChanged);
  return {
    sync,
    apply,
    stop() {
      root.removeEventListener('click', click);
      motionQuery.removeEventListener('change', preferenceChanged);
    },
  };
}
