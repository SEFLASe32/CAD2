import type {
  ArcEntity,
  CadEntity,
  CadLayer,
  CircleEntity,
  EngineeringMaterial,
  LayerId,
  LineEntity,
  MaterialId,
  Point2D,
  PolylineEntity,
  RectEntity,
  SectionProperties,
  SnapResult,
  SnapSettings,
} from '../types/cad';

export const DEFAULT_LAYERS: CadLayer[] = [
  {
    id: '0_VISIBLE',
    name: '0_VISIBLE',
    color: '#F1F5F9',
    lineWidth: 2.0,
    lineType: 'continuous',
    visible: true,
    locked: false,
    dxfColorIndex: 7,
  },
  {
    id: '1_HIDDEN',
    name: '1_HIDDEN',
    color: '#94A3B8',
    lineWidth: 1.2,
    lineType: 'dashed',
    visible: true,
    locked: false,
    dxfColorIndex: 8,
  },
  {
    id: '2_CENTER',
    name: '2_CENTER',
    color: '#F59E0B',
    lineWidth: 1.0,
    lineType: 'center',
    visible: true,
    locked: false,
    dxfColorIndex: 2,
  },
  {
    id: '3_DIMENSION',
    name: '3_DIMENSION',
    color: '#38BDF8',
    lineWidth: 1.1,
    lineType: 'continuous',
    visible: true,
    locked: false,
    dxfColorIndex: 4,
  },
  {
    id: '4_GDT',
    name: '4_GDT',
    color: '#34D399',
    lineWidth: 1.25,
    lineType: 'continuous',
    visible: true,
    locked: false,
    dxfColorIndex: 3,
  },
];

export const ENGINEERING_MATERIALS: Record<MaterialId, EngineeringMaterial> = {
  steel_1045: {
    id: 'steel_1045',
    name: 'AISI 1045 Medium Carbon Steel',
    code: 'STEEL-1045',
    densityGcm3: 7.85,
    yieldStrengthMPa: 530,
    youngsModulusGPa: 205,
    poissonsRatio: 0.29,
    thermalExpansion: 11.5,
    machinability: '65% (Good)',
  },
  al_6061: {
    id: 'al_6061',
    name: 'Aluminum 6061-T6 Alloy',
    code: 'AL-6061-T6',
    densityGcm3: 2.70,
    yieldStrengthMPa: 276,
    youngsModulusGPa: 68.9,
    poissonsRatio: 0.33,
    thermalExpansion: 23.6,
    machinability: '90% (Excellent)',
  },
  brass_c360: {
    id: 'brass_c360',
    name: 'Free-Machining Brass C36000',
    code: 'BRASS-C360',
    densityGcm3: 8.49,
    yieldStrengthMPa: 310,
    youngsModulusGPa: 97,
    poissonsRatio: 0.31,
    thermalExpansion: 20.5,
    machinability: '100% (Benchmark)',
  },
  ss_304: {
    id: 'ss_304',
    name: 'AISI 304 Austenitic Stainless',
    code: 'SS-304',
    densityGcm3: 8.00,
    yieldStrengthMPa: 215,
    youngsModulusGPa: 193,
    poissonsRatio: 0.29,
    thermalExpansion: 17.3,
    machinability: '45% (Work-hardening)',
  },
};

export function createEntityId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function dist2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function normalizeAngle(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Apply F8 Ortho lock relative to an anchor point.
 */
export function applyOrthoLock(anchor: Point2D, cursor: Point2D): Point2D {
  const dx = Math.abs(cursor.x - anchor.x);
  const dy = Math.abs(cursor.y - anchor.y);
  if (dx >= dy) {
    return { x: cursor.x, y: anchor.y };
  }
  return { x: anchor.x, y: cursor.y };
}

/**
 * Exact intersection between two infinite or finite 2D lines.
 */
export function lineLineIntersection(
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  p4: Point2D,
  segmentOnly = true
): Point2D | null {
  const x1 = p1.x;
  const y1 = p1.y;
  const x2 = p2.x;
  const y2 = p2.y;
  const x3 = p3.x;
  const y3 = p3.y;
  const x4 = p4.x;
  const y4 = p4.y;

  const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(denom) < 1e-9) return null;

  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
  const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;

  if (segmentOnly && (t < -1e-6 || t > 1 + 1e-6 || u < -1e-6 || u > 1 + 1e-6)) {
    return null;
  }

  return {
    x: x1 + t * (x2 - x1),
    y: y1 + t * (y2 - y1),
  };
}

/**
 * Exact intersection(s) between a line segment and a circle.
 */
export function lineCircleIntersections(
  p1: Point2D,
  p2: Point2D,
  center: Point2D,
  radius: number,
  segmentOnly = true
): Point2D[] {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const fx = p1.x - center.x;
  const fy = p1.y - center.y;

  const a = dx * dx + dy * dy;
  if (a < 1e-9) return [];
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  const disc = b * b - 4 * a * c;

  if (disc < -1e-6) return [];
  const sqrtDisc = Math.sqrt(Math.max(0, disc));
  const t1 = (-b - sqrtDisc) / (2 * a);
  const t2 = (-b + sqrtDisc) / (2 * a);

  const results: Point2D[] = [];
  const candidates = Math.abs(t1 - t2) < 1e-6 ? [t1] : [t1, t2];
  for (const t of candidates) {
    if (!segmentOnly || (t >= -1e-6 && t <= 1 + 1e-6)) {
      results.push({ x: p1.x + t * dx, y: p1.y + t * dy });
    }
  }
  return results;
}

