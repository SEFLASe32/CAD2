import type { CadEntity, LineType, Point2D } from '../types/cad';
import { computeEntitiesBoundingBox } from './geometryMath';

export interface ProjectedSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  style: LineType;
  weight: 'heavy' | 'thin';
}

export interface ProjectedCircle {
  cx: number;
  cy: number;
  r: number;
  style: LineType;
  weight: 'heavy' | 'thin';
}

export interface ProjectedArc {
  cx: number;
  cy: number;
  r: number;
  startAngle: number;
  endAngle: number;
  style: LineType;
  weight: 'heavy' | 'thin';
}

export interface ProjectedPolyline {
  points: Point2D[];
  closed: boolean;
  style: LineType;
  weight: 'heavy' | 'thin';
}

export interface OrthographicViewData {
  name: 'FRONT' | 'TOP' | 'RIGHT' | 'ISOMETRIC';
  label: string;
  segments: ProjectedSegment[];
  circles: ProjectedCircle[];
  arcs: ProjectedArc[];
  polylines: ProjectedPolyline[];
  bbox: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
}

export interface ThreeViewProjectionSet {
  front: OrthographicViewData;
  top: OrthographicViewData;
  right: OrthographicViewData;
  isometric: OrthographicViewData;
  partWidth: number;
  partHeight: number;
  partDepth: number;
}

/**
 * Standard true isometric projection matrix (30° x/z axes, vertical y).
 */
function projectIsometricPoint(x: number, y: number, z: number): Point2D {
  const cos30 = Math.cos(Math.PI / 6); // 0.8660254
  const sin30 = 0.5;
  return {
    x: (x - z) * cos30,
    y: y + (x + z) * sin30,
  };
}

function sampleCirclePoints(cx: number, cy: number, r: number, segments = 48): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i * 2 * Math.PI) / segments;
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return pts;
}

function computeProjectedBBox(view: Omit<OrthographicViewData, 'bbox'>): OrthographicViewData['bbox'] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const inc = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const s of view.segments) {
    inc(s.x1, s.y1);
    inc(s.x2, s.y2);
  }
  for (const c of view.circles) {
    inc(c.cx - c.r, c.cy - c.r);
    inc(c.cx + c.r, c.cy + c.r);
  }
  for (const a of view.arcs) {
    inc(a.cx - a.r, a.cy - a.r);
    inc(a.cx + a.r, a.cy + a.r);
  }
  for (const p of view.polylines) {
    for (const pt of p.points) inc(pt.x, pt.y);
  }

  if (!Number.isFinite(minX)) {
    return { minX: -20, minY: -20, maxX: 20, maxY: 20, width: 40, height: 40 };
  }
  return { minX, minY, maxX, maxY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
}

/**
 * Generates aligned Front, Top, Right Side orthographic views (with projected hidden lines
 * for holes/internal features and centerlines) plus a 3D Isometric extruded wireframe view.
 */
