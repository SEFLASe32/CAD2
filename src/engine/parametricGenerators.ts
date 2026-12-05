import type {
  BoltFlangeParams,
  CadEntity,
  Point2D,
  SpurGearParams,
} from '../types/cad';
import { createEntityId, degToRad } from './geometryMath';

export interface SpurGearCalculatedSpecs {
  pitchDiameter: number;
  baseDiameter: number;
  outsideDiameter: number;
  rootDiameter: number;
  addendum: number;
  dedendum: number;
  wholeDepth: number;
  workingDepth: number;
  circularPitch: number;
  toothThickness: number;
  basePitch: number;
  minTeethNoUndercut: number;
  contactRatio1to1: number;
}

/**
 * Exact ISO 53 / AGMA standard full-depth involute spur gear calculations.
 */
export function calculateSpurGearSpecs(params: SpurGearParams): SpurGearCalculatedSpecs {
  const m = Math.max(0.25, params.module);
  const z = Math.max(6, Math.round(params.teeth));
  const alphaRad = degToRad(params.pressureAngleDeg);

  const pitchDiameter = m * z;
  const addendum = 1.0 * m;
  const dedendum = 1.25 * m;
  const wholeDepth = addendum + dedendum;
  const workingDepth = 2.0 * m;
  const outsideDiameter = pitchDiameter + 2 * addendum;
  const rootDiameter = Math.max(m * 2, pitchDiameter - 2 * dedendum);
  const baseDiameter = pitchDiameter * Math.cos(alphaRad);
  const circularPitch = Math.PI * m;
  const toothThickness = circularPitch / 2;
  const basePitch = circularPitch * Math.cos(alphaRad);
  const minTeethNoUndercut = 2 / (Math.sin(alphaRad) * Math.sin(alphaRad));

  // Transverse contact ratio for a 1:1 meshing gear pair
  const r = pitchDiameter / 2;
  const ra = outsideDiameter / 2;
  const rb = baseDiameter / 2;
  const pathOfContact =
    2 * Math.sqrt(Math.max(0, ra * ra - rb * rb)) - 2 * r * Math.sin(alphaRad);
  const contactRatio1to1 = basePitch > 1e-6 ? Math.max(0, pathOfContact / basePitch) : 0;

  return {
    pitchDiameter,
    baseDiameter,
    outsideDiameter,
    rootDiameter,
    addendum,
    dedendum,
    wholeDepth,
    workingDepth,
    circularPitch,
    toothThickness,
    basePitch,
    minTeethNoUndercut,
    contactRatio1to1,
  };
}

/**
 * Generate a mathematically accurate involute spur gear profile with bore, keyway,
 * pitch circle, centerlines, dimensions, and GD&T callout.
 */