/**
 * Exact intersection(s) between two circles.
 */
export function circleCircleIntersections(
  c1: Point2D,
  r1: number,
  c2: Point2D,
  r2: number
): Point2D[] {
  const d = dist2D(c1, c2);
  if (d < 1e-9 || d > r1 + r2 + 1e-6 || d < Math.abs(r1 - r2) - 1e-6) {
    return [];
  }
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const hSq = Math.max(0, r1 * r1 - a * a);
  const h = Math.sqrt(hSq);
  const px = c1.x + (a * (c2.x - c1.x)) / d;
  const py = c1.y + (a * (c2.y - c1.y)) / d;

  if (h < 1e-6) {
    return [{ x: px, y: py }];
  }
  const rx = (-(c2.y - c1.y) * h) / d;
  const ry = ((c2.x - c1.x) * h) / d;
  return [
    { x: px + rx, y: py + ry },
    { x: px - rx, y: py - ry },
  ];
}

/**
 * Extract line segments representing an entity for intersection and hit-test routines.
 */
export function entityToSegments(entity: CadEntity): Array<[Point2D, Point2D]> {
  switch (entity.type) {
    case 'line':
      return [[{ x: entity.x1, y: entity.y1 }, { x: entity.x2, y: entity.y2 }]];
    case 'rect': {
      const p1 = { x: entity.x, y: entity.y };
      const p2 = { x: entity.x + entity.width, y: entity.y };
      const p3 = { x: entity.x + entity.width, y: entity.y + entity.height };
      const p4 = { x: entity.x, y: entity.y + entity.height };
      return [
        [p1, p2],
        [p2, p3],
        [p3, p4],
        [p4, p1],
      ];
    }
    case 'polyline': {
      const segs: Array<[Point2D, Point2D]> = [];
      for (let i = 0; i < entity.points.length - 1; i++) {
        segs.push([entity.points[i], entity.points[i + 1]]);
      }
      if (entity.closed && entity.points.length > 2) {
        segs.push([entity.points[entity.points.length - 1], entity.points[0]]);
      }
      return segs;
    }
    default:
      return [];
  }
}

/**
 * Multi-mode Object Snapping (O-SNAP) engine.
 */
