import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LAYERS,
  applyOrthoLock,
  circleCircleIntersections,
  computeSectionProperties,
  createChamferBetweenLines,
  createFilletBetweenLines,
  findNearestSnap,
  lineCircleIntersections,
  lineLineIntersection,
  mirrorEntity,
  offsetEntity,
} from './geometryMath';
import {
  calculateSpurGearSpecs,
  generateBoltCircleFlange,
  generateInvoluteSpurGear,
} from './parametricGenerators';
import { calculateIso286Fit } from './toleranceMath';
import { generateThreeViewProjections } from './projectionEngine';
import { exportBomToCsv, exportSketchToSvg, exportToDxf } from './exporters';
import { SAMPLE_PARTS } from './sampleParts';
import type { CadEntity, LineEntity, SnapSettings, TitleBlockData } from '../types/cad';

test('geometryMath: intersections and ortho lock', () => {
  const inter = lineLineIntersection({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 });
  assert.ok(inter);
  assert.ok(Math.abs(inter.x - 5) < 1e-6);
  assert.ok(Math.abs(inter.y - 5) < 1e-6);

  const lc = lineCircleIntersections({ x: -20, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 0 }, 10);
  assert.equal(lc.length, 2);
  assert.ok(Math.abs(lc[0].x + 10) < 1e-6);
  assert.ok(Math.abs(lc[1].x - 10) < 1e-6);

  const cc = circleCircleIntersections({ x: 0, y: 0 }, 10, { x: 12, y: 0 }, 10);
  assert.equal(cc.length, 2);
  assert.ok(Math.abs(cc[0].x - 6) < 1e-6);
  assert.ok(Math.abs(Math.abs(cc[0].y) - 8) < 1e-6);

  const locked = applyOrthoLock({ x: 10, y: 20 }, { x: 42, y: 27 });
  assert.deepEqual(locked, { x: 42, y: 20 });
});

test('geometryMath: fillet, chamfer, offset, and mirror', () => {
  const l1: LineEntity = { id: 'l1', type: 'line', layerId: '0_VISIBLE', x1: 0, y1: 0, x2: 50, y2: 0 };
  const l2: LineEntity = { id: 'l2', type: 'line', layerId: '0_VISIBLE', x1: 50, y1: 0, x2: 50, y2: 50 };

  const fillet = createFilletBetweenLines(l1, l2, 10);
  assert.ok(fillet);
  assert.ok(Math.abs(fillet.arc.cx - 40) < 1e-4);
  assert.ok(Math.abs(fillet.arc.cy - 10) < 1e-4);
  assert.equal(fillet.arc.r, 10);
  assert.ok(Math.abs(fillet.updatedA.x2 - 40) < 1e-4);
  assert.ok(Math.abs(fillet.updatedB.y2 - 10) < 1e-4);

  const chamfer = createChamferBetweenLines(l1, l2, 8, 8);
  assert.ok(chamfer);
  assert.ok(Math.abs(chamfer.chamferLine.x1 - 42) < 1e-4);
  assert.ok(Math.abs(chamfer.chamferLine.y2 - 8) < 1e-4);

  const off = offsetEntity(l1, 5, { x: 25, y: 10 });
  assert.ok(off && off.type === 'line');
  assert.ok(Math.abs(off.y1 - 5) < 1e-4);

  const mir = mirrorEntity(l1, { x: 0, y: 0 }, { x: 0, y: 10 });
  assert.equal(mir.type, 'line');
  assert.ok(Math.abs((mir as LineEntity).x2 + 50) < 1e-4);
});