export function generateInvoluteSpurGear(params: SpurGearParams): CadEntity[] {
  const specs = calculateSpurGearSpecs(params);
  const z = Math.max(6, Math.round(params.teeth));
  const alphaRad = degToRad(params.pressureAngleDeg);

  const rp = specs.pitchDiameter / 2;
  const ra = specs.outsideDiameter / 2;
  const rf = specs.rootDiameter / 2;
  const rb = specs.baseDiameter / 2;

  // Involute function inv(alpha) = tan(alpha) - alpha
  const invAlpha = Math.tan(alphaRad) - alphaRad;
  // Half angular tooth thickness on base circle
  const halfToothBaseAngle = Math.PI / (2 * z) + invAlpha;

  // Max involute roll parameter t at tip circle ra
  const tMax = ra > rb ? Math.sqrt((ra / rb) ** 2 - 1) : 0;
  // Min roll parameter (if root is above base circle)
  const tMin = rf > rb ? Math.sqrt((rf / rb) ** 2 - 1) : 0;
  const flankSteps = 6;

  const gearOutline: Point2D[] = [];

  for (let i = 0; i < z; i++) {
    const toothCenterAngle = (i * 2 * Math.PI) / z;
    const pitchStep = (2 * Math.PI) / z;

    // Root arc point before left flank
    const rootAngleStart = toothCenterAngle - pitchStep / 2;
    gearOutline.push({
      x: params.centerX + rf * Math.cos(rootAngleStart),
      y: params.centerY + rf * Math.sin(rootAngleStart),
    });

    // If root circle < base circle, radial undercut transition to base circle
    const leftBaseAngle = toothCenterAngle - halfToothBaseAngle;
    if (rf < rb) {
      gearOutline.push({
        x: params.centerX + rf * Math.cos(leftBaseAngle - 0.015),
        y: params.centerY + rf * Math.sin(leftBaseAngle - 0.015),
      });
    }

    // Left flank (from root/base up to tip)
    for (let s = 0; s <= flankSteps; s++) {
      const t = tMin + ((tMax - tMin) * s) / flankSteps;
      const r = rb * Math.sqrt(1 + t * t);
      const phi = t - Math.atan(t);
      const angle = leftBaseAngle + phi;
      gearOutline.push({
        x: params.centerX + r * Math.cos(angle),
        y: params.centerY + r * Math.sin(angle),
      });
    }

    // Right flank (from tip down to root/base)
    const rightBaseAngle = toothCenterAngle + halfToothBaseAngle;
    for (let s = flankSteps; s >= 0; s--) {
      const t = tMin + ((tMax - tMin) * s) / flankSteps;
      const r = rb * Math.sqrt(1 + t * t);
      const phi = t - Math.atan(t);
      const angle = rightBaseAngle - phi;
      gearOutline.push({
        x: params.centerX + r * Math.cos(angle),
        y: params.centerY + r * Math.sin(angle),
      });
    }

    if (rf < rb) {
      gearOutline.push({
        x: params.centerX + rf * Math.cos(rightBaseAngle + 0.015),
        y: params.centerY + rf * Math.sin(rightBaseAngle + 0.015),
      });
    }
  }

  const entities: CadEntity[] = [];

  // 1. Gear outer involute profile
  entities.push({
    id: createEntityId('gear_profile'),
    type: 'polyline',
    layerId: '0_VISIBLE',
    points: gearOutline,
    closed: true,
    name: `Spur Gear m=${params.module} Z=${z}`,
  });

  // 2. Pitch Circle (2_CENTER)
  entities.push({
    id: createEntityId('gear_pitch'),
    type: 'circle',
    layerId: '2_CENTER',
    cx: params.centerX,
    cy: params.centerY,
    r: rp,
    name: `Pitch Circle Ø${specs.pitchDiameter.toFixed(2)}`,
  });

  // 3. Hub Circle (visible step or hidden detail)
  const hubR = Math.min(rf - 2, params.hubDiameter / 2);
  const boreR = Math.min(hubR - 2, params.boreDiameter / 2);

  if (hubR > boreR + 2) {
    entities.push({
      id: createEntityId('gear_hub'),
      type: 'circle',
      layerId: '1_HIDDEN',
      cx: params.centerX,
      cy: params.centerY,
      r: hubR,
      name: `Hub Boss Ø${(hubR * 2).toFixed(1)}`,
    });
  }

  // 4. Shaft Bore (with optional keyway slot)
  if (boreR > 1.5) {
    if (params.keywayWidth > 0 && params.keywayDepth > 0 && params.keywayWidth < boreR * 1.6) {
      // Create combined bore + keyway closed contour as a hole circle plus keyway notch
      const kwHalf = params.keywayWidth / 2;
      const startAngle = Math.asin(kwHalf / boreR);
      // Keyway top sits at y = centerY + boreR + keywayDepth (in Y-up or standard CAD coordinates)
      const yIntersect = Math.sqrt(boreR * boreR - kwHalf * kwHalf);
      const yTop = boreR + params.keywayDepth;

      const borePts: Point2D[] = [];
      const arcStart = Math.PI / 2 - startAngle;
      const arcEnd = -1.5 * Math.PI + startAngle;
      // Add keyway notch corners (top-right -> top-left)
      borePts.push({ x: params.centerX + kwHalf, y: params.centerY - yIntersect });
      borePts.push({ x: params.centerX + kwHalf, y: params.centerY - yTop });
      borePts.push({ x: params.centerX - kwHalf, y: params.centerY - yTop });
      borePts.push({ x: params.centerX - kwHalf, y: params.centerY - yIntersect });

      // Trace remaining bore arc counterclockwise
      const segs = 36;
      const a0 = -Math.PI / 2 - startAngle;
      const a1 = 1.5 * Math.PI + startAngle;
      for (let k = 1; k < segs; k++) {
        const a = a0 - ((2 * Math.PI - 2 * startAngle) * k) / segs;
        void arcStart;
        void arcEnd;
        void a1;
        borePts.push({
          x: params.centerX + boreR * Math.cos(a),
          y: params.centerY + boreR * Math.sin(a),
        });
      }

      entities.push({
        id: createEntityId('gear_bore_keyway'),
        type: 'polyline',
        layerId: '0_VISIBLE',
        points: borePts,
        closed: true,
        isHole: true,
        name: `Bore Ø${params.boreDiameter.toFixed(1)} H7 + Keyway ${params.keywayWidth}×${params.keywayDepth}`,
      });
    } else {
      entities.push({
        id: createEntityId('gear_bore'),
        type: 'circle',
        layerId: '0_VISIBLE',
        cx: params.centerX,
        cy: params.centerY,
        r: boreR,
        isHole: true,
        name: `Shaft Bore Ø${params.boreDiameter.toFixed(1)} H7`,
      });
    }
  }

  // 5. Orthogonal Centerlines (2_CENTER)
  const axisExt = ra + Math.max(8, params.module * 3);
  entities.push(
    {
      id: createEntityId('cl_h'),
      type: 'line',
      layerId: '2_CENTER',
      x1: params.centerX - axisExt,
      y1: params.centerY,
      x2: params.centerX + axisExt,
      y2: params.centerY,
      name: 'Horizontal Centerline',
    },
    {
      id: createEntityId('cl_v'),
      type: 'line',
      layerId: '2_CENTER',
      x1: params.centerX,
      y1: params.centerY - axisExt,
      x2: params.centerX,
      y2: params.centerY + axisExt,
      name: 'Vertical Centerline',
    }
  );

  // 6. Key Engineering Dimensions (3_DIMENSION)
  entities.push(
    {
      id: createEntityId('dim_od'),
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'diameter',
      p1: { x: params.centerX, y: params.centerY },
      p2: { x: params.centerX + ra * Math.cos(-Math.PI / 4), y: params.centerY + ra * Math.sin(-Math.PI / 4) },
      offset: 16,
      value: specs.outsideDiameter,
      overrideText: `Ø${specs.outsideDiameter.toFixed(2)} OD`,
    },
    {
      id: createEntityId('dim_pd'),
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'diameter',
      p1: { x: params.centerX, y: params.centerY },
      p2: { x: params.centerX + rp * Math.cos(Math.PI / 5), y: params.centerY + rp * Math.sin(Math.PI / 5) },
      offset: 22,
      value: specs.pitchDiameter,
      overrideText: `Ø${specs.pitchDiameter.toFixed(2)} P.C.D.`,
    },
    {
      id: createEntityId('dim_bore'),
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'diameter',
      p1: { x: params.centerX, y: params.centerY },
      p2: { x: params.centerX + boreR * Math.cos((3 * Math.PI) / 4), y: params.centerY + boreR * Math.sin((3 * Math.PI) / 4) },
      offset: Math.max(24, (ra - boreR) * 1.95),
      value: params.boreDiameter,
      overrideText: `Ø${params.boreDiameter.toFixed(1)} H7`,
    }
  );

  // 7. GD&T Runout / Concentricity Callout (4_GDT)
  entities.push({
    id: createEntityId('gdt_gear'),
    type: 'gdt',
    layerId: '4_GDT',
    target: { x: params.centerX + rp * Math.cos(-Math.PI * 0.72), y: params.centerY + rp * Math.sin(-Math.PI * 0.72) },
    anchor: { x: params.centerX - ra - 24, y: params.centerY - ra * 0.65 },
    symbol: 'runout',
    diameterZone: false,
    tolerance: 0.03,
    materialCondition: 'NONE',
    datumPrimary: 'A',
    name: 'Pitch Circle Total Runout',
  });

  return entities;
}

