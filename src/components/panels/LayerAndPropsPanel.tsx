import React from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Layers,
  Sliders,
  Box,
  Trash2,
} from 'lucide-react';
import type {
  CadEntity,
  CadLayer,
  GdtSymbol,
  LayerId,
  MaterialCondition,
  MaterialId,
  SectionProperties,
} from '../../types/cad';
import { ENGINEERING_MATERIALS, radToDeg, degToRad } from '../../engine/geometryMath';

interface LayerAndPropsPanelProps {
  layers: CadLayer[];
  activeLayerId: LayerId;
  onSelectActiveLayer: (id: LayerId) => void;
  onToggleLayerVisible: (id: LayerId) => void;
  onToggleLayerLock: (id: LayerId) => void;
  entities: CadEntity[];
  selectedEntity: CadEntity | null;
  onUpdateEntity: (updated: CadEntity) => void;
  onDeleteEntity: (id: string) => void;
  materialId: MaterialId;
  onChangeMaterial: (id: MaterialId) => void;
  thicknessMm: number;
  onChangeThickness: (mm: number) => void;
  sectionProps: SectionProperties;
}

const GDT_OPTIONS: Array<{ value: GdtSymbol; label: string }> = [
  { value: 'position', label: '⌖ True Position' },
  { value: 'concentricity', label: '◎ Concentricity' },
  { value: 'perpendicularity', label: '⊥ Perpendicularity' },
  { value: 'parallelism', label: '∥ Parallelism' },
  { value: 'flatness', label: '⏥ Flatness' },
  { value: 'circularity', label: '○ Circularity' },
  { value: 'cylindricity', label: '⌭ Cylindricity' },
  { value: 'runout', label: '↗ Circular Runout' },
  { value: 'profile_surface', label: '⌓ Profile of Surface' },
];

