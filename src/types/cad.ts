export type LayerId =
  | '0_VISIBLE'
  | '1_HIDDEN'
  | '2_CENTER'
  | '3_DIMENSION'
  | '4_GDT';

export type LineType = 'continuous' | 'dashed' | 'center' | 'phantom';

export interface CadLayer {
  id: LayerId;
  name: string;
  color: string;
  lineWidth: number;
  lineType: LineType;
  visible: boolean;
  locked: boolean;
  dxfColorIndex: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface BaseEntity {
  id: string;
  layerId: LayerId;
  selected?: boolean;
  name?: string;
}

export interface LineEntity extends BaseEntity {
  type: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface CircleEntity extends BaseEntity {
  type: 'circle';
  cx: number;
  cy: number;
  r: number;
  isHole?: boolean;
}

export interface ArcEntity extends BaseEntity {
  type: 'arc';
  cx: number;
  cy: number;
  r: number;
  startAngle: number; // radians
  endAngle: number;   // radians
  ccw?: boolean;
}

export interface RectEntity extends BaseEntity {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  cornerRadius?: number;
}

export interface PolylineEntity extends BaseEntity {
  type: 'polyline';
  points: Point2D[];
  closed: boolean;
  isHole?: boolean;
}

export type DimensionKind = 'linear' | 'radial' | 'diameter' | 'angular';

export interface DimensionEntity extends BaseEntity {
  type: 'dimension';
  kind: DimensionKind;
  p1: Point2D;
  p2: Point2D;
  p3?: Point2D; // vertex for angular or offset point for linear
  offset: number;
  value: number;
  overrideText?: string;
  toleranceUpper?: number;
  toleranceLower?: number;
}

export type GdtSymbol =
  | 'position'
  | 'concentricity'
  | 'perpendicularity'
  | 'parallelism'
  | 'flatness'
  | 'circularity'
  | 'cylindricity'
  | 'runout'
  | 'profile_surface';

export type MaterialCondition = 'NONE' | 'MMC' | 'LMC';

export interface GdtFrameEntity extends BaseEntity {
  type: 'gdt';
  anchor: Point2D;
  target: Point2D;
  symbol: GdtSymbol;
  diameterZone: boolean;
  tolerance: number;
  materialCondition: MaterialCondition;
  datumPrimary: string;
  datumSecondary?: string;
  datumTertiary?: string;
}

export interface BalloonEntity extends BaseEntity {
  type: 'balloon';
  itemNumber: number;
  anchor: Point2D;
  target: Point2D;
  label?: string;
}

export type CadEntity =
  | LineEntity
  | CircleEntity
  | ArcEntity
  | RectEntity
  | PolylineEntity
  | DimensionEntity
  | GdtFrameEntity
  | BalloonEntity;

export type ToolId =
  | 'select'
  | 'pan'
  | 'line'
  | 'centerline'
  | 'circle'
  | 'rect'
  | 'arc'
  | 'fillet'
  | 'chamfer'
  | 'offset'
  | 'mirror'
  | 'dim_linear'
  | 'dim_radial'
  | 'dim_angle'
  | 'gdt'
  | 'balloon';

export type WorkspaceTab = 'sketcher' | 'blueprint' | 'formulas';

export type SnapType =
  | 'endpoint'
  | 'midpoint'
  | 'center'
  | 'quadrant'
  | 'intersection'
  | 'grid';

export interface SnapSettings {
  enabled: boolean;
  endpoint: boolean;
  midpoint: boolean;
  center: boolean;
  quadrant: boolean;
  intersection: boolean;
  grid: boolean;
  gridSpacing: number;
}

export interface SnapResult {
  point: Point2D;
  type: SnapType;
  entityId?: string;
}

export type MaterialId = 'steel_1045' | 'al_6061' | 'brass_c360' | 'ss_304';

export interface EngineeringMaterial {
  id: MaterialId;
  name: string;
  code: string;
  densityGcm3: number; // g/cm³
  yieldStrengthMPa: number;
  youngsModulusGPa: number;
  poissonsRatio: number;
  thermalExpansion: number; // µm/m·K
  machinability: string;
}

export interface BomItem {
  itemNo: number;
  partNumber: string;
  description: string;
  material: string;
  quantity: number;
  unitMassKg: number;
  notes: string;
}

export interface TitleBlockData {
  partName: string;
  drawingNumber: string;
  revision: string;
  drawnBy: string;
  checkedBy: string;
  date: string;
  scale: string;
  materialName: string;
  finish: string;
  generalTolerance: string;
  units: 'mm';
  projectionStandard: 'ISO_FIRST_ANGLE' | 'ANSI_THIRD_ANGLE';
  sheetSize: 'A3' | 'A4';
}

export interface SpurGearParams {
  module: number;        // m (mm)
  teeth: number;         // Z
  pressureAngleDeg: number; // alpha (deg), typically 20 or 14.5 or 25
  boreDiameter: number;  // mm
  keywayWidth: number;   // mm
  keywayDepth: number;   // mm
  hubDiameter: number;   // mm
  faceWidth: number;     // mm
  centerX: number;
  centerY: number;
}

export interface BoltFlangeParams {
  outerDiameter: number;
  boreDiameter: number;
  boltCircleDiameter: number;
  boltCount: number;
  boltHoleDiameter: number;
  thickness: number;
  bossDiameter: number;
  startAngleDeg: number;
  centerX: number;
  centerY: number;
}

export interface SectionProperties {
  netAreaMm2: number;
  grossAreaMm2: number;
  holeAreaMm2: number;
  perimeterMm: number;
  centroidX: number;
  centroidY: number;
  ixMm4: number;
  iyMm4: number;
  jPolarMm4: number;
  sectionModulusSxMm3: number;
  sectionModulusSyMm3: number;
  radiusOfGyrationRxMm: number;
  radiusOfGyrationRyMm: number;
  boundingBox: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
  volumeCm3: number;
  massKg: number;
}

export interface CameraState {
  offsetX: number;
  offsetY: number;
  zoom: number; // pixels per mm
}

export interface SamplePartPreset {
  id: string;
  name: string;
  partNumber: string;
  category: string;
  thicknessMm: number;
  materialId: MaterialId;
  description: string;
  gearMeta?: SpurGearParams;
  entities: CadEntity[];
  bom: BomItem[];
  titleBlock: Partial<TitleBlockData>;
}