test('geometryMath: Green theorem section properties (rect & hollow disk)', () => {
  // Solid 20x10 rectangle -> Area = 200, Ix = 20*10^3/12 = 1666.667, Iy = 10*20^3/12 = 6666.667
  const rectEntities: CadEntity[] = [
    { id: 'r1', type: 'rect', layerId: '0_VISIBLE', x: 0, y: 0, width: 20, height: 10 },
  ];
  const props = computeSectionProperties(rectEntities, 10, 7.85);
  assert.ok(Math.abs(props.netAreaMm2 - 200) < 1e-3);
  assert.ok(Math.abs(props.centroidX - 10) < 1e-3);
  assert.ok(Math.abs(props.centroidY - 5) < 1e-3);
  assert.ok(Math.abs(props.ixMm4 - (20 * 1000) / 12) < 1e-2);
  assert.ok(Math.abs(props.iyMm4 - (10 * 8000) / 12) < 1e-2);
  // Volume = 200*10/1000 = 2 cm3, Mass = 2 * 7.85 / 1000 = 0.0157 kg
  assert.ok(Math.abs(props.massKg - 0.0157) < 1e-5);

  // Hollow disk OD 40 (R=20), ID 20 (r=10) -> Net Area = pi*(400-100) = 300*pi
  const diskEntities: CadEntity[] = [
    { id: 'c1', type: 'circle', layerId: '0_VISIBLE', cx: 0, cy: 0, r: 20 },
    { id: 'c2', type: 'circle', layerId: '0_VISIBLE', cx: 0, cy: 0, r: 10, isHole: true },
  ];
  const diskProps = computeSectionProperties(diskEntities, 10, 2.7);
  assert.ok(Math.abs(diskProps.netAreaMm2 - Math.PI * 300) < 1e-2);
  const expectedIx = (Math.PI / 4) * (20 ** 4 - 10 ** 4);
  assert.ok(Math.abs(diskProps.ixMm4 - expectedIx) < 1e-1);
});

test('geometryMath: O-SNAP finds endpoint & center', () => {
  const entities: CadEntity[] = [
    { id: 'l1', type: 'line', layerId: '0_VISIBLE', x1: 10, y1: 10, x2: 50, y2: 10 },
    { id: 'c1', type: 'circle', layerId: '0_VISIBLE', cx: 80, cy: 40, r: 15 },
  ];
  const snap: SnapSettings = {
    enabled: true,
    endpoint: true,
    midpoint: true,
    center: true,
    quadrant: true,
    intersection: true,
    grid: true,
    gridSpacing: 5,
  };
  const visible = new Set(DEFAULT_LAYERS.map((l) => l.id));

  const resEnd = findNearestSnap({ x: 10.8, y: 9.5 }, entities, visible, snap, 3);
  assert.ok(resEnd);
  assert.equal(resEnd.type, 'endpoint');
  assert.deepEqual(resEnd.point, { x: 10, y: 10 });

  const resCen = findNearestSnap({ x: 79.4, y: 40.3 }, entities, visible, snap, 3);
  assert.ok(resCen);
  assert.equal(resCen.type, 'center');
  assert.deepEqual(resCen.point, { x: 80, y: 40 });
});

test('parametricGenerators: involute spur gear and bolt circle flange', () => {
  const gearParams = {
    module: 3,
    teeth: 20,
    pressureAngleDeg: 20,
    boreDiameter: 20,
    keywayWidth: 6,
    keywayDepth: 2.8,
    hubDiameter: 34,
    faceWidth: 18,
    centerX: 0,
    centerY: 0,
  };
  const specs = calculateSpurGearSpecs(gearParams);
  assert.equal(specs.pitchDiameter, 60);
  assert.equal(specs.outsideDiameter, 66);
  assert.equal(specs.rootDiameter, 52.5);
  assert.ok(Math.abs(specs.baseDiameter - 60 * Math.cos((20 * Math.PI) / 180)) < 1e-4);

  const gearEntities = generateInvoluteSpurGear(gearParams);
  const poly = gearEntities.find((e) => e.type === 'polyline' && e.closed);
  assert.ok(poly && poly.type === 'polyline');
  assert.ok(poly.points.length > 200);

  const flangeEntities = generateBoltCircleFlange({
    outerDiameter: 120,
    boreDiameter: 40,
    boltCircleDiameter: 92,
    boltCount: 8,
    boltHoleDiameter: 10,
    thickness: 20,
    bossDiameter: 60,
    startAngleDeg: 0,
    centerX: 0,
    centerY: 0,
  });
  const boltHoles = flangeEntities.filter(
    (e) => e.type === 'circle' && e.isHole && Math.abs(e.r - 5) < 0.01
  );
  assert.equal(boltHoles.length, 8);
});