export function findNearestSnap(
  cursorWorld: Point2D,
  entities: CadEntity[],
  visibleLayers: Set<LayerId>,
  snap: SnapSettings,
  worldTolerance: number
): SnapResult | null {
  if (!snap.enabled) return null;

  let best: SnapResult | null = null;
  let bestDist = worldTolerance;

  const tryCandidate = (point: Point2D, type: SnapResult['type'], entityId?: string, priorityBias = 0) => {
    const d = dist2D(cursorWorld, point);
    if (d <= worldTolerance && d - priorityBias < bestDist) {
      bestDist = d - priorityBias;
      best = { point, type, entityId };
    }
  };

  const activeEntities = entities.filter((e) => visibleLayers.has(e.layerId));

  // Collect segments and circles for intersection snaps
  const allSegments: Array<{ p1: Point2D; p2: Point2D; id: string }> = [];
  const allCircles: Array<{ cx: number; cy: number; r: number; id: string }> = [];

  for (const e of activeEntities) {
    if (e.type === 'line') {
      const p1 = { x: e.x1, y: e.y1 };
      const p2 = { x: e.x2, y: e.y2 };
      allSegments.push({ p1, p2, id: e.id });
      if (snap.endpoint) {
        tryCandidate(p1, 'endpoint', e.id, 0.25);
        tryCandidate(p2, 'endpoint', e.id, 0.25);
      }
      if (snap.midpoint) {
        tryCandidate({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }, 'midpoint', e.id, 0.15);
      }
    } else if (e.type === 'rect') {
      const corners = [
        { x: e.x, y: e.y },
        { x: e.x + e.width, y: e.y },
        { x: e.x + e.width, y: e.y + e.height },
        { x: e.x, y: e.y + e.height },
      ];
      for (let i = 0; i < 4; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % 4];
        allSegments.push({ p1: a, p2: b, id: e.id });
        if (snap.endpoint) tryCandidate(a, 'endpoint', e.id, 0.25);
        if (snap.midpoint) {
          tryCandidate({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 'midpoint', e.id, 0.15);
        }
      }
      if (snap.center) {
        tryCandidate({ x: e.x + e.width / 2, y: e.y + e.height / 2 }, 'center', e.id, 0.1);
      }
    } else if (e.type === 'circle') {
      allCircles.push({ cx: e.cx, cy: e.cy, r: e.r, id: e.id });
      if (snap.center) {
        tryCandidate({ x: e.cx, y: e.cy }, 'center', e.id, 0.2);
      }
      if (snap.quadrant) {
        tryCandidate({ x: e.cx + e.r, y: e.cy }, 'quadrant', e.id, 0.15);
        tryCandidate({ x: e.cx - e.r, y: e.cy }, 'quadrant', e.id, 0.15);
        tryCandidate({ x: e.cx, y: e.cy + e.r }, 'quadrant', e.id, 0.15);
        tryCandidate({ x: e.cx, y: e.cy - e.r }, 'quadrant', e.id, 0.15);
      }
    } else if (e.type === 'arc') {
      allCircles.push({ cx: e.cx, cy: e.cy, r: e.r, id: e.id });
      if (snap.center) {
        tryCandidate({ x: e.cx, y: e.cy }, 'center', e.id, 0.2);
      }
      if (snap.endpoint) {
        tryCandidate(
          { x: e.cx + e.r * Math.cos(e.startAngle), y: e.cy + e.r * Math.sin(e.startAngle) },
          'endpoint',
          e.id,
          0.25
        );
        tryCandidate(
          { x: e.cx + e.r * Math.cos(e.endAngle), y: e.cy + e.r * Math.sin(e.endAngle) },
          'endpoint',
          e.id,
          0.25
        );
      }
    } else if (e.type === 'polyline') {
      // Only snap polyline vertices that are near the cursor to keep 60fps fast on gears
      for (let i = 0; i < e.points.length; i++) {
        const pt = e.points[i];
        if (Math.abs(pt.x - cursorWorld.x) <= worldTolerance && Math.abs(pt.y - cursorWorld.y) <= worldTolerance) {
          if (snap.endpoint) tryCandidate(pt, 'endpoint', e.id, 0.2);
        }
      }
    }
  }

  // Intersection snaps (bound complexity for smooth 60fps interaction)
  if (snap.intersection && allSegments.length <= 80) {
    for (let i = 0; i < allSegments.length; i++) {
      for (let j = i + 1; j < allSegments.length; j++) {
        if (allSegments[i].id === allSegments[j].id) continue;
        const inter = lineLineIntersection(
          allSegments[i].p1,
          allSegments[i].p2,
          allSegments[j].p1,
          allSegments[j].p2,
          true
        );
        if (inter) tryCandidate(inter, 'intersection', allSegments[i].id, 0.22);
      }
      for (const circ of allCircles) {
        const pts = lineCircleIntersections(
          allSegments[i].p1,
          allSegments[i].p2,
          { x: circ.cx, y: circ.cy },
          circ.r,
          true
        );
        for (const pt of pts) {
          tryCandidate(pt, 'intersection', circ.id, 0.22);
        }
      }
    }
  }

  if (best) return best;

  // Fallback to Grid snap if enabled
  if (snap.grid && snap.gridSpacing > 0) {
    const gx = Math.round(cursorWorld.x / snap.gridSpacing) * snap.gridSpacing;
    const gy = Math.round(cursorWorld.y / snap.gridSpacing) * snap.gridSpacing;
    return {
      point: { x: gx, y: gy },
      type: 'grid',
    };
  }

  return null;
}

/**
 * Distance from a point to a line segment.
 */
export function pointToSegmentDistance(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-10) return dist2D(p, a);
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  return dist2D(p, { x: a.x + t * dx, y: a.y + t * dy });
}

/**
 * Hit test an entity at a world-space point with given tolerance.
 */
export function hitTestEntity(entity: CadEntity, pt: Point2D, tolerance: number): boolean {
  switch (entity.type) {
    case 'line':
      return pointToSegmentDistance(pt, { x: entity.x1, y: entity.y1 }, { x: entity.x2, y: entity.y2 }) <= tolerance;
    case 'circle':
      return Math.abs(dist2D(pt, { x: entity.cx, y: entity.cy }) - entity.r) <= tolerance;
    case 'arc': {
      const d = Math.abs(dist2D(pt, { x: entity.cx, y: entity.cy }) - entity.r);
      if (d > tolerance) return false;
      const angle = normalizeAngle(Math.atan2(pt.y - entity.cy, pt.x - entity.cx));
      const s = normalizeAngle(entity.startAngle);
      const e = normalizeAngle(entity.endAngle);
      if (s <= e) return angle >= s - 0.15 && angle <= e + 0.15;
      return angle >= s - 0.15 || angle <= e + 0.15;
    }
    case 'rect': {
      const segs = entityToSegments(entity);
      return segs.some(([a, b]) => pointToSegmentDistance(pt, a, b) <= tolerance);
    }
    case 'polyline': {
      const segs = entityToSegments(entity);
      return segs.some(([a, b]) => pointToSegmentDistance(pt, a, b) <= tolerance);
    }
    case 'dimension': {
      const dLine = pointToSegmentDistance(pt, entity.p1, entity.p2);
      const mid = { x: (entity.p1.x + entity.p2.x) / 2, y: (entity.p1.y + entity.p2.y) / 2 };
      return dLine <= tolerance * 1.5 || dist2D(pt, mid) <= tolerance * 2.5;
    }
    case 'gdt':
      return (
        dist2D(pt, entity.anchor) <= tolerance * 3 ||
        pointToSegmentDistance(pt, entity.anchor, entity.target) <= tolerance
      );
    case 'balloon':
      return (
        dist2D(pt, entity.anchor) <= tolerance * 2.5 ||
        pointToSegmentDistance(pt, entity.anchor, entity.target) <= tolerance
      );
  }
}