export function generateThreeViewProjections(
  entities: CadEntity[],
  extrusionDepthMm: number
): ThreeViewProjectionSet {
  const depth = Math.max(2, extrusionDepthMm);
  const geoEntities = entities.filter(
    (e) => e.layerId === '0_VISIBLE' || e.layerId === '1_HIDDEN' || e.layerId === '2_CENTER'
  );
  const visibleOnly = entities.filter((e) => e.layerId === '0_VISIBLE');
  const partBox = computeEntitiesBoundingBox(visibleOnly.length > 0 ? visibleOnly : geoEntities);

  // Center coordinates around (0, 0) for clean orthographic alignment
  const ox = partBox.cx;
  const oy = partBox.cy;
  const partWidth = Math.max(10, partBox.width);
  const partHeight = Math.max(10, partBox.height);

  // --- 1. FRONT VIEW (X-Y plane, centered at 0,0) ---
  const frontSegs: ProjectedSegment[] = [];
  const frontCircles: ProjectedCircle[] = [];
  const frontArcs: ProjectedArc[] = [];
  const frontPolys: ProjectedPolyline[] = [];

  for (const e of geoEntities) {
    const style: LineType =
      e.layerId === '1_HIDDEN' ? 'dashed' : e.layerId === '2_CENTER' ? 'center' : 'continuous';
    const weight: 'heavy' | 'thin' = e.layerId === '0_VISIBLE' ? 'heavy' : 'thin';

    if (e.type === 'line') {
      frontSegs.push({
        x1: e.x1 - ox,
        y1: e.y1 - oy,
        x2: e.x2 - ox,
        y2: e.y2 - oy,
        style,
        weight,
      });
    } else if (e.type === 'circle') {
      frontCircles.push({ cx: e.cx - ox, cy: e.cy - oy, r: e.r, style, weight });
    } else if (e.type === 'arc') {
      frontArcs.push({
        cx: e.cx - ox,
        cy: e.cy - oy,
        r: e.r,
        startAngle: e.startAngle,
        endAngle: e.endAngle,
        style,
        weight,
      });
    } else if (e.type === 'rect') {
      frontPolys.push({
        points: [
          { x: e.x - ox, y: e.y - oy },
          { x: e.x + e.width - ox, y: e.y - oy },
          { x: e.x + e.width - ox, y: e.y + e.height - oy },
          { x: e.x - ox, y: e.y + e.height - oy },
        ],
        closed: true,
        style,
        weight,
      });
    } else if (e.type === 'polyline') {
      frontPolys.push({
        points: e.points.map((p) => ({ x: p.x - ox, y: p.y - oy })),
        closed: e.closed,
        style,
        weight,
      });
    }
  }

  // --- 2. TOP VIEW (X-Z plane: width = partWidth along X, height = depth along Z) ---
  const topSegs: ProjectedSegment[] = [];
  const halfW = partWidth / 2;
  const halfH = partHeight / 2;
  const halfD = depth / 2;

  // Outer silhouette rectangle of extruded part in Top view
  topSegs.push(
    { x1: -halfW, y1: -halfD, x2: halfW, y2: -halfD, style: 'continuous', weight: 'heavy' },
    { x1: halfW, y1: -halfD, x2: halfW, y2: halfD, style: 'continuous', weight: 'heavy' },
    { x1: halfW, y1: halfD, x2: -halfW, y2: halfD, style: 'continuous', weight: 'heavy' },
    { x1: -halfW, y1: halfD, x2: -halfW, y2: -halfD, style: 'continuous', weight: 'heavy' }
  );

  // Horizontal mid-plane centerline in Top View
  topSegs.push({
    x1: -halfW - 6,
    y1: 0,
    x2: halfW + 6,
    y2: 0,
    style: 'center',
    weight: 'thin',
  });

  // --- 3. RIGHT SIDE VIEW (Z-Y plane: width = depth along Z, height = partHeight along Y) ---
  const rightSegs: ProjectedSegment[] = [];
  rightSegs.push(
    { x1: -halfD, y1: -halfH, x2: halfD, y2: -halfH, style: 'continuous', weight: 'heavy' },
    { x1: halfD, y1: -halfH, x2: halfD, y2: halfH, style: 'continuous', weight: 'heavy' },
    { x1: halfD, y1: halfH, x2: -halfD, y2: halfH, style: 'continuous', weight: 'heavy' },
    { x1: -halfD, y1: halfH, x2: -halfD, y2: -halfH, style: 'continuous', weight: 'heavy' }
  );

  // Vertical mid-plane centerline in Right Side View
  rightSegs.push({
    x1: 0,
    y1: -halfH - 6,
    x2: 0,
    y2: halfH + 6,
    style: 'center',
    weight: 'thin',
  });

  // Project internal features (holes, bosses, steps) as hidden dashed lines & centerlines into Top & Right views
  const topHiddenX = new Set<number>();
  const rightHiddenY = new Set<number>();
  const topCenterX = new Set<number>();
  const rightCenterY = new Set<number>();

  const roundKey = (v: number) => Math.round(v * 2) / 2;

  for (const e of visibleOnly) {
    if (e.type === 'circle') {
      const cx = e.cx - ox;
      const cy = e.cy - oy;
      // Only project internal holes or concentric internal features (not the outer bounding circle itself)
      const isOuter = Math.abs(e.r * 2 - partWidth) < 1.5 && Math.abs(e.r * 2 - partHeight) < 1.5;
      if (!isOuter) {
        topHiddenX.add(roundKey(cx - e.r));
        topHiddenX.add(roundKey(cx + e.r));
        topCenterX.add(roundKey(cx));

        rightHiddenY.add(roundKey(cy - e.r));
        rightHiddenY.add(roundKey(cy + e.r));
        rightCenterY.add(roundKey(cy));
      } else {
        topCenterX.add(roundKey(cx));
        rightCenterY.add(roundKey(cy));
      }
    } else if (e.type === 'rect') {
      const rx1 = e.x - ox;
      const rx2 = e.x + e.width - ox;
      const ry1 = e.y - oy;
      const ry2 = e.y + e.height - oy;
      if (Math.abs(rx1 + halfW) > 1.0 && Math.abs(rx1 - halfW) > 1.0) topHiddenX.add(roundKey(rx1));
      if (Math.abs(rx2 + halfW) > 1.0 && Math.abs(rx2 - halfW) > 1.0) topHiddenX.add(roundKey(rx2));
      if (Math.abs(ry1 + halfH) > 1.0 && Math.abs(ry1 - halfH) > 1.0) rightHiddenY.add(roundKey(ry1));
      if (Math.abs(ry2 + halfH) > 1.0 && Math.abs(ry2 - halfH) > 1.0) rightHiddenY.add(roundKey(ry2));
    } else if (e.type === 'polyline' && e.isHole && e.points.length >= 3) {
      let hx1 = Infinity;
      let hx2 = -Infinity;
      let hy1 = Infinity;
      let hy2 = -Infinity;
      for (const p of e.points) {
        const px = p.x - ox;
        const py = p.y - oy;
        if (px < hx1) hx1 = px;
        if (px > hx2) hx2 = px;
        if (py < hy1) hy1 = py;
        if (py > hy2) hy2 = py;
      }
      topHiddenX.add(roundKey(hx1));
      topHiddenX.add(roundKey(hx2));
      topCenterX.add(roundKey((hx1 + hx2) / 2));
      rightHiddenY.add(roundKey(hy1));
      rightHiddenY.add(roundKey(hy2));
      rightCenterY.add(roundKey((hy1 + hy2) / 2));
    }
  }

  // Also project raised bosses from 1_HIDDEN as stepped visible boss silhouettes in Top & Right views
  for (const e of entities) {
    if (e.layerId === '1_HIDDEN' && e.type === 'circle') {
      const cx = e.cx - ox;
      const cy = e.cy - oy;
      const bossExt = Math.min(depth * 0.25, 6);
      // Add boss projection lines on front face (-halfD to -halfD - bossExt)
      topSegs.push(
        { x1: cx - e.r, y1: -halfD, x2: cx - e.r, y2: -halfD - bossExt, style: 'continuous', weight: 'heavy' },
        { x1: cx + e.r, y1: -halfD, x2: cx + e.r, y2: -halfD - bossExt, style: 'continuous', weight: 'heavy' },
        { x1: cx - e.r, y1: -halfD - bossExt, x2: cx + e.r, y2: -halfD - bossExt, style: 'continuous', weight: 'heavy' }
      );
      rightSegs.push(
        { x1: -halfD, y1: cy - e.r, x2: -halfD - bossExt, y2: cy - e.r, style: 'continuous', weight: 'heavy' },
        { x1: -halfD, y1: cy + e.r, x2: -halfD - bossExt, y2: cy + e.r, style: 'continuous', weight: 'heavy' },
        { x1: -halfD - bossExt, y1: cy - e.r, x2: -halfD - bossExt, y2: cy + e.r, style: 'continuous', weight: 'heavy' }
      );
    }
  }

  for (const x of topHiddenX) {
    if (x > -halfW + 0.5 && x < halfW - 0.5) {
      topSegs.push({ x1: x, y1: -halfD, x2: x, y2: halfD, style: 'dashed', weight: 'thin' });
    }
  }
  for (const cx of topCenterX) {
    topSegs.push({ x1: cx, y1: -halfD - 4, x2: cx, y2: halfD + 4, style: 'center', weight: 'thin' });
  }

  for (const y of rightHiddenY) {
    if (y > -halfH + 0.5 && y < halfH - 0.5) {
      rightSegs.push({ x1: -halfD, y1: y, x2: halfD, y2: y, style: 'dashed', weight: 'thin' });
    }
  }
  for (const cy of rightCenterY) {
    rightSegs.push({ x1: -halfD - 4, y1: cy, x2: halfD + 4, y2: cy, style: 'center', weight: 'thin' });
  }

  // --- 4. ISOMETRIC 3D EXTRUDED VIEW ---
  const isoSegs: ProjectedSegment[] = [];
  const isoPolys: ProjectedPolyline[] = [];

  for (const e of visibleOnly) {
    if (e.type === 'circle') {
      const cx = e.cx - ox;
      const cy = e.cy - oy;
      const pts2d = sampleCirclePoints(cx, cy, e.r, e.r > 20 ? 44 : 28);
      const frontIso = pts2d.map((p) => projectIsometricPoint(p.x, p.y, -halfD));
      const backIso = pts2d.map((p) => projectIsometricPoint(p.x, p.y, halfD));

      isoPolys.push({ points: frontIso, closed: true, style: 'continuous', weight: 'heavy' });
      isoPolys.push({
        points: backIso,
        closed: true,
        style: e.isHole ? 'dashed' : 'continuous',
        weight: e.isHole ? 'thin' : 'heavy',
      });

      // Add cylinder tangent silhouette connectors at isometric extremes
      const tangentAngles = [Math.PI * 0.75, -Math.PI * 0.25];
      for (const ang of tangentAngles) {
        const px = cx + e.r * Math.cos(ang);
        const py = cy + e.r * Math.sin(ang);
        const fPt = projectIsometricPoint(px, py, -halfD);
        const bPt = projectIsometricPoint(px, py, halfD);
        isoSegs.push({
          x1: fPt.x,
          y1: fPt.y,
          x2: bPt.x,
          y2: bPt.y,
          style: e.isHole ? 'dashed' : 'continuous',
          weight: e.isHole ? 'thin' : 'heavy',
        });
      }
    } else if (e.type === 'rect') {
      const corners: Point2D[] = [
        { x: e.x - ox, y: e.y - oy },
        { x: e.x + e.width - ox, y: e.y - oy },
        { x: e.x + e.width - ox, y: e.y + e.height - oy },
        { x: e.x - ox, y: e.y + e.height - oy },
      ];
      const fPts = corners.map((p) => projectIsometricPoint(p.x, p.y, -halfD));
      const bPts = corners.map((p) => projectIsometricPoint(p.x, p.y, halfD));
      isoPolys.push({ points: fPts, closed: true, style: 'continuous', weight: 'heavy' });
      isoPolys.push({ points: bPts, closed: true, style: 'dashed', weight: 'thin' });
      for (let i = 0; i < 4; i++) {
        isoSegs.push({
          x1: fPts[i].x,
          y1: fPts[i].y,
          x2: bPts[i].x,
          y2: bPts[i].y,
          style: i === 2 ? 'dashed' : 'continuous',
          weight: i === 2 ? 'thin' : 'heavy',
        });
      }
    } else if (e.type === 'polyline' && e.points.length >= 2) {
      const shifted = e.points.map((p) => ({ x: p.x - ox, y: p.y - oy }));
      const fPts = shifted.map((p) => projectIsometricPoint(p.x, p.y, -halfD));
      const bPts = shifted.map((p) => projectIsometricPoint(p.x, p.y, halfD));
      isoPolys.push({ points: fPts, closed: e.closed, style: 'continuous', weight: 'heavy' });
      isoPolys.push({ points: bPts, closed: e.closed, style: 'continuous', weight: 'thin' });

      // Connect vertical edges cleanly (stride down for high-vertex spur gear teeth so iso looks crisp)
      const stride = shifted.length > 80 ? Math.max(1, Math.floor(shifted.length / 40)) : 1;
      for (let i = 0; i < shifted.length; i += stride) {
        isoSegs.push({
          x1: fPts[i].x,
          y1: fPts[i].y,
          x2: bPts[i].x,
          y2: bPts[i].y,
          style: 'continuous',
          weight: 'thin',
        });
      }
    } else if (e.type === 'line') {
      const f1 = projectIsometricPoint(e.x1 - ox, e.y1 - oy, -halfD);
      const f2 = projectIsometricPoint(e.x2 - ox, e.y2 - oy, -halfD);
      const b1 = projectIsometricPoint(e.x1 - ox, e.y1 - oy, halfD);
      const b2 = projectIsometricPoint(e.x2 - ox, e.y2 - oy, halfD);
      isoSegs.push(
        { x1: f1.x, y1: f1.y, x2: f2.x, y2: f2.y, style: 'continuous', weight: 'heavy' },
        { x1: b1.x, y1: b1.y, x2: b2.x, y2: b2.y, style: 'dashed', weight: 'thin' },
        { x1: f1.x, y1: f1.y, x2: b1.x, y2: b1.y, style: 'continuous', weight: 'thin' }
      );
    }
  }

  // Isometric principal axis triad marker
  const frontRaw = {
    name: 'FRONT' as const,
    label: 'FRONT VIEW',
    segments: frontSegs,
    circles: frontCircles,
    arcs: frontArcs,
    polylines: frontPolys,
  };
  const topRaw = {
    name: 'TOP' as const,
    label: 'TOP VIEW',
    segments: topSegs,
    circles: [],
    arcs: [],
    polylines: [],
  };
  const rightRaw = {
    name: 'RIGHT' as const,
    label: 'RIGHT SIDE VIEW',
    segments: rightSegs,
    circles: [],
    arcs: [],
    polylines: [],
  };
  const isoRaw = {
    name: 'ISOMETRIC' as const,
    label: 'ISOMETRIC VIEW (NTS)',
    segments: isoSegs,
    circles: [],
    arcs: [],
    polylines: isoPolys,
  };

  return {
    front: { ...frontRaw, bbox: computeProjectedBBox(frontRaw) },
    top: { ...topRaw, bbox: computeProjectedBBox(topRaw) },
    right: { ...rightRaw, bbox: computeProjectedBBox(rightRaw) },
    isometric: { ...isoRaw, bbox: computeProjectedBBox(isoRaw) },
    partWidth,
    partHeight,
    partDepth: depth,
  };
}