export const LayerAndPropsPanel: React.FC<LayerAndPropsPanelProps> = ({
  layers,
  activeLayerId,
  onSelectActiveLayer,
  onToggleLayerVisible,
  onToggleLayerLock,
  entities,
  selectedEntity,
  onUpdateEntity,
  onDeleteEntity,
  materialId,
  onChangeMaterial,
  thicknessMm,
  onChangeThickness,
  sectionProps,
}) => {
  const material = ENGINEERING_MATERIALS[materialId];

  const countByLayer = (id: LayerId) => entities.filter((e) => e.layerId === id).length;

  const numField = (
    label: string,
    value: number,
    onChange: (v: number) => void,
    unit = 'mm',
    step = 0.5
  ) => (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] text-slate-400">{label}</span>
      <div className="flex items-center bg-[#0B0E14] border border-[#232C3D] focus-within:border-cyan-500/60 rounded px-2 py-1">
        <input
          type="number"
          step={step}
          value={Number(value.toFixed(3))}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            if (Number.isFinite(parsed)) onChange(parsed);
          }}
          className="w-full bg-transparent font-mono tabular-nums text-xs text-slate-100 focus:outline-none"
        />
        {unit && <span className="text-[10px] font-mono text-slate-500 ml-1">{unit}</span>}
      </div>
    </label>
  );

  return (
    <aside className="w-[300px] bg-[#111620] border-l border-[#232C3D] flex flex-col shrink-0 overflow-y-auto select-none">
      {/* SECTION 1: LAYER MANAGER */}
      <div className="p-3.5 border-b border-[#232C3D]">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>CAD Layers</span>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {entities.length} entities
          </span>
        </div>

        <div className="space-y-1">
          {layers.map((layer) => {
            const isActive = layer.id === activeLayerId;
            const count = countByLayer(layer.id);
            return (
              <div
                key={layer.id}
                className={`flex items-center justify-between px-2 py-1.5 rounded border transition-colors ${
                  isActive
                    ? 'bg-cyan-500/10 border-cyan-500/40'
                    : 'bg-[#0D121B] border-transparent hover:border-[#232C3D]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectActiveLayer(layer.id)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className="w-4 h-0.5 shrink-0 block"
                    style={{
                      backgroundColor: layer.lineType === 'continuous' ? layer.color : 'transparent',
                      borderTop:
                        layer.lineType === 'dashed'
                          ? `2px dashed ${layer.color}`
                          : layer.lineType === 'center'
                          ? `2px dotted ${layer.color}`
                          : undefined,
                    }}
                  />
                  <span
                    className={`text-xs font-mono truncate ${
                      isActive ? 'text-cyan-200 font-medium' : 'text-slate-300'
                    }`}
                  >
                    {layer.name}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-500 ml-auto pr-1">
                    {count}
                  </span>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`${layer.visible ? 'Hide' : 'Show'} layer ${layer.name}`}
                    onClick={() => onToggleLayerVisible(layer.id)}
                    className={`p-1 rounded hover:bg-[#1E2738] cursor-pointer ${
                      layer.visible ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label={`${layer.locked ? 'Unlock' : 'Lock'} layer ${layer.name}`}
                    onClick={() => onToggleLayerLock(layer.id)}
                    className={`p-1 rounded hover:bg-[#1E2738] cursor-pointer ${
                      layer.locked ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  >
                    {layer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: MATERIAL & MASS PROPERTIES */}
      <div className="p-3.5 border-b border-[#232C3D]">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 mb-2.5">
          <Box className="w-3.5 h-3.5 text-amber-400" />
          <span>Material &amp; Extrusion</span>
        </div>

        <div className="space-y-2.5">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-slate-400">Engineering Alloy</span>
            <select
              aria-label="Engineering Material"
              value={materialId}
              onChange={(e) => onChangeMaterial(e.target.value as MaterialId)}
              className="bg-[#0B0E14] border border-[#232C3D] focus:border-cyan-500/60 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none cursor-pointer"
            >
              {Object.values(ENGINEERING_MATERIALS).map((m) => (
                <option key={m.id} value={m.id} className="bg-[#111620]">
                  {m.code} — {m.name}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            {numField(
              'Extrusion Depth',
              thicknessMm,
              (v) => onChangeThickness(Math.max(1, Math.min(500, v))),
              'mm',
              1
            )}
            <div className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-400">Density</span>
              <div className="bg-[#0D121B] border border-[#1E2738] rounded px-2 py-1 font-mono tabular-nums text-xs text-slate-300">
                {material.densityGcm3.toFixed(2)}{' '}
                <span className="text-[10px] text-slate-500">g/cm³</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
            <div className="bg-[#0D121B] border border-[#1E2738] rounded p-2">
              <div className="text-[10px] text-slate-400">Net Area</div>
              <div className="font-mono tabular-nums font-semibold text-slate-100 mt-0.5">
                {sectionProps.netAreaMm2.toFixed(1)}{' '}
                <span className="text-[10px] font-normal text-slate-500">mm²</span>
              </div>
            </div>
            <div className="bg-[#0D121B] border border-[#1E2738] rounded p-2">
              <div className="text-[10px] text-slate-400">Part Mass</div>
              <div className="font-mono tabular-nums font-semibold text-cyan-300 mt-0.5">
                {sectionProps.massKg.toFixed(3)}{' '}
                <span className="text-[10px] font-normal text-slate-500">kg</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: ENTITY GEOMETRY INSPECTOR */}
      <div className="p-3.5 flex-1">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Sliders className="w-3.5 h-3.5 text-sky-400" />
            <span>Entity Properties</span>
          </div>
          {selectedEntity && (
            <button
              type="button"
              aria-label="Delete selected entity"
              onClick={() => onDeleteEntity(selectedEntity.id)}
              className="text-rose-400 hover:text-rose-300 p-1 rounded hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {!selectedEntity ? (
          <div className="text-xs text-slate-400 bg-[#0D121B] border border-[#1E2738] rounded p-3 leading-relaxed">
            Click any geometry, dimension, GD&amp;T frame, or balloon in the viewport to inspect and
            edit its exact parametric coordinates.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-[#1E2738]">
              <span className="font-medium text-slate-200 capitalize">{selectedEntity.type}</span>
              <span className="font-mono text-[11px] text-slate-400 truncate max-w-[160px]">
                {selectedEntity.name ?? selectedEntity.id}
              </span>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-400">Assigned Layer</span>
              <select
                value={selectedEntity.layerId}
                onChange={(e) =>
                  onUpdateEntity({ ...selectedEntity, layerId: e.target.value as LayerId })
                }
                className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 text-xs font-mono text-slate-200 focus:outline-none cursor-pointer"
              >
                {layers.map((l) => (
                  <option key={l.id} value={l.id} className="bg-[#111620]">
                    {l.name}
                  </option>
                ))}
              </select>
            </label>

            {selectedEntity.type === 'line' && (
              <div className="grid grid-cols-2 gap-2">
                {numField('Start X1', selectedEntity.x1, (x1) =>
                  onUpdateEntity({ ...selectedEntity, x1 })
                )}
                {numField('Start Y1', selectedEntity.y1, (y1) =>
                  onUpdateEntity({ ...selectedEntity, y1 })
                )}
                {numField('End X2', selectedEntity.x2, (x2) =>
                  onUpdateEntity({ ...selectedEntity, x2 })
                )}
                {numField('End Y2', selectedEntity.y2, (y2) =>
                  onUpdateEntity({ ...selectedEntity, y2 })
                )}
              </div>
            )}

            {selectedEntity.type === 'circle' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  {numField('Center X', selectedEntity.cx, (cx) =>
                    onUpdateEntity({ ...selectedEntity, cx })
                  )}
                  {numField('Center Y', selectedEntity.cy, (cy) =>
                    onUpdateEntity({ ...selectedEntity, cy })
                  )}
                  {numField('Radius R', selectedEntity.r, (r) =>
                    onUpdateEntity({ ...selectedEntity, r: Math.max(0.5, r) })
                  )}
                  {numField('Diameter Ø', selectedEntity.r * 2, (d) =>
                    onUpdateEntity({ ...selectedEntity, r: Math.max(0.5, d / 2) })
                  )}
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-300 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedEntity.isHole)}
                    onChange={(e) =>
                      onUpdateEntity({ ...selectedEntity, isHole: e.target.checked })
                    }
                    className="rounded accent-cyan-500"
                  />
                  <span>Subtract as Through-Hole in Mass/Inertia</span>
                </label>
              </div>
            )}

            {selectedEntity.type === 'rect' && (
              <div className="grid grid-cols-2 gap-2">
                {numField('Origin X', selectedEntity.x, (x) =>
                  onUpdateEntity({ ...selectedEntity, x })
                )}
                {numField('Origin Y', selectedEntity.y, (y) =>
                  onUpdateEntity({ ...selectedEntity, y })
                )}
                {numField('Width', selectedEntity.width, (width) =>
                  onUpdateEntity({ ...selectedEntity, width: Math.max(1, width) })
                )}
                {numField('Height', selectedEntity.height, (height) =>
                  onUpdateEntity({ ...selectedEntity, height: Math.max(1, height) })
                )}
              </div>
            )}

            {selectedEntity.type === 'arc' && (
              <div className="grid grid-cols-2 gap-2">
                {numField('Center X', selectedEntity.cx, (cx) =>
                  onUpdateEntity({ ...selectedEntity, cx })
                )}
                {numField('Center Y', selectedEntity.cy, (cy) =>
                  onUpdateEntity({ ...selectedEntity, cy })
                )}
                {numField('Radius R', selectedEntity.r, (r) =>
                  onUpdateEntity({ ...selectedEntity, r: Math.max(0.5, r) })
                )}
                {numField(
                  'Start Angle',
                  radToDeg(selectedEntity.startAngle),
                  (deg) => onUpdateEntity({ ...selectedEntity, startAngle: degToRad(deg) }),
                  '°',
                  5
                )}
                {numField(
                  'End Angle',
                  radToDeg(selectedEntity.endAngle),
                  (deg) => onUpdateEntity({ ...selectedEntity, endAngle: degToRad(deg) }),
                  '°',
                  5
                )}
              </div>
            )}

            {selectedEntity.type === 'polyline' && (
              <div className="space-y-2 text-xs">
                <div className="bg-[#0D121B] border border-[#1E2738] rounded p-2 font-mono tabular-nums text-slate-300">
                  Vertices: {selectedEntity.points.length} ·{' '}
                  {selectedEntity.closed ? 'Closed Contour' : 'Open Path'}
                </div>
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedEntity.closed}
                    onChange={(e) =>
                      onUpdateEntity({ ...selectedEntity, closed: e.target.checked })
                    }
                    className="rounded accent-cyan-500"
                  />
                  <span>Closed Contour</span>
                </label>
              </div>
            )}

            {selectedEntity.type === 'dimension' && (
              <div className="space-y-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Override Label</span>
                  <input
                    type="text"
                    value={selectedEntity.overrideText ?? selectedEntity.value.toFixed(2)}
                    onChange={(e) =>
                      onUpdateEntity({ ...selectedEntity, overrideText: e.target.value })
                    }
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                  />
                </label>
                {numField('Offset Distance', selectedEntity.offset, (offset) =>
                  onUpdateEntity({ ...selectedEntity, offset })
                )}
              </div>
            )}

            {selectedEntity.type === 'gdt' && (
              <div className="space-y-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Geometric Characteristic</span>
                  <select
                    value={selectedEntity.symbol}
                    onChange={(e) =>
                      onUpdateEntity({ ...selectedEntity, symbol: e.target.value as GdtSymbol })
                    }
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 text-xs text-slate-100 focus:outline-none"
                  >
                    {GDT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-[#111620]">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  {numField(
                    'Tolerance',
                    selectedEntity.tolerance,
                    (tolerance) =>
                      onUpdateEntity({ ...selectedEntity, tolerance: Math.max(0.001, tolerance) }),
                    'mm',
                    0.01
                  )}
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-slate-400">Modifier</span>
                    <select
                      value={selectedEntity.materialCondition}
                      onChange={(e) =>
                        onUpdateEntity({
                          ...selectedEntity,
                          materialCondition: e.target.value as MaterialCondition,
                        })
                      }
                      className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 text-xs font-mono text-slate-100 focus:outline-none"
                    >
                      <option value="NONE" className="bg-[#111620]">RFS (None)</option>
                      <option value="MMC" className="bg-[#111620]">Ⓜ MMC</option>
                      <option value="LMC" className="bg-[#111620]">Ⓛ LMC</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-slate-400">Datum 1</span>
                    <input
                      type="text"
                      maxLength={2}
                      value={selectedEntity.datumPrimary}
                      onChange={(e) =>
                        onUpdateEntity({ ...selectedEntity, datumPrimary: e.target.value.toUpperCase() })
                      }
                      className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 font-mono text-xs text-slate-100 text-center focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-slate-400">Datum 2</span>
                    <input
                      type="text"
                      maxLength={2}
                      value={selectedEntity.datumSecondary ?? ''}
                      onChange={(e) =>
                        onUpdateEntity({
                          ...selectedEntity,
                          datumSecondary: e.target.value.toUpperCase() || undefined,
                        })
                      }
                      className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 font-mono text-xs text-slate-100 text-center focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-slate-400">Datum 3</span>
                    <input
                      type="text"
                      maxLength={2}
                      value={selectedEntity.datumTertiary ?? ''}
                      onChange={(e) =>
                        onUpdateEntity({
                          ...selectedEntity,
                          datumTertiary: e.target.value.toUpperCase() || undefined,
                        })
                      }
                      className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 font-mono text-xs text-slate-100 text-center focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            )}

            {selectedEntity.type === 'balloon' && (
              <div className="grid grid-cols-2 gap-2">
                {numField(
                  'Item No.',
                  selectedEntity.itemNumber,
                  (itemNumber) =>
                    onUpdateEntity({ ...selectedEntity, itemNumber: Math.max(1, Math.round(itemNumber)) }),
                  '',
                  1
                )}
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Callout Note</span>
                  <input
                    type="text"
                    value={selectedEntity.label ?? ''}
                    onChange={(e) =>
                      onUpdateEntity({ ...selectedEntity, label: e.target.value })
                    }
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 text-xs text-slate-100 focus:outline-none"
                  />
                </label>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