/**
 * Create a tangent Fillet arc of radius R between two lines and return updated lines + arc.
 */
export function createFilletBetweenLines(
  lineA: LineEntity,
  lineB: LineEntity,
  radius: number
): { updatedA: LineEntity; updatedB: LineEntity; arc: ArcEntity } | null {
  if (radius <= 0) return null;
  const a1 = { x: lineA.x1, y: lineA.y1 };
  const a2 = { x: lineA.x2, y: lineA.y2 };
  const b1 = { x: lineB.x1, y: lineB.y1 };
  const b2 = { x: lineB.x2, y: lineB.y2 };

  const inter = lineLineIntersection(a1, a2, b1, b2, false);
  if (!inter) return null;

  // Choose the far endpoints from intersection so the fillet sits in the interior corner
  const farA = dist2D(inter, a1) >= dist2D(inter, a2) ? a1 : a2;
  const farB = dist2D(inter, b1) >= dist2D(inter, b2) ? b1 : b2;

  const lenA = dist2D(inter, farA);
  const lenB = dist2D(inter, farB);
  if (lenA < 1e-6 || lenB < 1e-6) return null;

  const uA = { x: (farA.x - inter.x) / lenA, y: (farA.y - inter.y) / lenA };
  const uB = { x: (farB.x - inter.x) / lenB, y: (farB.y - inter.y) / lenB };

  const dot = clamp(uA.x * uB.x + uA.y * uB.y, -0.99999, 0.99999);
  const angle = Math.acos(dot);
  if (angle < 0.02 || angle > Math.PI - 0.02) return null;

  const tangentDist = radius / Math.tan(angle / 2);
  if (tangentDist > lenA * 0.99 || tangentDist > lenB * 0.99) return null;

  const tA = { x: inter.x + uA.x * tangentDist, y: inter.y + uA.y * tangentDist };
  const tB = { x: inter.x + uB.x * tangentDist, y: inter.y + uB.y * tangentDist };

  const bisX = uA.x + uB.x;
  const bisY = uA.y + uB.y;
  const bisLen = Math.hypot(bisX, bisY);
  if (bisLen < 1e-9) return null;

  const centerDist = radius / Math.sin(angle / 2);
  const center = {
    x: inter.x + (bisX / bisLen) * centerDist,
    y: inter.y + (bisY / bisLen) * centerDist,
  };

  let startAngle = Math.atan2(tA.y - center.y, tA.x - center.x);
  let endAngle = Math.atan2(tB.y - center.y, tB.x - center.x);

  // Ensure arc sweeps the short minor arc (<= PI)
  let diff = normalizeAngle(endAngle - startAngle);
  if (diff > Math.PI) {
    const tmp = startAngle;
    startAngle = endAngle;
    endAngle = tmp;
  }

  const updatedA: LineEntity = {
    ...lineA,
    x1: farA.x,
    y1: farA.y,
    x2: tA.x,
    y2: tA.y,
  };

  const updatedB: LineEntity = {
    ...lineB,
    x1: farB.x,
    y1: farB.y,
    x2: tB.x,
    y2: tB.y,
  };

  const arc: ArcEntity = {
    id: createEntityId('fillet'),
    type: 'arc',
    layerId: lineA.layerId,
    cx: center.x,
    cy: center.y,
    r: radius,
    startAngle,
    endAngle,
    name: `Fillet R${radius.toFixed(1)}`,
  };

  return { updatedA, updatedB, arc };
}

/**
 * Create a Chamfer bevel between two lines at distances d1, d2 from intersection.
 */
export function createChamferBetweenLines(
  lineA: LineEntity,
  lineB: LineEntity,
  dist1: number,
  dist2 = dist1
): { updatedA: LineEntity; updatedB: LineEntity; chamferLine: LineEntity } | null {
  if (dist1 <= 0 || dist2 <= 0) return null;
  const a1 = { x: lineA.x1, y: lineA.y1 };
  const a2 = { x: lineA.x2, y: lineA.y2 };
  const b1 = { x: lineB.x1, y: lineB.y1 };
  const b2 = { x: lineB.x2, y: lineB.y2 };

  const inter = lineLineIntersection(a1, a2, b1, b2, false);
  if (!inter) return null;

  const farA = dist2D(inter, a1) >= dist2D(inter, a2) ? a1 : a2;
  const farB = dist2D(inter, b1) >= dist2D(inter, b2) ? b1 : b2;

  const lenA = dist2D(inter, farA);
  const lenB = dist2D(inter, farB);
  if (dist1 >= lenA || dist2 >= lenB) return null;

  const cA = {
    x: inter.x + ((farA.x - inter.x) / lenA) * dist1,
    y: inter.y + ((farA.y - inter.y) / lenA) * dist1,
  };
  const cB = {
    x: inter.x + ((farB.x - inter.x) / lenB) * dist2,
    y: inter.y + ((farB.y - inter.y) / lenB) * dist2,
  };

  return {
    updatedA: { ...lineA, x1: farA.x, y1: farA.y, x2: cA.x, y2: cA.y },
    updatedB: { ...lineB, x1: farB.x, y1: farB.y, x2: cB.x, y2: cB.y },
    chamferLine: {
      id: createEntityId('chamfer'),
      type: 'line',
      layerId: lineA.layerId,
      x1: cA.x,
      y1: cA.y,
      x2: cB.x,
      y2: cB.y,
      name: `Chamfer ${dist1.toFixed(1)}×${dist2.toFixed(1)}`,
    },
  };
}

