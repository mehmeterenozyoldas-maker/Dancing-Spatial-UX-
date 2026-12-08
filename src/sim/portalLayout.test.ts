import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePortalCameraProjection,
  computePortalUnion,
  type PortalViewportRect,
} from './portalLayout';

test('computePortalUnion spans separated multi-screen windows accurately', () => {
  const portals: PortalViewportRect[] = [
    { id: 'win-a', vpX: 100, vpY: 80, vpW: 800, vpH: 600 },
    { id: 'win-b', vpX: 920, vpY: 140, vpW: 540, vpH: 540 },
  ];
  const union = computePortalUnion(portals);
  assert.equal(union.minX, 100);
  assert.equal(union.minY, 80);
  assert.equal(union.maxX, 1460);
  assert.equal(union.maxY, 680);
  assert.equal(union.width, 1360);
  assert.equal(union.height, 600);
});

test('computePortalCameraProjection stitches separated portals with distortion-free aspect', () => {
  const winA: PortalViewportRect = { id: 'win-a', vpX: 100, vpY: 80, vpW: 800, vpH: 600 };
  const winB: PortalViewportRect = { id: 'win-b', vpX: 920, vpY: 140, vpW: 540, vpH: 540 };
  const all = [winA, winB];

  const projA = computePortalCameraProjection(winA, all, true);
  assert.equal(projA.useViewOffset, true);
  assert.equal(projA.fullW, 1360);
  assert.equal(projA.fullH, 600);
  assert.equal(projA.offsetX, 0);
  assert.equal(projA.offsetY, 0);
  assert.ok(Math.abs(projA.aspect - 1360 / 600) < 1e-6);

  const projB = computePortalCameraProjection(winB, all, true);
  assert.equal(projB.useViewOffset, true);
  assert.equal(projB.offsetX, 820);
  assert.equal(projB.offsetY, 60);
  assert.ok(Math.abs(projB.aspect - 1360 / 600) < 1e-6);
});

test('overlapping tabs fall back to synchronized multi-angle witness views instead of broken cropping', () => {
  const tab1: PortalViewportRect = { id: 'win-1', vpX: 0, vpY: 44, vpW: 1280, vpH: 720 };
  const tab2: PortalViewportRect = { id: 'win-2', vpX: 0, vpY: 44, vpW: 1280, vpH: 720 };
  const proj2 = computePortalCameraProjection(tab2, [tab1, tab2], true);

  assert.equal(proj2.useViewOffset, false);
  assert.ok(proj2.azimuthOffset > 0.5);
  assert.ok(Math.abs(proj2.aspect - 1280 / 720) < 1e-6);

  const isolated = computePortalCameraProjection(tab2, [tab1, tab2], false);
  assert.equal(isolated.useViewOffset, false);
  assert.equal(isolated.azimuthOffset, 0);
});