test('toleranceMath: ISO 286 H7/g6, H7/h6, H7/k6, H7/p6 exact limits for Ø25mm', () => {
  // Band >18 to 30 mm: IT7 = 21 µm, IT6 = 13 µm, g_es = -7, k_ei = +2, p_ei = +22
  const g6 = calculateIso286Fit(25, 'H7/g6');
  assert.equal(g6.holeUpperUm, 21);
  assert.equal(g6.shaftUpperUm, -7);
  assert.equal(g6.shaftLowerUm, -20);
  assert.equal(g6.fitCategory, 'Clearance Fit');
  assert.equal(g6.minClearanceUm, 7);
  assert.equal(g6.maxClearanceUm, 41);

  const h6 = calculateIso286Fit(25, 'H7/h6');
  assert.equal(h6.fitCategory, 'Clearance Fit');
  assert.equal(h6.minClearanceUm, 0);
  assert.equal(h6.maxClearanceUm, 34);

  const k6 = calculateIso286Fit(25, 'H7/k6');
  assert.equal(k6.fitCategory, 'Transition Fit');
  assert.equal(k6.shaftLowerUm, 2);
  assert.equal(k6.shaftUpperUm, 15);

  const p6 = calculateIso286Fit(25, 'H7/p6');
  assert.equal(p6.fitCategory, 'Interference Fit');
  assert.equal(p6.shaftLowerUm, 22);
  assert.equal(p6.minInterferenceUm, 1);
  assert.equal(p6.maxInterferenceUm, 35);
});

test('projectionEngine & exporters: 3-view projections, DXF, SVG, and BOM CSV', () => {
  const sample = SAMPLE_PARTS[1]; // Flanged Bearing Housing
  const proj = generateThreeViewProjections(sample.entities, sample.thicknessMm);
  assert.ok(proj.front.circles.length >= 6);
  assert.ok(proj.top.segments.some((s) => s.style === 'dashed'));
  assert.ok(proj.right.segments.some((s) => s.style === 'dashed'));
  assert.ok(proj.isometric.polylines.length > 0);

  const dxf = exportToDxf(sample.entities, DEFAULT_LAYERS);
  assert.ok(dxf.includes('HEADER'));
  assert.ok(dxf.includes('TABLES'));
  assert.ok(dxf.includes('LAYER'));
  assert.ok(dxf.includes('0_VISIBLE'));
  assert.ok(dxf.includes('ENTITIES'));
  assert.ok(dxf.trim().endsWith('EOF'));

  const tb: TitleBlockData = {
    partName: sample.name,
    drawingNumber: sample.partNumber,
    revision: 'A',
    drawnBy: 'Engineer',
    checkedBy: 'QA',
    date: '2026-12-05',
    scale: '1:1',
    materialName: 'Al-6061-T6',
    finish: 'Ra 1.6',
    generalTolerance: 'ISO 2768-mK',
    units: 'mm',
    projectionStandard: 'ANSI_THIRD_ANGLE',
    sheetSize: 'A3',
  };

  const svg = exportSketchToSvg(sample.entities, DEFAULT_LAYERS, tb);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('</svg>'));

  const csv = exportBomToCsv(sample.bom, tb);
  assert.ok(csv.includes('Item No,Part Number,Description'));
  assert.ok(csv.includes('DF-2040-01'));
});
