import * as THREE from 'three';
import { createTerrainData, heightAt, waypoints, clamp } from '../data/topography.js';

const palettes = {
  ember: { line: '#ff8c00', major: '#f0dcc0' },
  glacial: { line: '#50b9db', major: '#c0e7f3' },
};

export function createLandscape(container, labels, reducedMotion) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    container.classList.add('landscape-fallback');
    labels.classList.add('labels-fallback');
    return { setRoute() {}, setView() {}, zoom() {}, setPalette() {}, setMotion() {}, setReducedMotion() {}, refresh() {}, stop() {} };
  }
  container.appendChild(renderer.domElement);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setClearColor(0x090d10, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(37, 1, .1, 100);
  const land = new THREE.Group();
  scene.add(land);

  const terrainData = createTerrainData();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(terrainData.vertices, 3));
  geometry.setIndex(terrainData.indices);
  geometry.computeVertexNormals();
  const uniforms = {
    uLine: { value: new THREE.Color(palettes.ember.line) },
    uMajor: { value: new THREE.Color(palettes.ember.major) },
    uSpacing: { value: .075 },
    uTime: { value: 0 },
    uAmbient: { value: reducedMotion ? 0 : 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying float vHeight;
      varying vec3 vNormal;
      varying vec3 vPosition;
      void main() {
        vHeight = position.y;
        vNormal = normalize(normalMatrix * normal);
        vPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uLine;
      uniform vec3 uMajor;
      uniform float uSpacing;
      uniform float uTime;
      uniform float uAmbient;
      varying float vHeight;
      varying vec3 vNormal;
      varying vec3 vPosition;
      void main() {
        float h = vHeight / uSpacing;
        float minorDist = abs(fract(h - 0.5) - 0.5) / max(fwidth(h), 0.001);
        float majorH = h / 5.0;
        float majorDist = abs(fract(majorH - 0.5) - 0.5) / max(fwidth(majorH), 0.001);
        float minorLine = 1.0 - smoothstep(0.35, 1.05, minorDist);
        float majorLine = 1.0 - smoothstep(0.6, 1.5, majorDist);
        float light = max(dot(normalize(vNormal), normalize(vec3(-0.4, 0.8, 0.5))), 0.0);
        vec3 base = vec3(0.005, 0.009, 0.012) + light * vec3(0.006, 0.008, 0.01);
        float sweep = pow(max(0.0, 1.0 - abs(vPosition.x - mod(uTime * 0.35, 23.0) + 11.0) / 0.9), 3.0) * uAmbient;
        vec3 color = base + uLine * minorLine * (0.26 + light * 0.2) + uMajor * majorLine * 0.38;
        color += uMajor * minorLine * sweep * 0.28;
        float edge = smoothstep(0.04, 0.16, vHeight);
        gl_FragColor = vec4(color, edge);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
  });
  land.add(new THREE.Mesh(geometry, material));

  const grid = new THREE.GridHelper(36, 72, 0x536055, 0x536055);
  grid.position.y = -.09;
  grid.material.transparent = true;
  grid.material.opacity = .065;
  grid.material.depthWrite = false;
  scene.add(grid);

  const particles = [];
  for (let i = 0; i < 250; i++) {
    const x = Math.sin(i * 127.1) * 6.3, z = Math.sin(i * 311.7) * 4.7;
    const y = heightAt(x, z);
    if (y > .1) particles.push(x, y + .018, z);
  }
  const pointGeometry = new THREE.BufferGeometry();
  pointGeometry.setAttribute('position', new THREE.Float32BufferAttribute(particles, 3));
  const pointMaterial = new THREE.PointsMaterial({ color: '#e4b77f', size: .018, transparent: true, opacity: .34, depthWrite: false });
  land.add(new THREE.Points(pointGeometry, pointMaterial));

  const routeVertices = [];
  const order = [waypoints[0], waypoints[1], waypoints[2], waypoints[3]];
  for (let i = 0; i < order.length - 1; i++) {
    for (let step = 0; step <= 50; step++) {
      const t = step / 50;
      const x = THREE.MathUtils.lerp(order[i].x, order[i+1].x, t);
      const z = THREE.MathUtils.lerp(order[i].z, order[i+1].z, t);
      routeVertices.push(x, heightAt(x, z) + .035, z);
    }
  }
  const routeGeometry = new THREE.BufferGeometry();
  routeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(routeVertices, 3));
  const routeMaterial = new THREE.LineDashedMaterial({ color: '#f0c99b', transparent: true, opacity: .28, dashSize: .055, gapSize: .085 });
  const route = new THREE.Line(routeGeometry, routeMaterial);
  route.computeLineDistances();
  land.add(route);

  const anchors = waypoints.map(p => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(.075, .1, 40), new THREE.MeshBasicMaterial({ color: '#f4c68d', transparent: true, opacity: .85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, heightAt(p.x, p.z) + .055, p.z);
    land.add(ring);
    return { data: p, vector: new THREE.Vector3(p.x, heightAt(p.x, p.z) + .065, p.z), element: labels.querySelector(`[data-waypoint="${p.id}"]`) };
  });

  let width = 0, height = 0, routeName = 'map', flat = false, paused = reducedMotion;
  let stopped = false, animationFrame = 0, observer;
  let isDragging = false, startX = 0, startY = 0;
  let turn = -.28, targetTurn = -.28, tilt = .82, targetTilt = .82;
  let distance = 20.7, targetDistance = 20.7, offset = 1.75, targetOffset = 1.75;
  let relief = 1, targetRelief = 1, lastFrame = performance.now(), time = 0, dirty = true;
  let pointerX = 0, pointerY = 0, parallaxX = 0, parallaxY = 0;
  let dragTurn = 0, dragTilt = 0;
  const projected = new THREE.Vector3();
  let heroBottom = 0, navigationHeight = 0, featuredBounds = null;

  function resize() {
    if (stopped) return;
    width = container.clientWidth; height = container.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.fov = width < 760 ? 55 : 37;
    camera.updateProjectionMatrix();
    const overheadButton = document.querySelector('[data-map-control="view"]');
    const mapShift = routeName === 'map'
      ? 2 * (overheadButton?.getBoundingClientRect().width ?? (width < 760 ? 30 : 36))
      : 0;
    const mapVerticalOffset = routeName === 'map' && width >= 760 ? -Math.min(36, height * .04) : 0;
    // An off-axis camera shifts the terrain and its projected waypoints together.
    if (mapShift || mapVerticalOffset) camera.setViewOffset(width, height, -mapShift, mapVerticalOffset, width, height);
    else camera.clearViewOffset();
    anchors.forEach(anchor => {
      anchor.width = anchor.element.offsetWidth;
      anchor.height = anchor.element.offsetHeight;
      anchor.cardHeight = anchor.element.querySelector('.waypoint-card').offsetHeight;
    });
    const hero = document.querySelector('.map-introduction');
    navigationHeight = document.querySelector('.topbar').offsetHeight;
    // Layout offsets stay stable while the page rotates during navigation.
    heroBottom = hero ? hero.offsetTop + hero.offsetHeight + document.querySelector('#page').offsetTop : 0;
    const featured = document.querySelector('.map-featured');
    featuredBounds = featured && width >= 760 ? {
      right: featured.offsetLeft + featured.offsetWidth,
      top: featured.offsetTop + document.querySelector('#page').offsetTop,
      bottom: featured.offsetTop + document.querySelector('#page').offsetTop + featured.offsetHeight,
    } : null;
    if (width < 760) {
      targetDistance = routeName === 'map' ? 28 : 26;
      targetOffset = routeName === 'map' ? .3 : 4.3;
    } else {
      targetDistance = routeName === 'map' ? 20.7 : 18.7;
      targetOffset = routeName === 'map' ? 2.3 : 4.6;
    }
    dirty = true;
  }
  observer = new ResizeObserver(resize);
  observer.observe(container);
  document.fonts.ready.then(resize);
  resize();

  renderer.domElement.addEventListener('pointerdown', event => {
    if (routeName !== 'map' || event.button !== 0) return;
    isDragging = true;
    startX = event.clientX; startY = event.clientY;
    dragTurn = targetTurn; dragTilt = targetTilt;
    renderer.domElement.setPointerCapture(event.pointerId);
    container.classList.add('is-dragging');
  });
  renderer.domElement.addEventListener('pointermove', event => {
    if (!isDragging) return;
    const dx = event.clientX - startX, dy = event.clientY - startY;
    targetTurn = dragTurn + dx * .0045;
    if (!flat) targetTilt = clamp(dragTilt + dy * .0025, .42, 1.25);
    dirty = true;
  });
  const stopDrag = () => { isDragging = false; container.classList.remove('is-dragging'); };
  renderer.domElement.addEventListener('pointerup', stopDrag);
  renderer.domElement.addEventListener('pointercancel', stopDrag);
  const trackPointer = e => {
    pointerX = (e.clientX / window.innerWidth - .5) * 2;
    pointerY = (e.clientY / window.innerHeight - .5) * 2;
  };
  window.addEventListener('pointermove', trackPointer, { passive: true });
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    container.classList.add('landscape-fallback');
    labels.classList.add('labels-fallback');
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    container.classList.remove('landscape-fallback');
    labels.classList.remove('labels-fallback');
    dirty = true;
  });

  function frame(now) {
    if (stopped) return;
    animationFrame = requestAnimationFrame(frame);
    const dt = Math.min((now - lastFrame) / 1000, .05); lastFrame = now;
    if (document.hidden) return;
    const blend = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.4);
    const before = Math.abs(turn-targetTurn) + Math.abs(tilt-targetTilt) + Math.abs(offset-targetOffset) + Math.abs(distance-targetDistance) + Math.abs(relief-targetRelief);
    turn += (targetTurn - turn) * blend;
    tilt += (targetTilt - tilt) * blend;
    distance += (targetDistance - distance) * blend;
    offset += (targetOffset - offset) * blend;
    relief += (targetRelief - relief) * blend;
    const ambient = !paused && routeName === 'map';
    if (ambient) time += dt;
    const px = ambient ? pointerX * .026 : 0, py = ambient ? pointerY * .014 : 0;
    parallaxX += (px-parallaxX) * blend;
    parallaxY += (py-parallaxY) * blend;
    if (!dirty && !ambient && before < .0001 && Math.abs(parallaxX) + Math.abs(parallaxY) < .0001) return;
    uniforms.uTime.value = time;
    land.rotation.y = turn + parallaxX;
    land.position.set(offset, width < 760 ? -6.3 : -1.15, 0);
    land.scale.y = relief;
    grid.position.y = land.position.y - .1;
    camera.position.set(0, Math.sin(tilt + parallaxY) * distance, Math.cos(tilt + parallaxY) * distance);
    camera.lookAt(0, .15, 0);
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    if (routeName === 'map') {
      anchors.forEach(anchor => {
        projected.copy(anchor.vector).applyMatrix4(land.matrixWorld).project(camera);
        const halfLabel = anchor.width / 2;
        const leftLimit = width < 760 ? halfLabel + 16 : width * .43 + halfLabel;
        const x = clamp((projected.x * .5 + .5) * width, leftLimit, width - halfLabel - 16);
        const rawY = (-projected.y * .5 + .5) * height;
        const y = width < 760
          ? clamp(rawY, Math.max(height * .43, heroBottom + anchor.height + 16), height - 190)
          : clamp(rawY, navigationHeight + anchor.height + 12, height - 130);
        // Let a label clear the project row while its stem stays on the terrain.
        const cardTop = y - anchor.height;
        const crossesProjects = featuredBounds && cardTop < featuredBounds.bottom
          && cardTop + anchor.cardHeight > featuredBounds.top;
        const labelOffset = crossesProjects
          ? clamp(featuredBounds.right + 16 - (x - halfLabel), 0, width - 16 - (x + halfLabel))
          : 0;
        anchor.element.style.setProperty('--waypoint-label-offset', `${labelOffset}px`);
        anchor.element.style.left = `${x}px`;
        anchor.element.style.top = `${y}px`;
        anchor.element.style.zIndex = String(20 + Math.round((1-projected.z) * 100));
        anchor.element.classList.toggle('offscreen', projected.z > 1);
      });
    }
    renderer.render(scene, camera);
    dirty = false;
  }
  animationFrame = requestAnimationFrame(frame);

  return {
    refresh: resize,
    setRoute(name) {
      const old = routeName; routeName = name;
      if (old !== name) {
        const turns = { map: -.28, projects: .9, about: 2.2, skills: 3.8, contact: 5.2 };
        const desired = turns[name];
        let delta = ((desired - targetTurn) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
        if (name !== 'map' && Math.abs(delta) < .6) delta += 1;
        targetTurn += delta;
      }
      targetTilt = flat ? 1.5 : name === 'map' ? .82 : .94;
      resize();
    },
    setView(overhead) { flat = overhead; targetTilt = flat ? 1.5 : .82; dirty = true; },
    zoom(delta) { targetDistance = clamp(targetDistance + delta, width < 760 ? 24 : 16, width < 760 ? 36 : 29); dirty = true; },
    setPalette(name) {
      uniforms.uLine.value.set(palettes[name].line); uniforms.uMajor.value.set(palettes[name].major);
      pointMaterial.color.set(palettes[name].line); routeMaterial.color.set(palettes[name].major);
      dirty = true;
    },
    setMotion(value) { paused = value; uniforms.uAmbient.value = value ? 0 : 1; dirty = true; },
    setReducedMotion(value) { reducedMotion = value; dirty = true; },
    stop() {
      stopped = true;
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
      window.removeEventListener('pointermove', trackPointer);
      scene.traverse(object => {
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach(m => m.dispose());
        else object.material?.dispose();
      });
      renderer.dispose();
    },
  };
}
