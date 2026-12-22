import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainData, heightAt, resolveRoute, waypoints } from '../src/data/topography.js';

test('all map waypoints lead to existing portfolio routes', () => {
  assert.deepEqual(waypoints.map(point => point.href), ['#projects', '#intro/about', '#intro/skills', '#contact']);
  for (const point of waypoints) {
    assert.equal(resolveRoute(point.href), point.id);
    assert.ok(heightAt(point.x, point.z) > 1);
  }
});

test('existing project deep links and intro links resolve to their landscape destinations', () => {
  assert.equal(resolveRoute('#projects/games/Gizmo-Go-Kartz'), 'projects');
  assert.equal(resolveRoute('#projects/simulation/LiDAR-Terrain-Pipeline'), 'projects');
  assert.equal(resolveRoute('#projects/tools/Wireframe-Heightmap-Visualizer'), 'projects');
  assert.equal(resolveRoute('#intro'), 'about');
  assert.equal(resolveRoute('#intro/skills'), 'skills');
  for (const route of ['', '#map', '#unknown']) assert.equal(resolveRoute(route), 'map');
});

test('terrain stays finite, tapers at the edge, and has valid upward-facing triangles', () => {
  const { vertices, indices } = createTerrainData(40, 32);
  assert.equal(vertices.length, 41 * 33 * 3);
  assert.ok(vertices.every(Number.isFinite));
  assert.ok(indices.length > 0 && indices.length % 3 === 0);
  for (const index of indices) assert.ok(index >= 0 && index < vertices.length / 3);
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3).map(index => index * 3);
    const normalY = (vertices[b + 2] - vertices[a + 2]) * (vertices[c] - vertices[a]) - (vertices[b] - vertices[a]) * (vertices[c + 2] - vertices[a + 2]);
    assert.ok(normalY > 0);
  }
  assert.equal(heightAt(7, 0), 0);
  assert.equal(heightAt(0, 6), 0);
});