/**
 * Generate a parametric Bolt Circle Flange (ANSI/ISO industrial mounting flange)
 * with bolt hole array, bolt circle centerline, boss, bore, dimensions, and GD&T True Position.
 */
export function generateBoltCircleFlange(params: BoltFlangeParams): CadEntity[] {
  const entities: CadEntity[] = [];
  const outerR = Math.max(15, params.outerDiameter / 2);
  const boreR = Math.max(4, Math.min(outerR - 8, params.boreDiameter / 2));
  const bcdR = Math.max(boreR + 5, Math.min(outerR - 4, params.boltCircleDiameter / 2));
  const boltR = Math.max(1.5, params.boltHoleDiameter / 2);
  const bossR = Math.max(boreR + 3, Math.min(bcdR - boltR - 2, params.bossDiameter / 2));
  const count = Math.max(3, Math.min(24, Math.round(params.boltCount)));

  // 1. Outer flange diameter
  entities.push({
    id: createEntityId('flange_od'),
    type: 'circle',
    layerId: '0_VISIBLE',
    cx: params.centerX,
    cy: params.centerY,
    r: outerR,
    name: `Flange OD Ø${params.outerDiameter.toFixed(1)}`,
  });

  // 2. Raised Boss Step (1_HIDDEN or visible step)
  if (bossR > boreR + 2) {
    entities.push({
      id: createEntityId('flange_boss'),
      type: 'circle',
      layerId: '1_HIDDEN',
      cx: params.centerX,
      cy: params.centerY,
      r: bossR,
      name: `Raised Boss Ø${(bossR * 2).toFixed(1)}`,
    });
  }

  // 3. Central Bore (Hole)
  entities.push({
    id: createEntityId('flange_bore'),
    type: 'circle',
    layerId: '0_VISIBLE',
    cx: params.centerX,
    cy: params.centerY,
    r: boreR,
    isHole: true,
    name: `Central Bore Ø${params.boreDiameter.toFixed(1)} H7`,
  });

  // 4. Bolt Circle Pitch Line (2_CENTER)
  entities.push({
    id: createEntityId('flange_bcd'),
    type: 'circle',
    layerId: '2_CENTER',
    cx: params.centerX,
    cy: params.centerY,
    r: bcdR,
    name: `Bolt Circle Ø${params.boltCircleDiameter.toFixed(1)}`,
  });

  // 5. Main Orthogonal Centerlines
  const ext = outerR + 10;
  entities.push(
    {
      id: createEntityId('flange_cl_h'),
      type: 'line',
      layerId: '2_CENTER',
      x1: params.centerX - ext,
      y1: params.centerY,
      x2: params.centerX + ext,
      y2: params.centerY,
      name: 'Horizontal Axis',
    },
    {
      id: createEntityId('flange_cl_v'),
      type: 'line',
      layerId: '2_CENTER',
      x1: params.centerX,
      y1: params.centerY - ext,
      x2: params.centerX,
      y2: params.centerY + ext,
      name: 'Vertical Axis',
    }
  );

  // 6. Bolt Holes + Individual Crosshairs
  const startRad = degToRad(params.startAngleDeg);
  let firstBoltPos: Point2D = { x: params.centerX + bcdR, y: params.centerY };

  for (let i = 0; i < count; i++) {
    const theta = startRad + (i * 2 * Math.PI) / count;
    const hx = params.centerX + bcdR * Math.cos(theta);
    const hy = params.centerY + bcdR * Math.sin(theta);
    if (i === 0) firstBoltPos = { x: hx, y: hy };

    entities.push({
      id: createEntityId(`bolt_${i + 1}`),
      type: 'circle',
      layerId: '0_VISIBLE',
      cx: hx,
      cy: hy,
      r: boltR,
      isHole: true,
      name: `Bolt Hole #${i + 1} Ø${params.boltHoleDiameter.toFixed(1)}`,
    });

    const mark = boltR + 2.5;
    entities.push(
      {
        id: createEntityId(`bolt_clh_${i}`),
        type: 'line',
        layerId: '2_CENTER',
        x1: hx - mark,
        y1: hy,
        x2: hx + mark,
        y2: hy,
      },
      {
        id: createEntityId(`bolt_clv_${i}`),
        type: 'line',
        layerId: '2_CENTER',
        x1: hx,
        y1: hy - mark,
        x2: hx,
        y2: hy + mark,
      }
    );
  }

  // 7. Engineering Dimensions
  entities.push(
    {
      id: createEntityId('dim_flange_od'),
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'diameter',
      p1: { x: params.centerX, y: params.centerY },
      p2: { x: params.centerX + outerR * Math.cos(-Math.PI / 4), y: params.centerY + outerR * Math.sin(-Math.PI / 4) },
      offset: 14,
      value: params.outerDiameter,
      overrideText: `Ø${params.outerDiameter.toFixed(1)}`,
    },
    {
      id: createEntityId('dim_flange_bcd'),
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'diameter',
      p1: { x: params.centerX, y: params.centerY },
      p2: { x: params.centerX + bcdR * Math.cos((3 * Math.PI) / 4), y: params.centerY + bcdR * Math.sin((3 * Math.PI) / 4) },
      offset: 16,
      value: params.boltCircleDiameter,
      overrideText: `Ø${params.boltCircleDiameter.toFixed(1)} B.C.D.`,
    },
    {
      id: createEntityId('dim_flange_bore'),
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'diameter',
      p1: { x: params.centerX, y: params.centerY },
      p2: { x: params.centerX + boreR * Math.cos(Math.PI / 4), y: params.centerY + boreR * Math.sin(Math.PI / 4) },
      offset: Math.max(24, (outerR - boreR) * 1.45),
      value: params.boreDiameter,
      overrideText: `Ø${params.boreDiameter.toFixed(1)} H7`,
    }
  );

  // 8. GD&T True Position for Bolt Hole Pattern
  entities.push({
    id: createEntityId('gdt_bolt_pos'),
    type: 'gdt',
    layerId: '4_GDT',
    target: { x: firstBoltPos.x + boltR * 0.7, y: firstBoltPos.y - boltR * 0.7 },
    anchor: { x: params.centerX + outerR + 16, y: params.centerY - outerR * 0.5 },
    symbol: 'position',
    diameterZone: true,
    tolerance: 0.15,
    materialCondition: 'MMC',
    datumPrimary: 'A',
    datumSecondary: 'B',
    name: `${count}× Ø${params.boltHoleDiameter} True Position`,
  });

  return entities;
}
