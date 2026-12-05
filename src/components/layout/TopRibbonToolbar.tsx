import React from 'react';
import {
  MousePointer2,
  Hand,
  Minus,
  Circle,
  Square,
  Spline,
  Crosshair,
  CornerUpRight,
  Slash,
  Copy,
  FlipHorizontal2,
  Trash2,
  Ruler,
  Radius,
  TriangleRight,
  ShieldCheck,
  CircleDot,
  Cog,
  Disc,
  Magnet,
  Grid3X3,
  Maximize2,
  Undo2,
  Redo2,
  MoveHorizontal,
} from 'lucide-react';
import type { SnapSettings, ToolId } from '../../types/cad';

interface TopRibbonToolbarProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  snapSettings: SnapSettings;
  onToggleSnap: () => void;
  orthoLocked: boolean;
  onToggleOrtho: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  onDeleteSelected: () => void;
  hasSelection: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onZoomFit: () => void;
  onOpenGearModal: () => void;
  onOpenFlangeModal: () => void;
  modifyParamValue: number;
  onChangeModifyParam: (val: number) => void;
}

interface RibbonBtnProps {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  title: string;
  label: string;
  icon: React.ReactNode;
  accent?: 'cyan' | 'amber' | 'emerald' | 'rose';
}

const RibbonBtn: React.FC<RibbonBtnProps> = ({
  active,
  disabled,
  onClick,
  title,
  label,
  icon,
  accent = 'cyan',
}) => {
  const activeStyle =
    accent === 'amber'
      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
      : accent === 'emerald'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
      : accent === 'rose'
      ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
      : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50';

  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded border text-[10px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
        active
          ? activeStyle
          : 'border-transparent text-slate-300 hover:bg-[#1C2434] hover:text-white'
      }`}
    >
      {icon}
      <span className="leading-none">{label}</span>
    </button>
  );
};

export const TopRibbonToolbar: React.FC<TopRibbonToolbarProps> = ({
  activeTool,
  onSelectTool,
  snapSettings,
  onToggleSnap,
  orthoLocked,
  onToggleOrtho,
  showGrid,
  onToggleGrid,
  onDeleteSelected,
  hasSelection,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onZoomFit,
  onOpenGearModal,
  onOpenFlangeModal,
  modifyParamValue,
  onChangeModifyParam,
}) => {
  const showParamBox =
    activeTool === 'fillet' || activeTool === 'chamfer' || activeTool === 'offset';
  const paramLabel =
    activeTool === 'fillet'
      ? 'Fillet R'
      : activeTool === 'chamfer'
      ? 'Chamfer D'
      : 'Offset D';

  return (
    <div
      role="toolbar"
      aria-label="CAD Drafting Ribbon"
      className="bg-[#131926] border-b border-[#232C3D] px-3 py-1.5 flex items-center gap-2 overflow-x-auto shrink-0 select-none"
    >
      {/* DRAW GROUP */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-[#232C3D]">
        <RibbonBtn
          active={activeTool === 'select'}
          onClick={() => onSelectTool('select')}
          title="Select Entity (V)"
          label="Select"
          icon={<MousePointer2 className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'pan'}
          onClick={() => onSelectTool('pan')}
          title="Pan Viewport (H or Space+Drag)"
          label="Pan"
          icon={<Hand className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'line'}
          onClick={() => onSelectTool('line')}
          title="Draw Line (L)"
          label="Line"
          icon={<Minus className="w-3.5 h-3.5 -rotate-45" />}
        />
        <RibbonBtn
          active={activeTool === 'circle'}
          onClick={() => onSelectTool('circle')}
          title="Draw Circle (C)"
          label="Circle"
          icon={<Circle className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'rect'}
          onClick={() => onSelectTool('rect')}
          title="Draw Rectangle (R)"
          label="Rect"
          icon={<Square className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'arc'}
          onClick={() => onSelectTool('arc')}
          title="Draw 3-Point / Center Arc (A)"
          label="Arc"
          icon={<Spline className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'centerline'}
          onClick={() => onSelectTool('centerline')}
          title="Draw Centerline on 2_CENTER"
          label="Center"
          accent="amber"
          icon={<Crosshair className="w-3.5 h-3.5" />}
        />
      </div>

      {/* MODIFY GROUP */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-[#232C3D]">
        <RibbonBtn
          active={activeTool === 'fillet'}
          onClick={() => onSelectTool('fillet')}
          title="Fillet Corner Between 2 Lines (F)"
          label="Fillet"
          icon={<CornerUpRight className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'chamfer'}
          onClick={() => onSelectTool('chamfer')}
          title="Chamfer Corner Between 2 Lines (K)"
          label="Chamfer"
          icon={<Slash className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'offset'}
          onClick={() => onSelectTool('offset')}
          title="Parallel Offset Entity (O)"
          label="Offset"
          icon={<Copy className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'mirror'}
          onClick={() => onSelectTool('mirror')}
          title="Mirror Selected Entity Across Axis (M)"
          label="Mirror"
          icon={<FlipHorizontal2 className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          disabled={!hasSelection}
          onClick={onDeleteSelected}
          title="Delete Selected Entity (Del)"
          label="Delete"
          accent="rose"
          icon={<Trash2 className="w-3.5 h-3.5" />}
        />

        {showParamBox && (
          <div className="ml-1 flex items-center gap-1.5 bg-[#0B0E14] border border-cyan-500/40 rounded px-2 py-1">
            <label htmlFor="modify-param-input" className="text-[10px] font-medium text-cyan-300 whitespace-nowrap">
              {paramLabel}:
            </label>
            <input
              id="modify-param-input"
              type="number"
              min={0.5}
              max={100}
              step={0.5}
              value={modifyParamValue}
              onChange={(e) => onChangeModifyParam(Math.max(0.5, Number(e.target.value) || 1))}
              className="w-12 bg-transparent font-mono tabular-nums text-xs text-slate-100 focus:outline-none text-right"
            />
            <span className="text-[10px] font-mono text-slate-400">mm</span>
          </div>
        )}
      </div>

      {/* ANNOTATE GROUP */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-[#232C3D]">
        <RibbonBtn
          active={activeTool === 'dim_linear'}
          onClick={() => onSelectTool('dim_linear')}
          title="Linear Dimension (D)"
          label="Linear"
          icon={<Ruler className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'dim_radial'}
          onClick={() => onSelectTool('dim_radial')}
          title="Radial / Diameter Dimension"
          label="Radial"
          icon={<Radius className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'dim_angle'}
          onClick={() => onSelectTool('dim_angle')}
          title="Angular Dimension (3-point)"
          label="Angle"
          icon={<TriangleRight className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'gdt'}
          onClick={() => onSelectTool('gdt')}
          title="Place GD&T Feature Control Frame (G)"
          label="GD&T"
          accent="emerald"
          icon={<ShieldCheck className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={activeTool === 'balloon'}
          onClick={() => onSelectTool('balloon')}
          title="Place BOM Callout Balloon (B)"
          label="Balloon"
          icon={<CircleDot className="w-3.5 h-3.5" />}
        />
      </div>

      {/* PARAMETRIC GENERATORS */}
      <div className="flex items-center gap-1 pr-2 border-r border-[#232C3D]">
        <button
          type="button"
          onClick={onOpenGearModal}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1A2333] hover:bg-cyan-500/20 border border-[#2C3A52] hover:border-cyan-500/50 text-slate-200 hover:text-cyan-200 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <Cog className="w-3.5 h-3.5 text-cyan-400" />
          <span>Spur Gear</span>
        </button>
        <button
          type="button"
          onClick={onOpenFlangeModal}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1A2333] hover:bg-cyan-500/20 border border-[#2C3A52] hover:border-cyan-500/50 text-slate-200 hover:text-cyan-200 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <Disc className="w-3.5 h-3.5 text-amber-400" />
          <span>Bolt Flange</span>
        </button>
      </div>

      {/* PRECISION AIDS & VIEW CONTROLS */}
      <div className="flex items-center gap-0.5 ml-auto">
        <RibbonBtn
          active={snapSettings.enabled}
          onClick={onToggleSnap}
          title="Toggle Object Snapping O-SNAP (F3)"
          label="O-SNAP"
          accent="emerald"
          icon={<Magnet className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={orthoLocked}
          onClick={onToggleOrtho}
          title="Toggle Ortho Lock 90° (F8)"
          label="Ortho"
          accent="amber"
          icon={<MoveHorizontal className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          active={showGrid}
          onClick={onToggleGrid}
          title="Toggle Engineering Grid (F7)"
          label="Grid"
          icon={<Grid3X3 className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          onClick={onZoomFit}
          title="Zoom to Fit Extents (Z)"
          label="Fit"
          icon={<Maximize2 className="w-3.5 h-3.5" />}
        />
        <div className="w-px h-6 bg-[#232C3D] mx-1" />
        <RibbonBtn
          disabled={!canUndo}
          onClick={onUndo}
          title="Undo (Ctrl+Z)"
          label="Undo"
          icon={<Undo2 className="w-3.5 h-3.5" />}
        />
        <RibbonBtn
          disabled={!canRedo}
          onClick={onRedo}
          title="Redo (Ctrl+Y)"
          label="Redo"
          icon={<Redo2 className="w-3.5 h-3.5" />}
        />
      </div>
    </div>
  );
};