/**
 * Parallel Offset for CAD entities toward a side reference point.
 */
export function offsetEntity(
  entity: CadEntity,
  distance: number,
  sidePoint?: Point2D
): CadEntity | null {
  if (distance <= 0) return null;

  switch (entity.type) {
    case 'line': {
      const dx = entity.x2 - entity.x1;
      const dy = entity.y2 - entity.y1;
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) return null;
      let nx = -dy / len;
      let ny = dx / len;
      if (sidePoint) {
        const cross = (sidePoint.x - entity.x1) * nx + (sidePoint.y - entity.y1) * ny;
        if (cross < 0) {
          nx = -nx;
          ny = -ny;
        }
      }
      return {
        ...entity,
        id: createEntityId('offset'),
        x1: entity.x1 + nx * distance,
        y1: entity.y1 + ny * distance,
        x2: entity.x2 + nx * distance,
        y2: entity.y2 + ny * distance,
        selected: false,
      };
    }
    case 'circle': {
      let sign = 1;
      if (sidePoint) {
        const d = dist2D(sidePoint, { x: entity.cx, y: entity.cy });
        if (d < entity.r) sign = -1;
      }
      const newR = entity.r + sign * distance;
      if (newR <= 0.5) return null;
      return {
        ...entity,
        id: createEntityId('offset'),
        r: newR,
        selected: false,
      };
    }
    case 'arc': {
      let sign = 1;
      if (sidePoint) {
        const d = dist2D(sidePoint, { x: entity.cx, y: entity.cy });
        if (d < entity.r) sign = -1;
      }
      const newR = entity.r + sign * distance;
      if (newR <= 0.5) return null;
      return {
        ...entity,
        id: createEntityId('offset'),
        r: newR,
        selected: false,
      };
    }
    case 'rect': {
      let sign = 1;
      if (sidePoint) {
        const inside =
          sidePoint.x > entity.x &&
          sidePoint.x < entity.x + entity.width &&
          sidePoint.y > entity.y &&
          sidePoint.y < entity.y + entity.height;
        if (inside) sign = -1;
      }
      const nw = entity.width + 2 * sign * distance;
      const nh = entity.height + 2 * sign * distance;
      if (nw <= 1 || nh <= 1) return null;
      return {
        ...entity,
        id: createEntityId('offset'),
        x: entity.x - sign * distance,
        y: entity.y - sign * distance,
        width: nw,
        height: nh,
        selected: false,
      };
    }
    case 'polyline': {
      if (entity.points.length < 2) return null;
      // Compute polygon centroid to determine inward/outward offset direction
      let cx = 0;
      let cy = 0;
      for (const p of entity.points) {
        cx += p.x;
        cy += p.y;
      }
      cx /= entity.points.length;
      cy /= entity.points.length;

      const sign = sidePoint
        ? dist2D(sidePoint, { x: cx, y: cy }) < dist2D(entity.points[0], { x: cx, y: cy })
          ? -1
          : 1
        : 1;

      const offsetPts = entity.points.map((p) => {
        const vx = p.x - cx;
        const vy = p.y - cy;
        const vLen = Math.hypot(vx, vy) || 1;
        return {
          x: p.x + (vx / vLen) * sign * distance,
          y: p.y + (vy / vLen) * sign * distance,
        };
      });

      return {
        ...entity,
        id: createEntityId('offset'),
        points: offsetPts,
        selected: false,
      };
    }
    default:
      return null;
  }
}

/**
 * Mirror a point across line defined by axisP1 -> axisP2.
 */
export function mirrorPoint(p: Point2D, a: Point2D, b: Point2D): Point2D {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-10) return { ...p };
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return {
    x: 2 * projX - p.x,
    y: 2 * projY - p.y,
  };
}

/**
 * Mirror any CAD entity across an arbitrary 2D line axis.
 */
