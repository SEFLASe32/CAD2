import React, { useMemo, useState } from 'react';
import { Cog, Gauge, Scale, ArrowUpRight } from 'lucide-react';
import type {
  MaterialId,
  SectionProperties,
  SpurGearParams,
} from '../../types/cad';
import { ENGINEERING_MATERIALS } from '../../engine/geometryMath';
import { calculateSpurGearSpecs } from '../../engine/parametricGenerators';
import {
  ISO_FIT_PRESETS,
  calculateIso286Fit,
  type IsoFitDesignation,
} from '../../engine/toleranceMath';

interface FormulaInspectorProps {
  sectionProps: SectionProperties;
  materialId: MaterialId;
  onChangeMaterial: (id: MaterialId) => void;
  thicknessMm: number;
  onChangeThickness: (mm: number) => void;
  gearParams: SpurGearParams;
  onApplyGearToSketch: (params: SpurGearParams) => void;
}

export const FormulaInspector: React.FC<FormulaInspectorProps> = ({
  sectionProps,
  materialId,
  onChangeMaterial,
  thicknessMm,
  onChangeThickness,
  gearParams,
  onApplyGearToSketch,
}) => {
  const material = ENGINEERING_MATERIALS[materialId];

  // Local interactive ISO 286 Limits & Fits state
  const [nominalDiameter, setNominalDiameter] = useState<number>(25);
  const [fitDesignation, setFitDesignation] = useState<IsoFitDesignation>('H7/g6');

  // Local editable Spur Gear calculator synced from active gear params
  const [localGear, setLocalGear] = useState<SpurGearParams>(gearParams);

  const gearSpecs = useMemo(() => calculateSpurGearSpecs(localGear), [localGear]);
  const isoFit = useMemo(
    () => calculateIso286Fit(nominalDiameter, fitDesignation),
    [nominalDiameter, fitDesignation]
  );

  // Visual SVG scaling for the ISO 286 Tolerance Zone diagram
  const tolDiagram = useMemo(() => {
    const allVals = [
      0,
      isoFit.holeUpperUm,
      isoFit.holeLowerUm,
      isoFit.shaftUpperUm,
      isoFit.shaftLowerUm,
    ];
    const maxV = Math.max(40, ...allVals) + 12;
    const minV = Math.min(-40, ...allVals) - 12;
    const span = maxV - minV;
    const h = 190;
    const mapY = (um: number) => 16 + ((maxV - um) / span) * (h - 32);
    return { mapY, h, zeroY: mapY(0) };
  }, [isoFit]);

  const fitCategoryTone =
    isoFit.fitCategory === 'Clearance Fit'
      ? 'text-emerald-400'
      : isoFit.fitCategory === 'Transition Fit'
      ? 'text-amber-400'
      : 'text-rose-400';

  return (
    <div className="flex-1 bg-[#0B0E14] overflow-y-auto p-6">
      <div className="max-w-[1320px] mx-auto space-y-6">
        {/* Page Heading */}
        <div className="flex items-end justify-between border-b border-[#232C3D] pb-4 flex-wrap gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-100">
              Engineering Formulas &amp; ISO 286 Tolerance Studio
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Live cross-sectional mechanics computed from active sketch geometry · AGMA/ISO 53 involute gear kinematics · ISO 286-2 shaft/hole limits and fits
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Alloy:</span>
              <select
                value={materialId}
                onChange={(e) => onChangeMaterial(e.target.value as MaterialId)}
                className="bg-[#111620] border border-[#232C3D] rounded px-2.5 py-1.5 text-slate-100 font-medium focus:outline-none focus:border-cyan-500/60"
              >
                {Object.values(ENGINEERING_MATERIALS).map((m) => (
                  <option key={m.id} value={m.id} className="bg-[#111620]">
                    {m.code} ({m.densityGcm3} g/cm³)
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Depth:</span>
              <div className="flex items-center bg-[#111620] border border-[#232C3D] rounded px-2 py-1">
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={thicknessMm}
                  onChange={(e) => onChangeThickness(Math.max(1, Number(e.target.value) || 1))}
                  className="w-14 bg-transparent font-mono tabular-nums text-xs text-slate-100 focus:outline-none text-right"
                />
                <span className="text-[11px] font-mono text-slate-500 ml-1">mm</span>
              </div>
            </label>
          </div>
        </div>

        {/* SECTION 1: LIVE CROSS-SECTIONAL MECHANICS */}
        <section className="bg-[#111620] border border-[#232C3D] rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                1. Cross-Sectional Mechanics &amp; Mass Properties
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {material.name} · σy = {material.yieldStrengthMPa} MPa · E = {material.youngsModulusGPa} GPa
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div className="bg-[#0B0E14] border border-[#1E2738] rounded p-3.5">
              <div className="text-[11px] text-slate-400">Net Cross-Section Area</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-2xl font-mono tabular-nums font-semibold text-slate-100">
                  {sectionProps.netAreaMm2.toFixed(1)}
                </span>
                <span className="text-xs font-mono text-slate-500">mm²</span>
              </div>
              <div className="mt-1.5 text-[11px] font-mono text-slate-500">
                A = A_gross ({sectionProps.grossAreaMm2.toFixed(0)}) − A_holes ({sectionProps.holeAreaMm2.toFixed(0)})
              </div>
            </div>

            <div className="bg-[#0B0E14] border border-[#1E2738] rounded p-3.5">
              <div className="text-[11px] text-slate-400">Calculated Part Mass</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-2xl font-mono tabular-nums font-semibold text-cyan-300">
                  {sectionProps.massKg.toFixed(4)}
                </span>
                <span className="text-xs font-mono text-slate-500">kg</span>
              </div>
              <div className="mt-1.5 text-[11px] font-mono text-slate-500">
                m = ρ·V = {material.densityGcm3} × {sectionProps.volumeCm3.toFixed(2)} cm³
              </div>
            </div>

            <div className="bg-[#0B0E14] border border-[#1E2738] rounded p-3.5">
              <div className="text-[11px] text-slate-400">Bending Inertia Ix (Horizontal)</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-2xl font-mono tabular-nums font-semibold text-slate-100">
                  {(sectionProps.ixMm4 / 1e4).toFixed(2)}
                </span>
                <span className="text-xs font-mono text-slate-500">×10⁴ mm⁴</span>
              </div>
              <div className="mt-1.5 text-[11px] font-mono text-slate-500">
                Sx = {sectionProps.sectionModulusSxMm3.toFixed(0)} mm³ · rx = {sectionProps.radiusOfGyrationRxMm.toFixed(2)} mm
              </div>
            </div>

            <div className="bg-[#0B0E14] border border-[#1E2738] rounded p-3.5">
              <div className="text-[11px] text-slate-400">Bending Inertia Iy (Vertical)</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-2xl font-mono tabular-nums font-semibold text-slate-100">
                  {(sectionProps.iyMm4 / 1e4).toFixed(2)}
                </span>
                <span className="text-xs font-mono text-slate-500">×10⁴ mm⁴</span>
              </div>
              <div className="mt-1.5 text-[11px] font-mono text-slate-500">
                Sy = {sectionProps.sectionModulusSyMm3.toFixed(0)} mm³ · ry = {sectionProps.radiusOfGyrationRyMm.toFixed(2)} mm
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
            <div className="bg-[#0D121B] border border-[#1E2738] rounded px-3.5 py-2.5 flex justify-between">
              <span className="text-slate-400">Centroid (Cx, Cy)</span>
              <span className="text-slate-200">
                ({sectionProps.centroidX.toFixed(2)}, {(-sectionProps.centroidY).toFixed(2)}) mm
              </span>
            </div>
            <div className="bg-[#0D121B] border border-[#1E2738] rounded px-3.5 py-2.5 flex justify-between">
              <span className="text-slate-400">Polar Moment J = Ix + Iy</span>
              <span className="text-slate-200">{(sectionProps.jPolarMm4 / 1e4).toFixed(2)} ×10⁴ mm⁴</span>
            </div>
            <div className="bg-[#0D121B] border border-[#1E2738] rounded px-3.5 py-2.5 flex justify-between">
              <span className="text-slate-400">Bounding Envelope</span>
              <span className="text-slate-200">
                {sectionProps.boundingBox.width.toFixed(1)} × {sectionProps.boundingBox.height.toFixed(1)} × {thicknessMm} mm
              </span>
            </div>
          </div>
        </section>

        {/* SECTION 2 & 3 TWO-COLUMN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* LEFT 7 COLS: ISO 286 SHAFT/HOLE LIMITS & FITS CALCULATOR */}
          <section className="lg:col-span-7 bg-[#111620] border border-[#232C3D] rounded-lg p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-slate-100">
                  2. ISO 286-2 Shaft &amp; Hole Limits and Fits
                </h2>
              </div>
              <span className={`text-xs font-mono font-semibold ${fitCategoryTone}`}>
                {isoFit.fitCategory}
              </span>
            </div>

            {/* Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Nominal Basic Size Ø (1 – 500 mm)</span>
                <div className="flex items-center bg-[#0B0E14] border border-[#232C3D] focus-within:border-cyan-500/60 rounded px-3 py-1.5">
                  <span className="font-mono text-xs text-slate-500 mr-1.5">Ø</span>
                  <input
                    aria-label="ISO 286 Nominal Diameter"
                    type="number"
                    min={1}
                    max={500}
                    step={1}
                    value={nominalDiameter}
                    onChange={(e) =>
                      setNominalDiameter(Math.max(1, Math.min(500, Number(e.target.value) || 1)))
                    }
                    className="w-full bg-transparent font-mono tabular-nums text-sm font-semibold text-slate-100 focus:outline-none"
                  />
                  <span className="text-xs font-mono text-slate-500 ml-1">mm</span>
                </div>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">ISO Fit Designation (Hole-Basis)</span>
                <select
                  aria-label="ISO Fit Designation"
                  value={fitDesignation}
                  onChange={(e) => setFitDesignation(e.target.value as IsoFitDesignation)}
                  className="bg-[#0B0E14] border border-[#232C3D] focus:border-cyan-500/60 rounded px-3 py-1.5 text-sm font-mono font-semibold text-cyan-300 focus:outline-none cursor-pointer"
                >
                  {ISO_FIT_PRESETS.map((p) => (
                    <option key={p.designation} value={p.designation} className="bg-[#111620] text-slate-100">
                      {p.designation} — {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Quick Standard Fit Selector Buttons */}
            <div className="flex items-center gap-1.5 flex-wrap mb-4">
              {(['H7/g6', 'H7/h6', 'H7/k6', 'H7/p6'] as IsoFitDesignation[]).map((des) => (
                <button
                  key={des}
                  type="button"
                  onClick={() => setFitDesignation(des)}
                  className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer transition-colors border ${
                    fitDesignation === des
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 font-semibold'
                      : 'bg-[#0B0E14] text-slate-400 border-[#232C3D] hover:text-slate-200'
                  }`}
                >
                  {des}
                </button>
              ))}
              <span className="text-[11px] text-slate-400 ml-auto font-mono">
                Band: {isoFit.diameterBandLabel}
              </span>
            </div>

            {/* Tolerance Zone SVG Diagram + Numeric Table */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1">
              <div className="md:col-span-5 bg-[#0B0E14] border border-[#1E2738] rounded p-3 flex flex-col justify-between">
                <div className="text-[11px] font-medium text-slate-400 mb-1">
                  Tolerance Zone Diagram (µm)
                </div>
                <svg
                  viewBox={`0 0 240 ${tolDiagram.h}`}
                  className="w-full h-[190px]"
                  aria-label="ISO 286 Tolerance Zone Visual Diagram"
                >
                  {/* Zero Basic Size Line */}
                  <line
                    x1="12"
                    y1={tolDiagram.zeroY}
                    x2="228"
                    y2={tolDiagram.zeroY}
                    stroke="#64748B"
                    strokeWidth="1.2"
                    strokeDasharray="4,3"
                  />
                  <text
                    x="14"
                    y={tolDiagram.zeroY - 4}
                    fontFamily="IBM Plex Mono, monospace"
                    fontSize="9"
                    fill="#94A3B8"
                  >
                    0 (Ø{isoFit.nominalMm})
                  </text>

                  {/* HOLE H7 Zone */}
                  {(() => {
                    const yTop = tolDiagram.mapY(isoFit.holeUpperUm);
                    const yBot = tolDiagram.mapY(isoFit.holeLowerUm);
                    const rectH = Math.max(4, yBot - yTop);
                    return (
                      <g>
                        <rect
                          x="56"
                          y={yTop}
                          width="52"
                          height={rectH}
                          fill="rgba(56, 189, 248, 0.25)"
                          stroke="#38BDF8"
                          strokeWidth="1.5"
                        />
                        <text
                          x="82"
                          y={yTop + rectH / 2 + 3}
                          textAnchor="middle"
                          fontFamily="IBM Plex Mono, monospace"
                          fontSize="10"
                          fontWeight="600"
                          fill="#7DD3FC"
                        >
                          H7
                        </text>
                        <text
                          x="82"
                          y={yTop - 4}
                          textAnchor="middle"
                          fontFamily="IBM Plex Mono, monospace"
                          fontSize="8.5"
                          fill="#38BDF8"
                        >
                          +{isoFit.holeUpperUm}µm
                        </text>
                      </g>
                    );
                  })()}

                  {/* SHAFT Zone */}
                  {(() => {
                    const yTop = tolDiagram.mapY(isoFit.shaftUpperUm);
                    const yBot = tolDiagram.mapY(isoFit.shaftLowerUm);
                    const rectH = Math.max(4, yBot - yTop);
                    const strokeColor =
                      isoFit.fitCategory === 'Clearance Fit'
                        ? '#10B981'
                        : isoFit.fitCategory === 'Transition Fit'
                        ? '#F59E0B'
                        : '#F43F5E';
                    const fillColor =
                      isoFit.fitCategory === 'Clearance Fit'
                        ? 'rgba(16, 185, 129, 0.25)'
                        : isoFit.fitCategory === 'Transition Fit'
                        ? 'rgba(245, 158, 11, 0.25)'
                        : 'rgba(244, 63, 94, 0.25)';
                    return (
                      <g>
                        <rect
                          x="136"
                          y={yTop}
                          width="52"
                          height={rectH}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth="1.5"
                        />
                        <text
                          x="162"
                          y={yTop + rectH / 2 + 3}
                          textAnchor="middle"
                          fontFamily="IBM Plex Mono, monospace"
                          fontSize="10"
                          fontWeight="600"
                          fill="#F8FAFC"
                        >
                          {isoFit.preset.shaftZone}
                        </text>
                        <rect
                          x="141"
                          y={yTop - 13}
                          width="42"
                          height="11"
                          rx="2"
                          fill="#0B0E14"
                        />
                        <text
                          x="162"
                          y={yTop - 4.5}
                          textAnchor="middle"
                          fontFamily="IBM Plex Mono, monospace"
                          fontSize="8.5"
                          fill={strokeColor}
                        >
                          {isoFit.shaftUpperUm >= 0 ? `+${isoFit.shaftUpperUm}` : isoFit.shaftUpperUm}µm
                        </text>
                        <text
                          x="162"
                          y={yBot + 11}
                          textAnchor="middle"
                          fontFamily="IBM Plex Mono, monospace"
                          fontSize="8.5"
                          fill={strokeColor}
                        >
                          {isoFit.shaftLowerUm >= 0 ? `+${isoFit.shaftLowerUm}` : isoFit.shaftLowerUm}µm
                        </text>
                      </g>
                    );
                  })()}
                </svg>
                <p className="text-[11px] text-slate-400 leading-snug mt-1">
                  {isoFit.preset.application}
                </p>
              </div>

              <div className="md:col-span-7 space-y-2.5 text-xs font-mono tabular-nums">
                <div className="bg-[#0B0E14] border border-[#1E2738] rounded p-3">
                  <div className="text-[11px] font-sans font-semibold text-sky-400 mb-1.5">
                    Hole Limits — Ø{isoFit.nominalMm} H7
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Upper Limit (Max)</span>
                      <span className="text-slate-100 font-semibold">{isoFit.holeMaxMm.toFixed(4)} mm</span>
                      <span className="text-slate-500 text-[10px] ml-1">(+{isoFit.holeUpperUm} µm)</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Lower Limit (Min)</span>
                      <span className="text-slate-100 font-semibold">{isoFit.holeMinMm.toFixed(4)} mm</span>
                      <span className="text-slate-500 text-[10px] ml-1">(0 µm)</span>
                    </div>
                  </div>
                </div>

                <div className="bg-[#0B0E14] border border-[#1E2738] rounded p-3">
                  <div className="text-[11px] font-sans font-semibold text-amber-400 mb-1.5">
                    Shaft Limits — Ø{isoFit.nominalMm} {isoFit.preset.shaftZone}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Upper Limit (Max)</span>
                      <span className="text-slate-100 font-semibold">{isoFit.shaftMaxMm.toFixed(4)} mm</span>
                      <span className="text-slate-500 text-[10px] ml-1">
                        ({isoFit.shaftUpperUm >= 0 ? `+${isoFit.shaftUpperUm}` : isoFit.shaftUpperUm} µm)
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Lower Limit (Min)</span>
                      <span className="text-slate-100 font-semibold">{isoFit.shaftMinMm.toFixed(4)} mm</span>
                      <span className="text-slate-500 text-[10px] ml-1">
                        ({isoFit.shaftLowerUm >= 0 ? `+${isoFit.shaftLowerUm}` : isoFit.shaftLowerUm} µm)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-[#0D121B] border border-[#1E2738] rounded p-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Max Clearance (ES − ei)</span>
                    <span className={isoFit.maxClearanceUm >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                      {isoFit.maxClearanceUm >= 0 ? `+${isoFit.maxClearanceUm}` : isoFit.maxClearanceUm} µm ({isoFit.maxClearanceMm.toFixed(4)} mm)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Min Clearance (EI − es)</span>
                    <span className={isoFit.minClearanceUm >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                      {isoFit.minClearanceUm >= 0 ? `+${isoFit.minClearanceUm}` : isoFit.minClearanceUm} µm ({isoFit.minClearanceMm.toFixed(4)} mm)
                    </span>
                  </div>
                  {isoFit.maxInterferenceUm > 0 && (
                    <div className="flex justify-between pt-1 border-t border-[#1E2738]">
                      <span className="text-slate-400">Max Interference (es − EI)</span>
                      <span className="text-rose-400 font-semibold">
                        {isoFit.maxInterferenceUm} µm ({(isoFit.maxInterferenceUm / 1000).toFixed(4)} mm)
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT 5 COLS: SPUR GEAR EQUATIONS & PARAMETRIC SYNC */}
          <section className="lg:col-span-5 bg-[#111620] border border-[#232C3D] rounded-lg p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Cog className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-semibold text-slate-100">
                  3. Involute Spur Gear Equations
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onApplyGearToSketch(localGear)}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-xs cursor-pointer transition-colors"
              >
                <span>Generate to Sketcher</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-4">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Module (m)</span>
                <input
                  type="number"
                  step={0.5}
                  min={0.5}
                  max={12}
                  value={localGear.module}
                  onChange={(e) =>
                    setLocalGear({ ...localGear, module: Math.max(0.5, Number(e.target.value) || 1) })
                  }
                  className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Teeth (Z)</span>
                <input
                  type="number"
                  step={1}
                  min={8}
                  max={80}
                  value={localGear.teeth}
                  onChange={(e) =>
                    setLocalGear({ ...localGear, teeth: Math.max(8, Math.min(80, Math.round(Number(e.target.value) || 12))) })
                  }
                  className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Pressure α (°)</span>
                <select
                  value={localGear.pressureAngleDeg}
                  onChange={(e) =>
                    setLocalGear({ ...localGear, pressureAngleDeg: Number(e.target.value) })
                  }
                  className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 font-mono text-xs text-slate-100 focus:outline-none"
                >
                  <option value={14.5} className="bg-[#111620]">14.5°</option>
                  <option value={20} className="bg-[#111620]">20.0°</option>
                  <option value={25} className="bg-[#111620]">25.0°</option>
                </select>
              </label>
            </div>

            <div className="space-y-1.5 text-xs font-mono tabular-nums flex-1">
              {[
                { label: 'Pitch Diameter', eq: 'd = m · Z', val: `${gearSpecs.pitchDiameter.toFixed(2)} mm` },
                { label: 'Outside (Tip) Diameter', eq: 'da = d + 2m', val: `${gearSpecs.outsideDiameter.toFixed(2)} mm` },
                { label: 'Root Diameter', eq: 'df = d − 2.5m', val: `${gearSpecs.rootDiameter.toFixed(2)} mm` },
                { label: 'Base Circle Diameter', eq: 'db = d · cos(α)', val: `${gearSpecs.baseDiameter.toFixed(2)} mm` },
                { label: 'Addendum / Dedendum', eq: 'ha = m / hf = 1.25m', val: `${gearSpecs.addendum.toFixed(2)} / ${gearSpecs.dedendum.toFixed(2)} mm` },
                { label: 'Whole Tooth Depth', eq: 'h = 2.25m', val: `${gearSpecs.wholeDepth.toFixed(2)} mm` },
                { label: 'Circular Pitch', eq: 'p = π · m', val: `${gearSpecs.circularPitch.toFixed(3)} mm` },
                { label: 'Tooth Thickness (Pitch)', eq: 's = πm / 2', val: `${gearSpecs.toothThickness.toFixed(3)} mm` },
                { label: 'Contact Ratio (1:1 Pair)', eq: 'εα = gα / pb', val: gearSpecs.contactRatio1to1.toFixed(3) },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between bg-[#0B0E14] border border-[#1E2738] rounded px-3 py-2"
                >
                  <div>
                    <span className="font-sans text-slate-200">{row.label}</span>
                    <span className="text-[10px] text-slate-500 ml-2">{row.eq}</span>
                  </div>
                  <span className="font-semibold text-cyan-300">{row.val}</span>
                </div>
              ))}
            </div>

            {localGear.teeth < gearSpecs.minTeethNoUndercut && (
              <div className="mt-3 bg-amber-500/10 border border-amber-500/30 rounded px-3 py-2 text-[11px] text-amber-300">
                Undercut Notice: Z = {localGear.teeth} is below the theoretical minimum Z_min ={' '}
                {gearSpecs.minTeethNoUndercut.toFixed(1)} for α = {localGear.pressureAngleDeg}°. Consider profile shift or Z ≥ {Math.ceil(gearSpecs.minTeethNoUndercut)}.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
