import React, { useMemo, useState } from 'react';
import { X, Cog, Disc } from 'lucide-react';
import type { BoltFlangeParams, SpurGearParams } from '../../types/cad';
import { calculateSpurGearSpecs } from '../../engine/parametricGenerators';

interface GearModalProps {
  mode: 'gear';
  initialParams: SpurGearParams;
  onClose: () => void;
  onGenerate: (params: SpurGearParams, replaceExisting: boolean) => void;
}

interface FlangeModalProps {
  mode: 'flange';
  initialParams: BoltFlangeParams;
  onClose: () => void;
  onGenerate: (params: BoltFlangeParams, replaceExisting: boolean) => void;
}

type ParametricGeneratorModalProps = GearModalProps | FlangeModalProps;

export const ParametricGeneratorModal: React.FC<ParametricGeneratorModalProps> = (props) => {
  const [replaceExisting, setReplaceExisting] = useState(true);

  const [gear, setGear] = useState<SpurGearParams>(
    props.mode === 'gear'
      ? props.initialParams
      : {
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
        }
  );

  const [flange, setFlange] = useState<BoltFlangeParams>(
    props.mode === 'flange'
      ? props.initialParams
      : {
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
        }
  );

  const gearSpecs = useMemo(() => calculateSpurGearSpecs(gear), [gear]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (props.mode === 'gear') {
      props.onGenerate(gear, replaceExisting);
    } else {
      props.onGenerate(flange, replaceExisting);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={props.mode === 'gear' ? 'Parametric Involute Spur Gear Generator' : 'Parametric Bolt Circle Flange Generator'}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-[#111620] border border-[#2A3548] rounded-lg shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#161D2B] border-b border-[#232C3D] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {props.mode === 'gear' ? (
              <Cog className="w-4 h-4 text-cyan-400" />
            ) : (
              <Disc className="w-4 h-4 text-amber-400" />
            )}
            <h2 className="text-sm font-semibold text-slate-100">
              {props.mode === 'gear'
                ? 'Parametric Involute Spur Gear Generator'
                : 'Parametric Bolt Circle Flange Generator'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close generator dialog"
            onClick={props.onClose}
            className="text-slate-400 hover:text-slate-100 p-1 rounded hover:bg-[#232C3D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {props.mode === 'gear' ? (
            <>
              <div className="grid grid-cols-3 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Module (m)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={0.5}
                    max={12}
                    value={gear.module}
                    onChange={(e) => setGear({ ...gear, module: Math.max(0.5, Number(e.target.value) || 1) })}
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Number of Teeth (Z)</span>
                  <input
                    type="number"
                    step={1}
                    min={8}
                    max={72}
                    value={gear.teeth}
                    onChange={(e) =>
                      setGear({ ...gear, teeth: Math.max(8, Math.min(72, Math.round(Number(e.target.value) || 12))) })
                    }
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Pressure Angle (α)</span>
                  <select
                    value={gear.pressureAngleDeg}
                    onChange={(e) => setGear({ ...gear, pressureAngleDeg: Number(e.target.value) })}
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none"
                  >
                    <option value={14.5} className="bg-[#111620]">14.5°</option>
                    <option value={20} className="bg-[#111620]">20.0° (ISO)</option>
                    <option value={25} className="bg-[#111620]">25.0°</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Bore Ø (mm)</span>
                  <input
                    type="number"
                    step={1}
                    min={4}
                    max={200}
                    value={gear.boreDiameter}
                    onChange={(e) => setGear({ ...gear, boreDiameter: Math.max(4, Number(e.target.value) || 10) })}
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Keyway W (mm)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={25}
                    value={gear.keywayWidth}
                    onChange={(e) => setGear({ ...gear, keywayWidth: Math.max(0, Number(e.target.value) || 0) })}
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Face Width (mm)</span>
                  <input
                    type="number"
                    step={1}
                    min={4}
                    max={120}
                    value={gear.faceWidth}
                    onChange={(e) => setGear({ ...gear, faceWidth: Math.max(4, Number(e.target.value) || 15) })}
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none"
                  />
                </label>
              </div>

              {/* Live Calculated Gear Summary */}
              <div className="bg-[#0B0E14] border border-[#1E2738] rounded p-3 grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-[10px] text-slate-500 block">Pitch Ø (d)</span>
                  <span className="text-cyan-300 font-semibold">{gearSpecs.pitchDiameter.toFixed(2)} mm</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Outside Ø (da)</span>
                  <span className="text-slate-100 font-semibold">{gearSpecs.outsideDiameter.toFixed(2)} mm</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Root Ø (df)</span>
                  <span className="text-slate-100 font-semibold">{gearSpecs.rootDiameter.toFixed(2)} mm</span>
                </div>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Outer Diameter (mm)</span>
                <input
                  type="number"
                  min={30}
                  max={400}
                  value={flange.outerDiameter}
                  onChange={(e) => setFlange({ ...flange, outerDiameter: Math.max(30, Number(e.target.value) || 100) })}
                  className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Bolt Circle Ø (BCD mm)</span>
                <input
                  type="number"
                  min={20}
                  max={360}
                  value={flange.boltCircleDiameter}
                  onChange={(e) => setFlange({ ...flange, boltCircleDiameter: Math.max(20, Number(e.target.value) || 80) })}
                  className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-500/60"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Center Bore Ø (mm)</span>
                <input
                  type="number"
                  min={6}
                  max={250}
                  value={flange.boreDiameter}
                  onChange={(e) => setFlange({ ...flange, boreDiameter: Math.max(6, Number(e.target.value) || 30) })}
                  className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Bolt Hole Count (N)</span>
                <input
                  type="number"
                  min={3}
                  max={24}
                  value={flange.boltCount}
                  onChange={(e) =>
                    setFlange({ ...flange, boltCount: Math.max(3, Math.min(24, Math.round(Number(e.target.value) || 6))) })
                  }
                  className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Bolt Hole Ø (mm)</span>
                <input
                  type="number"
                  step={0.5}
                  min={3}
                  max={40}
                  value={flange.boltHoleDiameter}
                  onChange={(e) => setFlange({ ...flange, boltHoleDiameter: Math.max(3, Number(e.target.value) || 8) })}
                  className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Flange Thickness (mm)</span>
                <input
                  type="number"
                  min={4}
                  max={100}
                  value={flange.thickness}
                  onChange={(e) => setFlange({ ...flange, thickness: Math.max(4, Number(e.target.value) || 20) })}
                  className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:outline-none"
                />
              </label>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="rounded accent-cyan-500"
            />
            <span>Replace current sketch geometry (uncheck to append)</span>
          </label>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#161D2B] border-t border-[#232C3D] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={props.onClose}
            className="px-3.5 py-1.5 rounded border border-[#2A3548] text-xs font-medium text-slate-300 hover:bg-[#1E2738] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-xs cursor-pointer transition-colors"
          >
            Generate Geometry
          </button>
        </div>
      </form>
    </div>
  );
};