export function mirrorEntity(entity: CadEntity, axisP1: Point2D, axisP2: Point2D): CadEntity {
  const id = createEntityId('mirror');
  switch (entity.type) {
    case 'line': {
      const m1 = mirrorPoint({ x: entity.x1, y: entity.y1 }, axisP1, axisP2);
      const m2 = mirrorPoint({ x: entity.x2, y: entity.y2 }, axisP1, axisP2);
      return { ...entity, id, x1: m1.x, y1: m1.y, x2: m2.x, y2: m2.y, selected: false };
    }
    case 'circle': {
      const mc = mirrorPoint({ x: entity.cx, y: entity.cy }, axisP1, axisP2);
      return { ...entity, id, cx: mc.x, cy: mc.y, selected: false };
    }
    case 'arc': {
      const mc = mirrorPoint({ x: entity.cx, y: entity.cy }, axisP1, axisP2);
      const sp = mirrorPoint(
        { x: entity.cx + entity.r * Math.cos(entity.startAngle), y: entity.cy + entity.r * Math.sin(entity.startAngle) },
        axisP1,
        axisP2
      );
      const ep = mirrorPoint(
        { x: entity.cx + entity.r * Math.cos(entity.endAngle), y: entity.cy + entity.r * Math.sin(entity.endAngle) },
        axisP1,
        axisP2
      );
      return {
        ...entity,
        id,
        cx: mc.x,
        cy: mc.y,
        startAngle: Math.atan2(ep.y - mc.y, ep.x - mc.x),
        endAngle: Math.atan2(sp.y - mc.y, sp.x - mc.x),
        selected: false,
      };
    }
    case 'rect': {
      const corners = [
        mirrorPoint({ x: entity.x, y: entity.y }, axisP1, axisP2),
        mirrorPoint({ x: entity.x + entity.width, y: entity.y }, axisP1, axisP2),
        mirrorPoint({ x: entity.x + entity.width, y: entity.y + entity.height }, axisP1, axisP2),
        mirrorPoint({ x: entity.x, y: entity.y + entity.height }, axisP1, axisP2),
      ];
      // If axis-aligned mirror, preserve RectEntity; otherwise create closed PolylineEntity
      const xs = corners.map((c) => c.x);
      const ys = corners.map((c) => c.y);
      const isAxisAligned =
        Math.abs(axisP1.x - axisP2.x) < 1e-4 || Math.abs(axisP1.y - axisP2.y) < 1e-4;
      if (isAxisAligned) {
        return {
          ...entity,
          id,
          x: Math.min(...xs),
          y: Math.min(...ys),
          width: Math.max(...xs) - Math.min(...xs),
          height: Math.max(...ys) - Math.min(...ys),
          selected: false,
        };
      }
      const poly: PolylineEntity = {
        id,
        type: 'polyline',
        layerId: entity.layerId,
        points: corners,
        closed: true,
        name: entity.name,
      };
      return poly;
    }
    case 'polyline':
      return {
        ...entity,
        id,
        points: entity.points.map((p) => mirrorPoint(p, axisP1, axisP2)),
        selected: false,
      };
    case 'dimension':
      return {
        ...entity,
        id,
        p1: mirrorPoint(entity.p1, axisP1, axisP2),
        p2: mirrorPoint(entity.p2, axisP1, axisP2),
        p3: entity.p3 ? mirrorPoint(entity.p3, axisP1, axisP2) : undefined,
        selected: false,
      };
    case 'gdt':
      return {
        ...entity,
        id,
        anchor: mirrorPoint(entity.anchor, axisP1, axisP2),
        target: mirrorPoint(entity.target, axisP1, axisP2),
        selected: false,
      };
    case 'balloon':
      return {
        ...entity,
        id,
        anchor: mirrorPoint(entity.anchor, axisP1, axisP2),
        target: mirrorPoint(entity.target, axisP1, axisP2),
        selected: false,
      };
  }
}

/**
 * Exact Green's Theorem polygon properties (Area, Centroid, Ix, Iy about origin, Perimeter).
 */
interface PolygonMomentResult {
  area: number;
  cx: number;
  cy: number;
  ixCentroid: number;
  iyCentroid: number;
  perimeter: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function computePolygonMoments(points: Point2D[]): PolygonMomentResult {
  const n = points.length;
  if (n < 3) {
    return {
      area: 0,
      cx: 0,
      cy: 0,
      ixCentroid: 0,
      iyCentroid: 0,
      perimeter: 0,
      minX: 0,
      minY: 0,
      maxX: 0,
      maxY: 0,
    };
  }

  let signedArea2 = 0;
  let cxSum = 0;
  let cySum = 0;
  let ix0Sum = 0;
  let iy0Sum = 0;
  let perimeter = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < n; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const cross = p1.x * p2.y - p2.x * p1.y;
    signedArea2 += cross;
    cxSum += (p1.x + p2.x) * cross;
    cySum += (p1.y + p2.y) * cross;
    ix0Sum += (p1.y * p1.y + p1.y * p2.y + p2.y * p2.y) * cross;
    iy0Sum += (p1.x * p1.x + p1.x * p2.x + p2.x * p2.x) * cross;
    perimeter += dist2D(p1, p2);

    if (p1.x < minX) minX = p1.x;
    if (p1.y < minY) minY = p1.y;
    if (p1.x > maxX) maxX = p1.x;
    if (p1.y > maxY) maxY = p1.y;
  }

  const signedArea = signedArea2 / 2;
  const area = Math.abs(signedArea);
  if (area < 1e-8) {
    return { area: 0, cx: 0, cy: 0, ixCentroid: 0, iyCentroid: 0, perimeter, minX, minY, maxX, maxY };
  }

