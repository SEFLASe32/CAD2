import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileCode2,
  FileSpreadsheet,
  Image as ImageIcon,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  BomItem,
  CadEntity,
  SectionProperties,
  TitleBlockData,
} from '../../types/cad';
import {
  generateThreeViewProjections,
  type OrthographicViewData,
} from '../../engine/projectionEngine';
import { triggerFileDownload } from '../../engine/exporters';

interface BlueprintSheetProps {
  entities: CadEntity[];
  thicknessMm: number;
  titleBlock: TitleBlockData;
  onUpdateTitleBlock: (patch: Partial<TitleBlockData>) => void;
  bom: BomItem[];
  onUpdateBom: (nextBom: BomItem[]) => void;
  sectionProps: SectionProperties;
  onExportDxf: () => void;
  onExportBomCsv: () => void;
}

/**
 * Renders an Orthographic or Isometric view cleanly fitted into a target SVG rectangle.
 */
const ProjectedViewSvg: React.FC<{
  view: OrthographicViewData;
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  sharedScale?: number;
}> = ({ view, boxX, boxY, boxW, boxH, sharedScale }) => {
  const pad = 26;
  const availW = Math.max(20, boxW - pad * 2);
  const availH = Math.max(20, boxH - pad * 2 - 14);
  const autoScale = Math.min(availW / view.bbox.width, availH / view.bbox.height);
  const scale = sharedScale !== undefined ? Math.min(sharedScale, autoScale) : autoScale;

  const vcx = (view.bbox.minX + view.bbox.maxX) / 2;
  const vcy = (view.bbox.minY + view.bbox.maxY) / 2;
  const tx = boxX + boxW / 2 - vcx * scale;
  const ty = boxY + (boxH - 14) / 2 - vcy * scale;

  const dashFor = (style: 'continuous' | 'dashed' | 'center' | 'phantom') => {
    if (style === 'dashed') return '5,3';
    if (style === 'center') return '12,3,2,3';
    return undefined;
  };

  const strokeFor = (style: 'continuous' | 'dashed' | 'center' | 'phantom') => {
    if (style === 'center') return '#B45309';
    if (style === 'dashed') return '#475569';
    return '#0F172A';
  };

  return (
    <g>
      <g transform={`translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${scale.toFixed(4)})`}>
        {view.segments.map((s, idx) => (
          <line
            key={`s_${idx}`}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke={strokeFor(s.style)}
            strokeWidth={(s.weight === 'heavy' ? 1.55 : 0.85) / scale}
            strokeDasharray={
              dashFor(s.style)
                ? dashFor(s.style)!
                    .split(',')
                    .map((n) => (Number(n) / scale).toFixed(3))
                    .join(',')
                : undefined
            }
          />
        ))}
        {view.circles.map((c, idx) => (
          <circle
            key={`c_${idx}`}
            cx={c.cx}
            cy={c.cy}
            r={c.r}
            fill="none"
            stroke={strokeFor(c.style)}
            strokeWidth={(c.weight === 'heavy' ? 1.55 : 0.85) / scale}
            strokeDasharray={
              dashFor(c.style)
                ? dashFor(c.style)!
                    .split(',')
                    .map((n) => (Number(n) / scale).toFixed(3))
                    .join(',')
                : undefined
            }
          />
        ))}
        {view.arcs.map((a, idx) => {
          const sx = a.cx + a.r * Math.cos(a.startAngle);
          const sy = a.cy + a.r * Math.sin(a.startAngle);
          const ex = a.cx + a.r * Math.cos(a.endAngle);
          const ey = a.cy + a.r * Math.sin(a.endAngle);
          const diff = ((a.endAngle - a.startAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          const largeArc = diff > Math.PI ? 1 : 0;
          return (
            <path
              key={`a_${idx}`}
              d={`M ${sx} ${sy} A ${a.r} ${a.r} 0 ${largeArc} 1 ${ex} ${ey}`}
              fill="none"
              stroke={strokeFor(a.style)}
              strokeWidth={(a.weight === 'heavy' ? 1.55 : 0.85) / scale}
            />
          );
        })}
        {view.polylines.map((p, idx) => {
          const pts = p.points.map((pt) => `${pt.x.toFixed(2)},${pt.y.toFixed(2)}`).join(' ');
          const stroke = strokeFor(p.style);
          const sw = (p.weight === 'heavy' ? 1.55 : 0.85) / scale;
          const dash = dashFor(p.style)
            ? dashFor(p.style)!
                .split(',')
                .map((n) => (Number(n) / scale).toFixed(3))
                .join(',')
            : undefined;
          return p.closed ? (
            <polygon
              key={`p_${idx}`}
              points={pts}
              fill={view.name === 'ISOMETRIC' && idx === 0 ? 'rgba(15, 23, 42, 0.03)' : 'none'}
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
          ) : (
            <polyline
              key={`p_${idx}`}
              points={pts}
              fill="none"
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
          );
        })}
      </g>

      {/* View Label underneath */}
      <text
        x={boxX + boxW / 2}
        y={boxY + boxH - 5}
        textAnchor="middle"
        fontFamily="IBM Plex Mono, monospace"
        fontSize="10"
        fontWeight="600"
        fill="#334155"
        letterSpacing="0.06em"
      >
        {view.label}
      </text>
    </g>
  );
};

export const BlueprintSheet: React.FC<BlueprintSheetProps> = ({
  entities,
  thicknessMm,
  titleBlock,
  onUpdateTitleBlock,
  bom,
  onUpdateBom,
  sectionProps,
  onExportDxf,
  onExportBomCsv,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [editingTitleBlock, setEditingTitleBlock] = useState(false);

  const projections = useMemo(
    () => generateThreeViewProjections(entities, thicknessMm),
    [entities, thicknessMm]
  );

  // Sheet dimensions in SVG units (A3 1260×891 landscape vs A4 1080×764 landscape)
  const isA3 = titleBlock.sheetSize === 'A3';
  const sheetW = isA3 ? 1260 : 1080;
  const sheetH = isA3 ? 891 : 764;
  const margin = 26;
  const innerX = margin;
  const innerY = margin;
  const innerW = sheetW - margin * 2;
  const innerH = sheetH - margin * 2;

  // Title Block & BOM geometry on right column
  const tbW = isA3 ? 410 : 350;
  const tbH = 148;
  const tbX = innerX + innerW - tbW;
  const tbY = innerY + innerH - tbH;

  const bomW = tbW;
  const bomRowH = 22;
  const bomH = 26 + Math.max(3, bom.length) * bomRowH;
  const bomX = innerX + innerW - bomW;
  const bomY = innerY;

  // Drawing Zone (left side + bottom space above title block)
  const drawW = innerW - tbW - 14;
  const drawH = innerH;

  // 2×2 Orthographic + Isometric Quadrant Cells
  const colSplit = Math.round(drawW * 0.56);
  const rowSplit = Math.round(drawH * 0.52);

  const isFirstAngle = titleBlock.projectionStandard === 'ISO_FIRST_ANGLE';

  // Orthographic quadrant assignment according to ISO First-Angle vs ANSI Third-Angle:
  // ANSI Third-Angle: Top = Top-Left, Front = Bottom-Left, Right Side = Bottom-Right, Isometric = Top-Right
  // ISO First-Angle:  Front = Top-Right, Top = Bottom-Right, Right Side (from right placed left) = Top-Left, Isometric = Bottom-Left
  const cells = isFirstAngle
    ? {
        right: { x: innerX + 8, y: innerY + 8, w: drawW - colSplit - 12, h: rowSplit - 12 },
        front: { x: innerX + (drawW - colSplit) + 4, y: innerY + 8, w: colSplit - 12, h: rowSplit - 12 },
        isometric: { x: innerX + 8, y: innerY + rowSplit + 4, w: drawW - colSplit - 12, h: drawH - rowSplit - 12 },
        top: { x: innerX + (drawW - colSplit) + 4, y: innerY + rowSplit + 4, w: colSplit - 12, h: drawH - rowSplit - 12 },
      }
    : {
        top: { x: innerX + 8, y: innerY + 8, w: colSplit - 12, h: rowSplit - 12 },
        isometric: { x: innerX + colSplit + 4, y: innerY + 8, w: drawW - colSplit - 12, h: rowSplit - 12 },
        front: { x: innerX + 8, y: innerY + rowSplit + 4, w: colSplit - 12, h: drawH - rowSplit - 12 },
        right: { x: innerX + colSplit + 4, y: innerY + rowSplit + 4, w: drawW - colSplit - 12, h: drawH - rowSplit - 12 },
      };

  // Compute uniform shared scale across Front, Top, and Right views so projections align accurately!
  const sharedOrthoScale = useMemo(() => {
    const pad = 54;
    const sf = Math.min(
      (cells.front.w - pad) / projections.front.bbox.width,
      (cells.front.h - pad) / projections.front.bbox.height
    );
    const st = Math.min(
      (cells.top.w - pad) / projections.top.bbox.width,
      (cells.top.h - pad) / projections.top.bbox.height
    );
    const sr = Math.min(
      (cells.right.w - pad) / projections.right.bbox.width,
      (cells.right.h - pad) / projections.right.bbox.height
    );
    return Math.max(0.25, Math.min(sf, st, sr, 4.5));
  }, [cells.front, cells.top, cells.right, projections]);

  const handleDownloadBlueprintSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const str = serializer.serializeToString(svgRef.current);
    triggerFileDownload(
      `<?xml version="1.0" encoding="UTF-8"?>\n${str}`,
      `${titleBlock.drawingNumber}_blueprint.svg`,
      'image/svg+xml'
    );
  };

  const handleDownloadBlueprintPng = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgRef.current);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = 2;
      canvas.width = sheetW * scale;
      canvas.height = sheetH * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, sheetW, sheetH);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            triggerFileDownload(pngBlob, `${titleBlock.drawingNumber}_blueprint.png`, 'image/png');
          }
          URL.revokeObjectURL(url);
        }, 'image/png');
      }
    };
    img.src = url;
  };

  const addBomRow = () => {
    const nextNo = bom.length > 0 ? Math.max(...bom.map((b) => b.itemNo)) + 1 : 1;
    onUpdateBom([
      ...bom,
      {
        itemNo: nextNo,
        partNumber: `DF-NEW-0${nextNo}`,
        description: 'Fastener / Sub-component',
        material: titleBlock.materialName,
        quantity: 1,
        unitMassKg: 0.05,
        notes: 'Standard hardware',
      },
    ]);
  };

  const removeBomRow = (itemNo: number) => {
    onUpdateBom(bom.filter((b) => b.itemNo !== itemNo));
  };

  // Zone grid labels around border (A-F vertical, 1-8 horizontal)
  const horizZones = isA3 ? ['1', '2', '3', '4', '5', '6', '7', '8'] : ['1', '2', '3', '4', '5', '6'];
  const vertZones = ['A', 'B', 'C', 'D', 'E', 'F'];

  return (
    <div className="flex-1 flex flex-col bg-[#0E131D] overflow-hidden">
      {/* Blueprint Control Bar */}
      <div className="bg-[#131926] border-b border-[#232C3D] px-4 py-2 flex items-center justify-between gap-4 shrink-0 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          {/* Projection Standard Toggle */}
          <div className="flex items-center gap-1 bg-[#0B0E14] p-0.5 rounded border border-[#232C3D]">
            <button
              type="button"
              onClick={() => onUpdateTitleBlock({ projectionStandard: 'ANSI_THIRD_ANGLE' })}
              className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                !isFirstAngle
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              ANSI Third-Angle
            </button>
            <button
              type="button"
              onClick={() => onUpdateTitleBlock({ projectionStandard: 'ISO_FIRST_ANGLE' })}
              className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                isFirstAngle
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              ISO First-Angle
            </button>
          </div>

          {/* Paper Sheet Size Toggle */}
          <div className="flex items-center gap-1 bg-[#0B0E14] p-0.5 rounded border border-[#232C3D]">
            <button
              type="button"
              onClick={() => onUpdateTitleBlock({ sheetSize: 'A3' })}
              className={`px-2.5 py-1 rounded text-xs font-mono font-medium cursor-pointer transition-colors ${
                isA3 ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              A3 (420×297)
            </button>
            <button
              type="button"
              onClick={() => onUpdateTitleBlock({ sheetSize: 'A4' })}
              className={`px-2.5 py-1 rounded text-xs font-mono font-medium cursor-pointer transition-colors ${
                !isA3 ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              A4 (297×210)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setEditingTitleBlock((p) => !p)}
            className={`px-3 py-1 rounded border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              editingTitleBlock
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-[#1A2232] text-slate-200 border-[#2A3548] hover:border-slate-500'
            }`}
          >
            {editingTitleBlock ? 'Close Title Block & BOM Editor' : 'Edit Title Block & BOM'}
          </button>
        </div>

        {/* Direct Export Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadBlueprintSvg}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1A2232] hover:bg-[#232E43] border border-[#2A3548] text-xs text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span>Sheet .SVG</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadBlueprintPng}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1A2232] hover:bg-[#232E43] border border-[#2A3548] text-xs text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>Sheet .PNG</span>
          </button>
          <button
            type="button"
            onClick={onExportDxf}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1A2232] hover:bg-[#232E43] border border-[#2A3548] text-xs text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>CAD .DXF</span>
          </button>
          <button
            type="button"
            onClick={onExportBomCsv}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1A2232] hover:bg-[#232E43] border border-[#2A3548] text-xs text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-amber-400" />
            <span>BOM .CSV</span>
          </button>
        </div>
      </div>

      {/* Main Blueprint Area + Optional Side Editor Drawer */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 overflow-auto p-5 flex items-start justify-center bg-[#0B0E14]">
          <div
            className="w-full shadow-2xl border border-slate-600/80 bg-[#FCFDFE] shrink-0"
            style={{
              maxWidth: isA3 ? '1220px' : '1040px',
              aspectRatio: `${sheetW} / ${sheetH}`,
            }}
          >
            <svg
              ref={svgRef}
              xmlns="http://www.w3.org/2000/svg"
              viewBox={`0 0 ${sheetW} ${sheetH}`}
              width="100%"
              height="100%"
              className="w-full h-full block"
              data-testid="blueprint-svg-sheet"
            >
              {/* Paper Background */}
              <rect x="0" y="0" width={sheetW} height={sheetH} fill="#FCFDFE" />

              {/* Outer Sheet Trim Border */}
              <rect
                x="6"
                y="6"
                width={sheetW - 12}
                height={sheetH - 12}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="0.75"
              />

              {/* Main Drawing Frame Border */}
              <rect
                x={innerX}
                y={innerY}
                width={innerW}
                height={innerH}
                fill="none"
                stroke="#0F172A"
                strokeWidth="2"
              />

              {/* Alphanumeric Border Zone Ticks (Top/Bottom 1..8, Left/Right A..F) */}
              {horizZones.map((lbl, idx) => {
                const step = innerW / horizZones.length;
                const xMid = innerX + step * idx + step / 2;
                const xTick = innerX + step * (idx + 1);
                return (
                  <g key={`hz_${lbl}`}>
                    <text x={xMid} y={innerY - 7} textAnchor="middle" fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#475569">
                      {lbl}
                    </text>
                    <text x={xMid} y={innerY + innerH + 15} textAnchor="middle" fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#475569">
                      {lbl}
                    </text>
                    {idx < horizZones.length - 1 && (
                      <>
                        <line x1={xTick} y1="6" x2={xTick} y2={innerY} stroke="#64748B" strokeWidth="0.75" />
                        <line x1={xTick} y1={innerY + innerH} x2={xTick} y2={sheetH - 6} stroke="#64748B" strokeWidth="0.75" />
                      </>
                    )}
                  </g>
                );
              })}

              {vertZones.map((lbl, idx) => {
                const step = innerH / vertZones.length;
                const yMid = innerY + step * idx + step / 2 + 3;
                const yTick = innerY + step * (idx + 1);
                return (
                  <g key={`vz_${lbl}`}>
                    <text x={innerX - 10} y={yMid} textAnchor="middle" fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#475569">
                      {lbl}
                    </text>
                    <text x={innerX + innerW + 10} y={yMid} textAnchor="middle" fontSize="9" fontFamily="IBM Plex Mono, monospace" fill="#475569">
                      {lbl}
                    </text>
                    {idx < vertZones.length - 1 && (
                      <>
                        <line x1="6" y1={yTick} x2={innerX} y2={yTick} stroke="#64748B" strokeWidth="0.75" />
                        <line x1={innerX + innerW} y1={yTick} x2={sheetW - 6} y2={yTick} stroke="#64748B" strokeWidth="0.75" />
                      </>
                    )}
                  </g>
                );
              })}

              {/* Subtle Orthographic Projection Alignment Guidelines */}
              <line
                x1={cells.front.x + cells.front.w / 2}
                y1={innerY + 24}
                x2={cells.front.x + cells.front.w / 2}
                y2={innerY + innerH - 24}
                stroke="#CBD5E1"
                strokeWidth="0.6"
                strokeDasharray="4,4"
              />
              <line
                x1={innerX + 24}
                y1={cells.front.y + (cells.front.h - 14) / 2}
                x2={innerX + drawW - 16}
                y2={cells.front.y + (cells.front.h - 14) / 2}
                stroke="#CBD5E1"
                strokeWidth="0.6"
                strokeDasharray="4,4"
              />

              {/* 4 Engineering Views */}
              <ProjectedViewSvg
                view={projections.front}
                boxX={cells.front.x}
                boxY={cells.front.y}
                boxW={cells.front.w}
                boxH={cells.front.h}
                sharedScale={sharedOrthoScale}
              />
              <ProjectedViewSvg
                view={projections.top}
                boxX={cells.top.x}
                boxY={cells.top.y}
                boxW={cells.top.w}
                boxH={cells.top.h}
                sharedScale={sharedOrthoScale}
              />
              <ProjectedViewSvg
                view={projections.right}
                boxX={cells.right.x}
                boxY={cells.right.y}
                boxW={cells.right.w}
                boxH={cells.right.h}
                sharedScale={sharedOrthoScale}
              />
              <ProjectedViewSvg
                view={projections.isometric}
                boxX={cells.isometric.x}
                boxY={cells.isometric.y}
                boxW={cells.isometric.w}
                boxH={cells.isometric.h}
              />

              {/* Overall Envelope & Mass Callout Block (Right Column Middle) */}
              <g transform={`translate(${bomX}, ${bomY + bomH + 18})`}>
                <rect x="0" y="0" width={bomW} height="92" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1" />
                <text x="10" y="18" fontFamily="IBM Plex Sans, sans-serif" fontSize="10" fontWeight="700" fill="#0F172A">
                  ENGINEERING NOTES &amp; MASS PROPERTIES
                </text>
                <line x1="0" y1="25" x2={bomW} y2="25" stroke="#0F172A" strokeWidth="0.75" />
                <text x="10" y="42" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fill="#1E293B">
                  1. ENVELOPE (W×H×D): {projections.partWidth.toFixed(1)} × {projections.partHeight.toFixed(1)} × {projections.partDepth.toFixed(1)} mm
                </text>
                <text x="10" y="57" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fill="#1E293B">
                  2. NET SECTION AREA: {sectionProps.netAreaMm2.toFixed(1)} mm²  |  CALC MASS: {sectionProps.massKg.toFixed(3)} kg
                </text>
                <text x="10" y="72" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fill="#1E293B">
                  3. BREAK ALL SHARP EDGES 0.3×45° UNLESS SPECIFIED.
                </text>
                <text x="10" y="85" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fill="#1E293B">
                  4. INTERPRET DIMENSIONS &amp; TOLERANCES PER ISO 1101 / ASME Y14.5.
                </text>
              </g>

              {/* BILL OF MATERIALS (BOM) TABLE — Upper Right */}
              <g transform={`translate(${bomX}, ${bomY})`}>
                <rect x="0" y="0" width={bomW} height={bomH} fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.5" />
                <rect x="0" y="0" width={bomW} height="24" fill="#F1F5F9" stroke="#0F172A" strokeWidth="1" />
                {/* Header Columns: ITEM | PART NO | DESCRIPTION | QTY | MASS */}
                <text x="18" y="15" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700" fill="#0F172A">
                  ITEM
                </text>
                <text x="82" y="15" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700" fill="#0F172A">
                  PART NO.
                </text>
                <text x="218" y="15" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700" fill="#0F172A">
                  DESCRIPTION
                </text>
                <text x={bomW - 62} y="15" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700" fill="#0F172A">
                  QTY
                </text>
                <text x={bomW - 24} y="15" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700" fill="#0F172A">
                  KG
                </text>

                {/* Column Dividers */}
                <line x1="36" y1="0" x2="36" y2={bomH} stroke="#0F172A" strokeWidth="0.75" />
                <line x1="128" y1="0" x2="128" y2={bomH} stroke="#0F172A" strokeWidth="0.75" />
                <line x1={bomW - 78} y1="0" x2={bomW - 78} y2={bomH} stroke="#0F172A" strokeWidth="0.75" />
                <line x1={bomW - 46} y1="0" x2={bomW - 46} y2={bomH} stroke="#0F172A" strokeWidth="0.75" />

                {bom.map((item, idx) => {
                  const ry = 24 + idx * bomRowH;
                  return (
                    <g key={item.itemNo}>
                      <line x1="0" y1={ry + bomRowH} x2={bomW} y2={ry + bomRowH} stroke="#CBD5E1" strokeWidth="0.75" />
                      <text x="18" y={ry + 14} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="9" fill="#0F172A">
                        {item.itemNo}
                      </text>
                      <text x="42" y={ry + 14} fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fill="#0F172A">
                        {item.partNumber.slice(0, 14)}
                      </text>
                      <text x="134" y={ry + 14} fontFamily="IBM Plex Sans, sans-serif" fontSize="8.5" fill="#0F172A">
                        {item.description.slice(0, isA3 ? 30 : 22)}
                      </text>
                      <text x={bomW - 62} y={ry + 14} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="9" fill="#0F172A">
                        {item.quantity}
                      </text>
                      <text x={bomW - 23} y={ry + 14} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fill="#0F172A">
                        {item.unitMassKg.toFixed(2)}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* ISO 7200 TITLE BLOCK — Bottom Right */}
              <g transform={`translate(${tbX}, ${tbY})`}>
                <rect x="0" y="0" width={tbW} height={tbH} fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
                {/* Horizontal grid lines */}
                <line x1="0" y1="34" x2={tbW} y2="34" stroke="#0F172A" strokeWidth="1" />
                <line x1="0" y1="74" x2={tbW} y2="74" stroke="#0F172A" strokeWidth="1" />
                <line x1="0" y1="112" x2={tbW} y2="112" stroke="#0F172A" strokeWidth="1" />

                {/* Vertical dividers */}
                <line x1={tbW * 0.48} y1="0" x2={tbW * 0.48} y2="34" stroke="#0F172A" strokeWidth="1" />
                <line x1={tbW * 0.62} y1="74" x2={tbW * 0.62} y2={tbH} stroke="#0F172A" strokeWidth="1" />
                <line x1={tbW * 0.82} y1="112" x2={tbW * 0.82} y2={tbH} stroke="#0F172A" strokeWidth="1" />
                <line x1={tbW * 0.28} y1="112" x2={tbW * 0.28} y2={tbH} stroke="#0F172A" strokeWidth="1" />

                {/* Row 1: Company / Standard + Projection Symbol */}
                <text x="8" y="13" fontFamily="IBM Plex Sans, sans-serif" fontSize="7.5" fill="#64748B">
                  CAD SYSTEM
                </text>
                <text x="8" y="27" fontFamily="IBM Plex Sans, sans-serif" fontSize="11.5" fontWeight="700" fill="#0F172A">
                  DRAFTFORGE PRO CAD
                </text>

                {/* Official ISO First-Angle / ANSI Third-Angle Projection Symbol */}
                <text x={tbW * 0.48 + 8} y="12" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#64748B">
                  {isFirstAngle ? 'ISO FIRST-ANGLE' : 'ANSI THIRD-ANGLE'}
                </text>
                <g transform={`translate(${tbW * 0.48 + 18}, 23)`} stroke="#0F172A" strokeWidth="1" fill="none">
                  {isFirstAngle ? (
                    <>
                      {/* Cone on left, concentric circles on right */}
                      <polygon points="0,-7 22,-4 22,4 0,7" />
                      <circle cx="38" cy="0" r="7" />
                      <circle cx="38" cy="0" r="3.5" />
                      <line x1="-4" y1="0" x2="49" y2="0" strokeDasharray="6,2,1.5,2" strokeWidth="0.65" />
                      <line x1="38" y1="-10" x2="38" y2="10" strokeDasharray="6,2,1.5,2" strokeWidth="0.65" />
                    </>
                  ) : (
                    <>
                      {/* Concentric circles on left, cone on right */}
                      <circle cx="10" cy="0" r="7" />
                      <circle cx="10" cy="0" r="3.5" />
                      <polygon points="26,-4 48,-7 48,7 26,4" />
                      <line x1="-1" y1="0" x2="52" y2="0" strokeDasharray="6,2,1.5,2" strokeWidth="0.65" />
                      <line x1="10" y1="-10" x2="10" y2="10" strokeDasharray="6,2,1.5,2" strokeWidth="0.65" />
                    </>
                  )}
                </g>

                {/* Row 2: Part Title */}
                <text x="8" y="45" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#64748B">
                  TITLE / PART DESCRIPTION
                </text>
                <text x="8" y="64" fontFamily="IBM Plex Sans, sans-serif" fontSize="13" fontWeight="700" fill="#0F172A">
                  {titleBlock.partName}
                </text>

                {/* Row 3: Material & Drawing Number */}
                <text x="8" y="86" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#64748B">
                  MATERIAL &amp; FINISH
                </text>
                <text x="8" y="101" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fontWeight="600" fill="#0F172A">
                  {titleBlock.materialName} · {titleBlock.finish.slice(0, 22)}
                </text>

                <text x={tbW * 0.62 + 8} y="86" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#64748B">
                  DRAWING NO.
                </text>
                <text x={tbW * 0.62 + 8} y="103" fontFamily="IBM Plex Mono, monospace" fontSize="12" fontWeight="700" fill="#0F172A">
                  {titleBlock.drawingNumber}
                </text>

                {/* Row 4: Drawn / Tolerance / Scale / Rev */}
                <text x="8" y="124" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#64748B">
                  DRAWN / DATE
                </text>
                <text x="8" y="139" fontFamily="IBM Plex Mono, monospace" fontSize="9" fill="#0F172A">
                  {titleBlock.drawnBy} · {titleBlock.date}
                </text>

                <text x={tbW * 0.28 + 8} y="124" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#64748B">
                  GENERAL TOLERANCE
                </text>
                <text x={tbW * 0.28 + 8} y="139" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fill="#0F172A">
                  {titleBlock.generalTolerance}
                </text>

                <text x={tbW * 0.62 + 8} y="124" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#64748B">
                  SCALE / SHEET
                </text>
                <text x={tbW * 0.62 + 8} y="139" fontFamily="IBM Plex Mono, monospace" fontSize="9.5" fontWeight="600" fill="#0F172A">
                  {titleBlock.scale} · {titleBlock.sheetSize}
                </text>

                <text x={tbW * 0.82 + 8} y="124" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#64748B">
                  REV
                </text>
                <text x={tbW * 0.82 + 8} y="140" fontFamily="IBM Plex Mono, monospace" fontSize="12" fontWeight="700" fill="#0F172A">
                  {titleBlock.revision}
                </text>
              </g>
            </svg>
          </div>
        </div>

        {/* Optional Collapsible Title Block & BOM Editor Drawer */}
        {editingTitleBlock && (
          <aside className="w-[340px] bg-[#111620] border-l border-[#232C3D] p-4 overflow-y-auto shrink-0 space-y-5">
            <div>
              <h3 className="text-xs font-semibold text-slate-200 mb-3">ISO 7200 Title Block</h3>
              <div className="space-y-2.5 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Part Title</span>
                  <input
                    type="text"
                    value={titleBlock.partName}
                    onChange={(e) => onUpdateTitleBlock({ partName: e.target.value })}
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-cyan-500/60"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-slate-400">Drawing No.</span>
                    <input
                      type="text"
                      value={titleBlock.drawingNumber}
                      onChange={(e) => onUpdateTitleBlock({ drawingNumber: e.target.value })}
                      className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1.5 font-mono text-slate-100 focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-slate-400">Revision</span>
                    <input
                      type="text"
                      value={titleBlock.revision}
                      onChange={(e) => onUpdateTitleBlock({ revision: e.target.value })}
                      className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1.5 font-mono text-slate-100 focus:outline-none"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-slate-400">Drawn By</span>
                    <input
                      type="text"
                      value={titleBlock.drawnBy}
                      onChange={(e) => onUpdateTitleBlock({ drawnBy: e.target.value })}
                      className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1.5 text-slate-100 focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-slate-400">Scale</span>
                    <input
                      type="text"
                      value={titleBlock.scale}
                      onChange={(e) => onUpdateTitleBlock({ scale: e.target.value })}
                      className="bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1.5 font-mono text-slate-100 focus:outline-none"
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Surface Finish</span>
                  <input
                    type="text"
                    value={titleBlock.finish}
                    onChange={(e) => onUpdateTitleBlock({ finish: e.target.value })}
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 text-slate-100 focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">General Tolerance</span>
                  <input
                    type="text"
                    value={titleBlock.generalTolerance}
                    onChange={(e) => onUpdateTitleBlock({ generalTolerance: e.target.value })}
                    className="bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1.5 font-mono text-slate-100 focus:outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-[#232C3D]">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-semibold text-slate-200">Bill of Materials ({bom.length})</h3>
                <button
                  type="button"
                  onClick={addBomRow}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-[11px] text-cyan-300 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Row</span>
                </button>
              </div>

              <div className="space-y-2">
                {bom.map((row, idx) => (
                  <div key={row.itemNo} className="bg-[#0D121B] border border-[#1E2738] rounded p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-cyan-400 font-semibold">Item #{row.itemNo}</span>
                      <button
                        type="button"
                        aria-label={`Remove BOM item ${row.itemNo}`}
                        onClick={() => removeBomRow(row.itemNo)}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={row.partNumber}
                      onChange={(e) => {
                        const copy = [...bom];
                        copy[idx] = { ...row, partNumber: e.target.value };
                        onUpdateBom(copy);
                      }}
                      className="w-full bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 font-mono text-[11px] text-slate-200 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.description}
                      onChange={(e) => {
                        const copy = [...bom];
                        copy[idx] = { ...row, description: e.target.value };
                        onUpdateBom(copy);
                      }}
                      className="w-full bg-[#0B0E14] border border-[#232C3D] rounded px-2 py-1 text-[11px] text-slate-200 focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="flex items-center gap-1 text-[10px] text-slate-400">
                        <span>Qty</span>
                        <input
                          type="number"
                          min={1}
                          value={row.quantity}
                          onChange={(e) => {
                            const copy = [...bom];
                            copy[idx] = { ...row, quantity: Math.max(1, Number(e.target.value) || 1) };
                            onUpdateBom(copy);
                          }}
                          className="w-full bg-[#0B0E14] border border-[#232C3D] rounded px-1.5 py-0.5 font-mono text-xs text-slate-100"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[10px] text-slate-400">
                        <span>kg</span>
                        <input
                          type="number"
                          step={0.01}
                          min={0}
                          value={row.unitMassKg}
                          onChange={(e) => {
                            const copy = [...bom];
                            copy[idx] = { ...row, unitMassKg: Math.max(0, Number(e.target.value) || 0) };
                            onUpdateBom(copy);
                          }}
                          className="w-full bg-[#0B0E14] border border-[#232C3D] rounded px-1.5 py-0.5 font-mono text-xs text-slate-100"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
