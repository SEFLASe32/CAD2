import React, { useState, useRef, useEffect } from 'react';
import {
  Compass,
  Download,
  FileSpreadsheet,
  FileCode2,
  Image as ImageIcon,
  FileType,
  FolderOpen,
  ChevronDown,
  Layers,
  LayoutTemplate,
  Calculator,
} from 'lucide-react';
import type { SamplePartPreset, WorkspaceTab } from '../../types/cad';

interface WorkspaceTabsProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  sampleParts: SamplePartPreset[];
  activeSampleId: string;
  onSelectSample: (sampleId: string) => void;
  onExportDxf: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onExportBomCsv: () => void;
}

export const WorkspaceTabs: React.FC<WorkspaceTabsProps> = ({
  activeTab,
  onSelectTab,
  sampleParts,
  activeSampleId,
  onSelectSample,
  onExportDxf,
  onExportSvg,
  onExportPng,
  onExportBomCsv,
}) => {
  const [exportOpen, setExportOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (ev: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(ev.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const tabs: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
    { id: 'sketcher', label: '1. 2D CAD Sketcher', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'blueprint', label: '2. 3-View Blueprint & BOM', icon: <LayoutTemplate className="w-3.5 h-3.5" /> },
    { id: 'formulas', label: '3. Formulas & ISO Fits', icon: <Calculator className="w-3.5 h-3.5" /> },
  ];

  return (
    <header className="h-12 bg-[#111620] border-b border-[#232C3D] px-4 flex items-center justify-between gap-4 shrink-0 select-none">
      {/* Zone 1: Brand Title */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-7 h-7 rounded bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
          <Compass className="w-4 h-4" />
        </div>
        <span className="text-sm font-semibold tracking-tight text-slate-100 whitespace-nowrap">
          DraftForge Pro CAD
        </span>
      </div>

      {/* Zone 2: Workspace Mode Tabs */}
      <nav
        role="tablist"
        aria-label="CAD Workspaces"
        className="flex items-center gap-1 bg-[#0B0E14] p-1 rounded-md border border-[#1E2738]"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#161C28] border border-transparent'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Sample Library & Export */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="flex items-center gap-1.5 bg-[#0B0E14] border border-[#232C3D] rounded px-2.5 py-1">
          <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <label htmlFor="part-library-select" className="sr-only">
            Load Sample Part
          </label>
          <select
            id="part-library-select"
            aria-label="Sample Part Library"
            value={activeSampleId}
            onChange={(e) => onSelectSample(e.target.value)}
            className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer pr-1"
          >
            {sampleParts.map((part) => (
              <option key={part.id} value={part.id} className="bg-[#111620] text-slate-100">
                {part.name} ({part.partNumber})
              </option>
            ))}
          </select>
        </div>

        <div className="relative" ref={exportMenuRef}>
          <button
            type="button"
            aria-label="Export Drawing"
            aria-expanded={exportOpen}
            onClick={() => setExportOpen((prev) => !prev)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
            <ChevronDown className="w-3 h-3" />
          </button>

          {exportOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-1.5 w-52 bg-[#161C28] border border-[#2A3548] rounded-md shadow-xl py-1 z-50"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onExportDxf();
                  setExportOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-300 flex items-center gap-2 cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>AutoCAD ASCII (.dxf)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onExportSvg();
                  setExportOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-300 flex items-center gap-2 cursor-pointer"
              >
                <FileType className="w-3.5 h-3.5 text-sky-400" />
                <span>Vector Drawing (.svg)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onExportPng();
                  setExportOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-300 flex items-center gap-2 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                <span>High-DPI Raster (.png)</span>
              </button>
              <div className="my-1 border-t border-[#232C3D]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onExportBomCsv();
                  setExportOpen(false);
                }}
                className="w-full px-3 py-2 text-left text-xs text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-300 flex items-center gap-2 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-400" />
                <span>Bill of Materials (.csv)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