  const cx = cxSum / (6 * signedArea);
  const cy = cySum / (6 * signedArea);
  const ixOrigin = Math.abs(ix0Sum / 12);
  const iyOrigin = Math.abs(iy0Sum / 12);
  // Parallel Axis Theorem back to centroid
  const ixCentroid = Math.max(0, ixOrigin - area * cy * cy);
  const iyCentroid = Math.max(0, iyOrigin - area * cx * cx);

  return { area, cx, cy, ixCentroid, iyCentroid, perimeter, minX, minY, maxX, maxY };
}

/**
 * Ray-casting point-in-polygon check to determine whether a hole sits inside a solid contour.
 */
function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Compute comprehensive engineering cross-section properties (Area, Centroid, Ix, Iy, J, Sx, Sy, Mass)
 * for all visible primary geometry on layer 0_VISIBLE.
 */
export function computeSectionProperties(
  entities: CadEntity[],
  thicknessMm: number,
  densityGcm3: number
): SectionProperties {
  interface ShapeContribution {
    id: string;
    area: number;
    cx: number;
    cy: number;
    ixLocal: number;
    iyLocal: number;
    perimeter: number;
    samplePoint: Point2D;
    polygon?: Point2D[];
    circle?: { cx: number; cy: number; r: number };
    explicitHole: boolean;
    bbox: { minX: number; minY: number; maxX: number; maxY: number };
  }

  const shapes: ShapeContribution[] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const visibleGeo = entities.filter((e) => e.layerId === '0_VISIBLE');

  for (const e of visibleGeo) {
    if (e.type === 'circle') {
      const area = Math.PI * e.r * e.r;
      const iVal = (Math.PI * Math.pow(e.r, 4)) / 4;
      const bbox = { minX: e.cx - e.r, minY: e.cy - e.r, maxX: e.cx + e.r, maxY: e.cy + e.r };
      shapes.push({
        id: e.id,
        area,
        cx: e.cx,
        cy: e.cy,
        ixLocal: iVal,
        iyLocal: iVal,
        perimeter: 2 * Math.PI * e.r,
        samplePoint: { x: e.cx, y: e.cy },
        circle: { cx: e.cx, cy: e.cy, r: e.r },
        explicitHole: Boolean(e.isHole),
        bbox,
      });
    } else if (e.type === 'rect') {
      const area = Math.abs(e.width * e.height);
      const cx = e.x + e.width / 2;
      const cy = e.y + e.height / 2;
      const ixLocal = (Math.abs(e.width) * Math.pow(Math.abs(e.height), 3)) / 12;
      const iyLocal = (Math.abs(e.height) * Math.pow(Math.abs(e.width), 3)) / 12;
      const poly: Point2D[] = [
        { x: e.x, y: e.y },
        { x: e.x + e.width, y: e.y },
        { x: e.x + e.width, y: e.y + e.height },
        { x: e.x, y: e.y + e.height },
      ];
      shapes.push({
        id: e.id,
        area,
        cx,
        cy,
        ixLocal,
        iyLocal,
        perimeter: 2 * (Math.abs(e.width) + Math.abs(e.height)),
        samplePoint: { x: cx, y: cy },
        polygon: poly,
        explicitHole: false,
        bbox: {
          minX: Math.min(e.x, e.x + e.width),
          minY: Math.min(e.y, e.y + e.height),
          maxX: Math.max(e.x, e.x + e.width),
          maxY: Math.max(e.y, e.y + e.height),
        },
      });
    } else if (e.type === 'polyline' && e.closed && e.points.length >= 3) {
      const m = computePolygonMoments(e.points);
      if (m.area > 1e-4) {
        shapes.push({
          id: e.id,
          area: m.area,
          cx: m.cx,
          cy: m.cy,
          ixLocal: m.ixCentroid,
          iyLocal: m.iyCentroid,
          perimeter: m.perimeter,
          samplePoint: { x: m.cx, y: m.cy },
          polygon: e.points,
          explicitHole: Boolean(e.isHole),
          bbox: { minX: m.minX, minY: m.minY, maxX: m.maxX, maxY: m.maxY },
        });
      }
    } else if (e.type === 'line') {
      minX = Math.min(minX, e.x1, e.x2);
      minY = Math.min(minY, e.y1, e.y2);
      maxX = Math.max(maxX, e.x1, e.x2);
      maxY = Math.max(maxY, e.y1, e.y2);
    } else if (e.type === 'arc') {
      minX = Math.min(minX, e.cx - e.r);
      minY = Math.min(minY, e.cy - e.r);
      maxX = Math.max(maxX, e.cx + e.r);
      maxY = Math.max(maxY, e.cy + e.r);
    }
  }

  for (const s of shapes) {
    minX = Math.min(minX, s.bbox.minX);
    minY = Math.min(minY, s.bbox.minY);
    maxX = Math.max(maxX, s.bbox.maxX);
    maxY = Math.max(maxY, s.bbox.maxY);
  }

  // Sort shapes largest to smallest to identify holes enclosed inside larger solid shapes
  const sorted = [...shapes].sort((a, b) => b.area - a.area);
  const signedShapes: Array<ShapeContribution & { sign: 1 | -1 }> = [];

  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    if (s.explicitHole) {
      signedShapes.push({ ...s, sign: -1 });
      continue;
    }

    // Check if strictly inside a larger solid shape
    let nestingDepth = 0;
    for (let j = 0; j < i; j++) {
      const outer = sorted[j];
      if (outer.explicitHole) continue;
      let isInside = false;
      if (outer.circle) {
        const d = dist2D(s.samplePoint, { x: outer.circle.cx, y: outer.circle.cy });
        isInside = d < outer.circle.r - 0.1;
      } else if (outer.polygon) {
        isInside = pointInPolygon(s.samplePoint, outer.polygon);
      }
      if (isInside) nestingDepth++;
    }

    // Odd nesting depth = hole (unless it's a decorative hub step; use explicitHole or odd depth for circles)
    const sign: 1 | -1 = nestingDepth % 2 === 1 && s.circle ? -1 : 1;
    signedShapes.push({ ...s, sign });
  }

  let grossAreaMm2 = 0;
  let holeAreaMm2 = 0;
  let perimeterMm = 0;
  let momentX = 0;
  let momentY = 0;

  for (const s of signedShapes) {
    perimeterMm += s.perimeter;
    if (s.sign > 0) {
      grossAreaMm2 += s.area;
      momentX += s.area * s.cx;
      momentY += s.area * s.cy;
    } else {
      holeAreaMm2 += s.area;
      momentX -= s.area * s.cx;
      momentY -= s.area * s.cy;
    }
  }

  const netAreaMm2 = Math.max(0, grossAreaMm2 - holeAreaMm2);
  const centroidX = netAreaMm2 > 1e-6 ? momentX / netAreaMm2 : 0;
  const centroidY = netAreaMm2 > 1e-6 ? momentY / netAreaMm2 : 0;

  // Parallel Axis Theorem for composite Ix and Iy about composite centroid
  let ixMm4 = 0;
  let iyMm4 = 0;
  for (const s of signedShapes) {
    const dx = s.cx - centroidX;
    const dy = s.cy - centroidY;
    const ixShift = s.ixLocal + s.area * dy * dy;
    const iyShift = s.iyLocal + s.area * dx * dx;
    ixMm4 += s.sign * ixShift;
    iyMm4 += s.sign * iyShift;
  }

  ixMm4 = Math.max(0, ixMm4);
  iyMm4 = Math.max(0, iyMm4);
  const jPolarMm4 = ixMm4 + iyMm4;

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 0;
    maxY = 0;
  }

  const maxDistY = Math.max(Math.abs(maxY - centroidY), Math.abs(centroidY - minY), 1e-6);
  const maxDistX = Math.max(Math.abs(maxX - centroidX), Math.abs(centroidX - minX), 1e-6);

  const sectionModulusSxMm3 = ixMm4 / maxDistY;
  const sectionModulusSyMm3 = iyMm4 / maxDistX;
  const radiusOfGyrationRxMm = netAreaMm2 > 1e-6 ? Math.sqrt(ixMm4 / netAreaMm2) : 0;
  const radiusOfGyrationRyMm = netAreaMm2 > 1e-6 ? Math.sqrt(iyMm4 / netAreaMm2) : 0;

  const volumeCm3 = (netAreaMm2 * thicknessMm) / 1000;
  const massKg = (volumeCm3 * densityGcm3) / 1000;

  return {
    netAreaMm2,
    grossAreaMm2,
    holeAreaMm2,
    perimeterMm,
    centroidX,
    centroidY,
    ixMm4,
    iyMm4,
    jPolarMm4,
    sectionModulusSxMm3,
    sectionModulusSyMm3,
    radiusOfGyrationRxMm,
    radiusOfGyrationRyMm,
    boundingBox: {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
    volumeCm3,
    massKg,
  };
}

