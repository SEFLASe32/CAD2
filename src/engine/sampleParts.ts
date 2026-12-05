import type { CadEntity, SamplePartPreset, SpurGearParams } from '../types/cad';
import { generateBoltCircleFlange, generateInvoluteSpurGear } from './parametricGenerators';

export const DEFAULT_GEAR_PARAMS: SpurGearParams = {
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

function buildSpurGearAssembly(): SamplePartPreset {
  const gearEntities = generateInvoluteSpurGear(DEFAULT_GEAR_PARAMS);

  // Add BOM callout balloons
  gearEntities.push(
    {
      id: 'bal_gear_1',
      type: 'balloon',
      layerId: '3_DIMENSION',
      itemNumber: 1,
      target: { x: 31, y: -4 },
      anchor: { x: 54, y: -8 },
      label: 'Spur Gear m3 Z20',
    },
    {
      id: 'bal_gear_2',
      type: 'balloon',
      layerId: '3_DIMENSION',
      itemNumber: 2,
      target: { x: 0, y: -11.5 },
      anchor: { x: 24, y: -44 },
      label: 'DIN 6885 Key 6×6×16',
    },
    {
      id: 'bal_gear_3',
      type: 'balloon',
      layerId: '3_DIMENSION',
      itemNumber: 3,
      target: { x: -13, y: 11 },
      anchor: { x: -42, y: 32 },
      label: 'Hub Retaining Ring',
    }
  );

  return {
    id: 'spur_gear_assembly',
    name: 'Spur Gear Assembly',
    partNumber: 'DF-1001-A',
    category: 'Power Transmission',
    thicknessMm: 18,
    materialId: 'steel_1045',
    description: '20-tooth Module 3 involute spur gear with Ø20 H7 keyed bore and hub relief.',
    gearMeta: DEFAULT_GEAR_PARAMS,
    entities: gearEntities,
    bom: [
      {
        itemNo: 1,
        partNumber: 'DF-1001-01',
        description: 'Involute Spur Gear m=3, Z=20, α=20°',
        material: 'AISI 1045 Steel (HRC 45)',
        quantity: 1,
        unitMassKg: 0.342,
        notes: 'Hobbed & induction hardened teeth',
      },
      {
        itemNo: 2,
        partNumber: 'DIN-6885-6x6x16',
        description: 'Parallel Machine Key 6×6×16 mm',
        material: 'C45 Carbon Steel',
        quantity: 1,
        unitMassKg: 0.005,
        notes: 'ISO P9 keyway fit',
      },
      {
        itemNo: 3,
        partNumber: 'DIN-471-20',
        description: 'External Retaining Circlip Ø20',
        material: 'Spring Steel 65Mn',
        quantity: 2,
        unitMassKg: 0.002,
        notes: 'Black oxide finish',
      },
    ],
    titleBlock: {
      partName: 'SPUR GEAR ASSEMBLY (m=3, Z=20)',
      drawingNumber: 'DF-1001-A',
      revision: 'C',
      scale: '1:1',
      finish: 'Ra 1.6 µm / Teeth Ra 0.8 µm',
      generalTolerance: 'ISO 2768-mK',
    },
  };
}

function buildFlangedBearingHousing(): SamplePartPreset {
  const flangeEntities = generateBoltCircleFlange({
    outerDiameter: 116,
    boreDiameter: 42,
    boltCircleDiameter: 90,
    boltCount: 6,
    boltHoleDiameter: 10.5,
    thickness: 22,
    bossDiameter: 62,
    startAngleDeg: 0,
    centerX: 0,
    centerY: 0,
  });

  flangeEntities.push(
    {
      id: 'bal_fl_1',
      type: 'balloon',
      layerId: '3_DIMENSION',
      itemNumber: 1,
      target: { x: -40, y: -38 },
      anchor: { x: -68, y: -54 },
      label: 'Flange Housing',
    },
    {
      id: 'bal_fl_2',
      type: 'balloon',
      layerId: '3_DIMENSION',
      itemNumber: 2,
      target: { x: 18, y: 12 },
      anchor: { x: 64, y: 38 },
      label: '6004 Deep Groove Bearing',
    },
    {
      id: 'bal_fl_3',
      type: 'balloon',
      layerId: '3_DIMENSION',
      itemNumber: 3,
      target: { x: 45, y: 0 },
      anchor: { x: 74, y: 4 },
      label: 'M10 SHCS Bolt ×6',
    }
  );

  return {
    id: 'flanged_bearing_housing',
    name: 'Flanged Bearing Housing',
    partNumber: 'DF-2040-B',
    category: 'Rotary Support',
    thicknessMm: 22,
    materialId: 'al_6061',
    description: '6-bolt circular bearing housing flange with Ø42 H7 bearing seat and raised locating boss.',
    entities: flangeEntities,
    bom: [
      {
        itemNo: 1,
        partNumber: 'DF-2040-01',
        description: 'Flanged Bearing Housing Ø116 OD',
        material: 'Al-6061-T6 (Anodized)',
        quantity: 1,
        unitMassKg: 0.495,
        notes: 'Precision bore Ø42 H7 (+0.025/0)',
      },
      {
        itemNo: 2,
        partNumber: 'SKF-6004-2RS',
        description: 'Deep Groove Ball Bearing 20×42×12',
        material: '100Cr6 Bearing Steel',
        quantity: 1,
        unitMassKg: 0.069,
        notes: 'Double rubber sealed, pre-lubed',
      },
      {
        itemNo: 3,
        partNumber: 'ISO-4762-M10x30',
        description: 'Socket Head Cap Screw M10×30',
        material: 'Class 12.9 Alloy Steel',
        quantity: 6,
        unitMassKg: 0.028,
        notes: 'Torque to 48 N·m',
      },
    ],
    titleBlock: {
      partName: 'FLANGED BEARING HOUSING',
      drawingNumber: 'DF-2040-B',
      revision: 'B',
      scale: '1:2',
      finish: 'Clear Type II Anodize, Bore Ra 0.8',
      generalTolerance: 'ISO 2768-fH',
    },
  };
}

function buildSteppedDriveShaft(): SamplePartPreset {
  // Multi-stage stepped power shaft profile centered horizontally at y=0, total length = 160 mm (-80 to +80)
  const profilePoints = [
    { x: -80, y: -9 },
    { x: -78, y: -11 }, // 2×45° lead chamfer
    { x: -45, y: -11 }, // Journal Ø22
    { x: -45, y: -16 }, // Step shoulder
    { x: -42, y: -16 },
    { x: 18, y: -16 },  // Main gear seat Ø32
    { x: 18, y: -22 },  // Thrust flange Ø44
    { x: 32, y: -22 },
    { x: 32, y: -14 },  // Output bearing journal Ø28
    { x: 78, y: -14 },
    { x: 80, y: -12 },  // End chamfer
    { x: 80, y: 12 },
    { x: 78, y: 14 },
    { x: 32, y: 14 },
    { x: 32, y: 22 },
    { x: 18, y: 22 },
    { x: 18, y: 16 },
    { x: -45, y: 16 },
    { x: -45, y: 11 },
    { x: -78, y: 11 },
    { x: -80, y: 9 },
  ];

  const entities: CadEntity[] = [
    {
      id: 'shaft_body',
      type: 'polyline',
      layerId: '0_VISIBLE',
      points: profilePoints,
      closed: true,
      name: 'Stepped Drive Shaft Contour',
    },
    // Shoulder step vertical lines
    { id: 'shaft_s1', type: 'line', layerId: '0_VISIBLE', x1: -45, y1: -11, x2: -45, y2: 11, name: 'Journal Step 1' },
    { id: 'shaft_s2', type: 'line', layerId: '0_VISIBLE', x1: 18, y1: -16, x2: 18, y2: 16, name: 'Thrust Flange Left' },
    { id: 'shaft_s3', type: 'line', layerId: '0_VISIBLE', x1: 32, y1: -14, x2: 32, y2: 14, name: 'Thrust Flange Right' },
    // Keyway slot visible on main journal
    { id: 'shaft_keyway', type: 'rect', layerId: '0_VISIBLE', x: -34, y: -4, width: 38, height: 8, name: 'DIN 6885 Keyway 8×38' },
    // Internal oil lubrication bore (1_HIDDEN)
    { id: 'shaft_oil_top', type: 'line', layerId: '1_HIDDEN', x1: -80, y1: -4, x2: 40, y2: -4, name: 'Oil Passage Bore Top' },
    { id: 'shaft_oil_bot', type: 'line', layerId: '1_HIDDEN', x1: -80, y1: 4, x2: 40, y2: 4, name: 'Oil Passage Bore Bottom' },
    { id: 'shaft_oil_end', type: 'line', layerId: '1_HIDDEN', x1: 40, y1: -4, x2: 40, y2: 4, name: 'Oil Passage End' },
    // Main shaft axis centerline
    { id: 'shaft_cl', type: 'line', layerId: '2_CENTER', x1: -92, y1: 0, x2: 92, y2: 0, name: 'Shaft Centerline Axis A' },
    // Dimensions
    {
      id: 'dim_shaft_oal',
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'linear',
      p1: { x: -80, y: 22 },
      p2: { x: 80, y: 22 },
      offset: 18,
      value: 160,
      overrideText: '160.00 ±0.10',
    },
    {
      id: 'dim_shaft_main',
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'linear',
      p1: { x: -45, y: -16 },
      p2: { x: 18, y: -16 },
      offset: -16,
      value: 63,
      overrideText: '63.00',
    },
    {
      id: 'dim_shaft_flange_d',
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'linear',
      p1: { x: 25, y: -22 },
      p2: { x: 25, y: 22 },
      offset: 16,
      value: 44,
      overrideText: 'Ø44.00 h6',
    },
    {
      id: 'dim_shaft_j1',
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'linear',
      p1: { x: -80, y: -11 },
      p2: { x: -80, y: 11 },
      offset: -16,
      value: 22,
      overrideText: 'Ø22.00 k6',
    },
    // GD&T Runout callout
    {
      id: 'gdt_shaft_runout',
      type: 'gdt',
      layerId: '4_GDT',
      target: { x: -12, y: -16 },
      anchor: { x: -24, y: -42 },
      symbol: 'cylindricity',
      diameterZone: false,
      tolerance: 0.015,
      materialCondition: 'NONE',
      datumPrimary: 'A',
      name: 'Main Bearing Journal Cylindricity',
    },
    {
      id: 'bal_sh_1',
      type: 'balloon',
      layerId: '3_DIMENSION',
      itemNumber: 1,
      target: { x: 54, y: -14 },
      anchor: { x: 66, y: -36 },
      label: 'Stepped Drive Shaft',
    },
  ];

  return {
    id: 'stepped_drive_shaft',
    name: 'Stepped Drive Shaft',
    partNumber: 'DF-3115-A',
    category: 'Shafts & Spindles',
    thicknessMm: 28,
    materialId: 'steel_1045',
    description: '160 mm multi-stage precision drive shaft with k6 bearing journals, DIN 6885 keyseat, and central oil passage.',
    entities,
    bom: [
      {
        itemNo: 1,
        partNumber: 'DF-3115-01',
        description: 'Stepped Drive Shaft Ø44 × 160 mm',
        material: 'AISI 1045 Steel (Quenched & Tempered)',
        quantity: 1,
        unitMassKg: 0.865,
        notes: 'Grind bearing journals to Ra 0.4 µm',
      },
      {
        itemNo: 2,
        partNumber: 'DIN-6885-8x7x36',
        description: 'Drive Key 8×7×36 mm',
        material: 'C45 Carbon Steel',
        quantity: 1,
        unitMassKg: 0.016,
        notes: 'Fitted in main gear seat',
      },
    ],
    titleBlock: {
      partName: 'STEPPED DRIVE SHAFT Ø44×160',
      drawingNumber: 'DF-3115-A',
      revision: 'A',
      scale: '1:1',
      finish: 'Journals Ground Ra 0.4 µm',
      generalTolerance: 'ISO 2768-fK',
    },
  };
}

function buildClevisBracket(): SamplePartPreset {
  // Structural Clevis Bracket: base 110×22 mm at bottom (y=20..42), vertical lug rising to semicircular ear centered at (0, -24), R=26
  const earPoints: Array<{ x: number; y: number }> = [
    { x: -55, y: 42 },
    { x: 55, y: 42 },
    { x: 55, y: 20 },
    { x: 30, y: 20 },
    { x: 26, y: 14 },
    { x: 26, y: -24 },
  ];
  // Top semicircle of clevis lug (R=26 from 0 to -PI)
  const arcSteps = 20;
  for (let i = 1; i < arcSteps; i++) {
    const a = -(i * Math.PI) / arcSteps;
    earPoints.push({
      x: 26 * Math.cos(a),
      y: -24 + 26 * Math.sin(a),
    });
  }
  earPoints.push(
    { x: -26, y: -24 },
    { x: -26, y: 14 },
    { x: -30, y: 20 },
    { x: -55, y: 20 }
  );

  const entities: CadEntity[] = [
    {
      id: 'clevis_outer',
      type: 'polyline',
      layerId: '0_VISIBLE',
      points: earPoints,
      closed: true,
      name: 'Clevis Bracket Profile',
    },
    // Pivot pin bore Ø20 H7
    {
      id: 'clevis_pivot',
      type: 'circle',
      layerId: '0_VISIBLE',
      cx: 0,
      cy: -24,
      r: 10,
      isHole: true,
      name: 'Pivot Bore Ø20 H7',
    },
    // Lightening hole Ø12
    {
      id: 'clevis_lighten',
      type: 'circle',
      layerId: '0_VISIBLE',
      cx: 0,
      cy: 6,
      r: 6,
      isHole: true,
      name: 'Weight Relief Hole Ø12',
    },
    // Base mounting holes (2× Ø9 through base flange shown as hidden vertical bores)
    { id: 'clevis_m1_l', type: 'line', layerId: '1_HIDDEN', x1: -44.5, y1: 20, x2: -44.5, y2: 42, name: 'Mount Hole L1' },
    { id: 'clevis_m1_r', type: 'line', layerId: '1_HIDDEN', x1: -35.5, y1: 20, x2: -35.5, y2: 42, name: 'Mount Hole L2' },
    { id: 'clevis_m2_l', type: 'line', layerId: '1_HIDDEN', x1: 35.5, y1: 20, x2: 35.5, y2: 42, name: 'Mount Hole R1' },
    { id: 'clevis_m2_r', type: 'line', layerId: '1_HIDDEN', x1: 44.5, y1: 20, x2: 44.5, y2: 42, name: 'Mount Hole R2' },
    // Centerlines
    { id: 'clevis_cl_v', type: 'line', layerId: '2_CENTER', x1: 0, y1: -58, x2: 0, y2: 50, name: 'Symmetry Axis' },
    { id: 'clevis_cl_p', type: 'line', layerId: '2_CENTER', x1: -34, y1: -24, x2: 34, y2: -24, name: 'Pivot Axis' },
    { id: 'clevis_cl_m1', type: 'line', layerId: '2_CENTER', x1: -40, y1: 15, x2: -40, y2: 47, name: 'Left Bolt Axis' },
    { id: 'clevis_cl_m2', type: 'line', layerId: '2_CENTER', x1: 40, y1: 15, x2: 40, y2: 47, name: 'Right Bolt Axis' },
    // Dimensions
    {
      id: 'dim_clevis_base',
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'linear',
      p1: { x: -55, y: 42 },
      p2: { x: 55, y: 42 },
      offset: 16,
      value: 110,
      overrideText: '110.00',
    },
    {
      id: 'dim_clevis_h',
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'linear',
      p1: { x: 55, y: 42 },
      p2: { x: 55, y: -24 },
      offset: 18,
      value: 66,
      overrideText: '66.00 ±0.05',
    },
    {
      id: 'dim_clevis_pivot',
      type: 'dimension',
      layerId: '3_DIMENSION',
      kind: 'diameter',
      p1: { x: 0, y: -24 },
      p2: { x: 7.07, y: -31.07 },
      offset: 16,
      value: 20,
      overrideText: 'Ø20.00 H7',
    },
    // GD&T Perpendicularity of pivot bore to Datum A (base)
    {
      id: 'gdt_clevis_perp',
      type: 'gdt',
      layerId: '4_GDT',
      target: { x: -10, y: -24 },
      anchor: { x: -64, y: -36 },
      symbol: 'perpendicularity',
      diameterZone: true,
      tolerance: 0.05,
      materialCondition: 'MMC',
      datumPrimary: 'A',
      name: 'Pivot Bore Perpendicularity to Base',
    },
    {
      id: 'bal_cl_1',
      type: 'balloon',
      layerId: '3_DIMENSION',
      itemNumber: 1,
      target: { x: 22, y: -38 },
      anchor: { x: 52, y: -52 },
      label: 'Clevis Bracket Body',
    },
    {
      id: 'bal_cl_2',
      type: 'balloon',
      layerId: '3_DIMENSION',
      itemNumber: 2,
      target: { x: 40, y: 20 },
      anchor: { x: 64, y: 4 },
      label: 'M8 Mount Bolts ×2',
    },
  ];

  return {
    id: 'clevis_bracket',
    name: 'Clevis Bracket',
    partNumber: 'DF-4082-D',
    category: 'Actuator Mounts',
    thicknessMm: 24,
    materialId: 'ss_304',
    description: 'Heavy-duty stainless steel clevis pivot bracket with Ø20 H7 bushing bore and 2× M8 base mounting.',
    entities,
    bom: [
      {
        itemNo: 1,
        partNumber: 'DF-4082-01',
        description: 'Clevis Pivot Bracket 110×92×24 mm',
        material: 'AISI 304 Stainless Steel',
        quantity: 1,
        unitMassKg: 0.912,
        notes: 'Deburr all sharp edges 0.5×45°',
      },
      {
        itemNo: 2,
        partNumber: 'ISO-4017-M8x25-A2',
        description: 'Hex Cap Screw M8×25 Stainless A2-70',
        material: 'A2-70 Stainless Steel',
        quantity: 2,
        unitMassKg: 0.015,
        notes: 'Use anti-seize compound',
      },
      {
        itemNo: 3,
        partNumber: 'DF-4082-03',
        description: 'Bronze Sleeve Bushing Ø20×Ø16×24',
        material: 'SAE 660 Bearing Bronze',
        quantity: 1,
        unitMassKg: 0.024,
        notes: 'Press fit H7/p6 into pivot bore',
      },
    ],
    titleBlock: {
      partName: 'CLEVIS ACTUATOR BRACKET',
      drawingNumber: 'DF-4082-D',
      revision: 'D',
      scale: '1:1',
      finish: 'Bead Blasted Matte, Ra 1.6 µm',
      generalTolerance: 'ISO 2768-mK',
    },
  };
}

export const SAMPLE_PARTS: SamplePartPreset[] = [
  buildSpurGearAssembly(),
  buildFlangedBearingHousing(),
  buildSteppedDriveShaft(),
  buildClevisBracket(),
];