/**
 * Compute bounding box of all entities (used for Zoom-to-Fit and Blueprint auto-scaling).
 */
export function computeEntitiesBoundingBox(entities: CadEntity[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const include = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const e of entities) {
    switch (e.type) {
      case 'line':
        include(e.x1, e.y1);
        include(e.x2, e.y2);
        break;
      case 'circle':
        include(e.cx - e.r, e.cy - e.r);
        include(e.cx + e.r, e.cy + e.r);
        break;
      case 'arc':
        include(e.cx - e.r, e.cy - e.r);
        include(e.cx + e.r, e.cy + e.r);
        break;
      case 'rect':
        include(e.x, e.y);
        include(e.x + e.width, e.y + e.height);
        break;
      case 'polyline':
        for (const p of e.points) include(p.x, p.y);
        break;
      case 'dimension':
        include(e.p1.x, e.p1.y);
        include(e.p2.x, e.p2.y);
        break;
      case 'gdt':
        include(e.anchor.x, e.anchor.y);
        include(e.target.x, e.target.y);
        break;
      case 'balloon':
        include(e.anchor.x, e.anchor.y);
        include(e.target.x, e.target.y);
        break;
    }
  }

  if (!Number.isFinite(minX)) {
    return { minX: -50, minY: -50, maxX: 50, maxY: 50, width: 100, height: 100, cx: 0, cy: 0 };
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}
