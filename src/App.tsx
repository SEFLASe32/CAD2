import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import type {
  BomItem,
  BoltFlangeParams,
  CadEntity,
  CadLayer,
  LayerId,
  MaterialId,
  SnapSettings,
  SpurGearParams,
  TitleBlockData,
  ToolId,
  WorkspaceTab,
} from './types/cad';
import {
  DEFAULT_LAYERS,
  ENGINEERING_MATERIALS,
  computeSectionProperties,
} from './engine/geometryMath';
import {
  generateBoltCircleFlange,
  generateInvoluteSpurGear,
} from './engine/parametricGenerators';
import { DEFAULT_GEAR_PARAMS, SAMPLE_PARTS } from './engine/sampleParts';
import {
  exportBomToCsv,
  exportSketchToSvg,
  exportToDxf,
  triggerFileDownload,
} from './engine/exporters';
import { WorkspaceTabs } from './components/layout/WorkspaceTabs';
import { TopRibbonToolbar } from './components/layout/TopRibbonToolbar';
import { DraftingCanvas } from './components/viewport/DraftingCanvas';
import { BlueprintSheet } from './components/viewport/BlueprintSheet';
import { LayerAndPropsPanel } from './components/panels/LayerAndPropsPanel';
import { FormulaInspector } from './components/panels/FormulaInspector';
import { ParametricGeneratorModal } from './components/panels/ParametricGeneratorModal';

export default function App() {
  const initialSample = SAMPLE_PARTS[0];

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('sketcher');
  const [activeSampleId, setActiveSampleId] = useState<string>(initialSample.id);

  // CAD document state + undo/redo stacks
  const [entities, setEntities] = useState<CadEntity[]>(initialSample.entities);
  const [undoStack, setUndoStack] = useState<CadEntity[][]>([]);
  const [redoStack, setRedoStack] = useState<CadEntity[][]>([]);

  const [layers, setLayers] = useState<CadLayer[]>(DEFAULT_LAYERS);
  const [activeLayerId, setActiveLayerId] = useState<LayerId>('0_VISIBLE');
  const [activeTool, setActiveTool] = useState<ToolId>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Precision drafting controls
  const [snapSettings, setSnapSettings] = useState<SnapSettings>({
    enabled: true,
    endpoint: true,
    midpoint: true,
    center: true,
    quadrant: true,
    intersection: true,
    grid: true,
    gridSpacing: 5,
  });
  const [orthoLocked, setOrthoLocked] = useState<boolean>(false);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [modifyParamValue, setModifyParamValue] = useState<number>(5);
  const [fitTrigger, setFitTrigger] = useState<number>(1);

  // Material, extrusion depth, BOM, and ISO Title Block
  const [materialId, setMaterialId] = useState<MaterialId>(initialSample.materialId);
  const [thicknessMm, setThicknessMm] = useState<number>(initialSample.thicknessMm);
  const [gearParams, setGearParams] = useState<SpurGearParams>(
    initialSample.gearMeta ?? DEFAULT_GEAR_PARAMS
  );
  const [bom, setBom] = useState<BomItem[]>(initialSample.bom);
  const [titleBlock, setTitleBlock] = useState<TitleBlockData>({
    partName: initialSample.titleBlock.partName ?? initialSample.name.toUpperCase(),
    drawingNumber: initialSample.titleBlock.drawingNumber ?? initialSample.partNumber,
    revision: initialSample.titleBlock.revision ?? 'A',
    drawnBy: 'M. KOWALSKI',
    checkedBy: 'E. CHEN',
    date: '2026-12-05',
    scale: initialSample.titleBlock.scale ?? '1:1',
    materialName: ENGINEERING_MATERIALS[initialSample.materialId].code,
    finish: initialSample.titleBlock.finish ?? 'Ra 1.6 µm',
    generalTolerance: initialSample.titleBlock.generalTolerance ?? 'ISO 2768-mK',
    units: 'mm',
    projectionStandard: 'ANSI_THIRD_ANGLE',
    sheetSize: 'A3',
  });

  // Parametric Generator Modal state
  const [generatorModal, setGeneratorModal] = useState<'gear' | 'flange' | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Live Cross-Section Mechanics calculation
  const sectionProps = useMemo(() => {
    const mat = ENGINEERING_MATERIALS[materialId];
    return computeSectionProperties(entities, thicknessMm, mat.densityGcm3);
  }, [entities, thicknessMm, materialId]);

  const selectedEntity = useMemo(
    () => entities.find((e) => e.id === selectedId) ?? null,
    [entities, selectedId]
  );

  const nextBalloonNumber = useMemo(() => {
    const nums = entities
      .filter((e) => e.type === 'balloon')
      .map((e) => e.itemNumber);
    return nums.length > 0 ? Math.max(...nums) + 1 : 1;
  }, [entities]);

  const commitEntities = useCallback(
    (nextEntities: CadEntity[], nextSelectedId?: string | null) => {
      setUndoStack((prev) => [...prev.slice(-39), entities]);
      setRedoStack([]);
      setEntities(nextEntities);
      if (nextSelectedId !== undefined) {
        setSelectedId(nextSelectedId);
      }
    },
    [entities]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setRedoStack((r) => [...r, entities]);
      setEntities(previous);
      setSelectedId(null);
      return prev.slice(0, -1);
    });
  }, [entities]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u, entities]);
      setEntities(next);
      setSelectedId(null);
      return prev.slice(0, -1);
    });
  }, [entities]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedId) return;
    const target = entities.find((e) => e.id === selectedId);
    if (!target) return;
    const layer = layers.find((l) => l.id === target.layerId);
    if (layer?.locked) return;
    commitEntities(
      entities.filter((e) => e.id !== selectedId),
      null
    );
  }, [selectedId, entities, layers, commitEntities]);

  const handleUpdateEntity = useCallback(
    (updated: CadEntity) => {
      setEntities((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    },
    []
  );

  const handleSelectSample = useCallback((sampleId: string) => {
    const preset = SAMPLE_PARTS.find((p) => p.id === sampleId);
    if (!preset) return;
    setActiveSampleId(preset.id);
    setUndoStack([]);
    setRedoStack([]);
    setEntities(preset.entities);
    setSelectedId(null);
    setMaterialId(preset.materialId);
    setThicknessMm(preset.thicknessMm);
    setBom(preset.bom);
    if (preset.gearMeta) setGearParams(preset.gearMeta);
    setTitleBlock((prev) => ({
      ...prev,
      partName: preset.titleBlock.partName ?? preset.name.toUpperCase(),
      drawingNumber: preset.titleBlock.drawingNumber ?? preset.partNumber,
      revision: preset.titleBlock.revision ?? 'A',
      scale: preset.titleBlock.scale ?? '1:1',
      materialName: ENGINEERING_MATERIALS[preset.materialId].code,
      finish: preset.titleBlock.finish ?? 'Ra 1.6 µm',
      generalTolerance: preset.titleBlock.generalTolerance ?? 'ISO 2768-mK',
    }));
    setFitTrigger((n) => n + 1);
  }, []);

  const handleChangeMaterial = useCallback((id: MaterialId) => {
    setMaterialId(id);
    setTitleBlock((prev) => ({
      ...prev,
      materialName: ENGINEERING_MATERIALS[id].code,
    }));
  }, []);

  const handleGenerateGear = useCallback(
    (params: SpurGearParams, replaceExisting: boolean) => {
      const generated = generateInvoluteSpurGear(params);
      setGearParams(params);
      setThicknessMm(params.faceWidth);
      commitEntities(replaceExisting ? generated : [...entities, ...generated], null);
      if (replaceExisting) {
        setTitleBlock((prev) => ({
          ...prev,
          partName: `SPUR GEAR m=${params.module} Z=${params.teeth} (${params.pressureAngleDeg}°)`,
          drawingNumber: `DF-GR-${params.module}x${params.teeth}`,
        }));
      }
      setGeneratorModal(null);
      setActiveTab('sketcher');
      setFitTrigger((n) => n + 1);
    },
    [commitEntities, entities]
  );

  const handleGenerateFlange = useCallback(
    (params: BoltFlangeParams, replaceExisting: boolean) => {
      const generated = generateBoltCircleFlange(params);
      setThicknessMm(params.thickness);
      commitEntities(replaceExisting ? generated : [...entities, ...generated], null);
      if (replaceExisting) {
        setTitleBlock((prev) => ({
          ...prev,
          partName: `BOLT FLANGE Ø${params.outerDiameter} (${params.boltCount}×Ø${params.boltHoleDiameter})`,
          drawingNumber: `DF-FL-${params.outerDiameter}x${params.boltCount}`,
        }));
      }
      setGeneratorModal(null);
      setActiveTab('sketcher');
      setFitTrigger((n) => n + 1);
    },
    [commitEntities, entities]
  );

  // Export Handlers
  const handleExportDxf = useCallback(() => {
    const dxf = exportToDxf(entities, layers);
    triggerFileDownload(dxf, `${titleBlock.drawingNumber}.dxf`, 'application/dxf');
  }, [entities, layers, titleBlock.drawingNumber]);

  const handleExportSvg = useCallback(() => {
    const svg = exportSketchToSvg(entities, layers, titleBlock);
    triggerFileDownload(svg, `${titleBlock.drawingNumber}.svg`, 'image/svg+xml');
  }, [entities, layers, titleBlock]);

  const handleExportPng = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.toBlob((blob) => {
        if (blob) {
          triggerFileDownload(blob, `${titleBlock.drawingNumber}.png`, 'image/png');
        }
      }, 'image/png');
      return;
    }
    // Fallback: render SVG to PNG when canvas isn't mounted (e.g. on Formulas tab)
    const svg = exportSketchToSvg(entities, layers, titleBlock);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const off = document.createElement('canvas');
      off.width = 1600;
      off.height = 1120;
      const ctx = off.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, off.width, off.height);
        ctx.drawImage(img, 0, 0, off.width, off.height);
        off.toBlob((pngBlob) => {
          if (pngBlob) triggerFileDownload(pngBlob, `${titleBlock.drawingNumber}.png`, 'image/png');
          URL.revokeObjectURL(url);
        }, 'image/png');
      }
    };
    img.src = url;
  }, [entities, layers, titleBlock]);

  const handleExportBomCsv = useCallback(() => {
    const csv = exportBomToCsv(bom, titleBlock);
    triggerFileDownload(csv, `${titleBlock.drawingNumber}_BOM.csv`, 'text/csv;charset=utf-8');
  }, [bom, titleBlock]);

  // Global CAD Keyboard Shortcuts (when not typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === 'F8') {
        e.preventDefault();
        setOrthoLocked((p) => !p);
      } else if (e.key === 'F3') {
        e.preventDefault();
        setSnapSettings((s) => ({ ...s, enabled: !s.enabled }));
      } else if (e.key === 'F7') {
        e.preventDefault();
        setShowGrid((g) => !g);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (activeTab === 'sketcher' && selectedId) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (activeTab === 'sketcher' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        switch (e.key.toLowerCase()) {
          case 'v':
            setActiveTool('select');
            break;
          case 'h':
            setActiveTool('pan');
            break;
          case 'l':
            setActiveTool('line');
            break;
          case 'c':
            setActiveTool('circle');
            break;
          case 'r':
            setActiveTool('rect');
            break;
          case 'a':
            setActiveTool('arc');
            break;
          case 'f':
            setActiveTool('fillet');
            break;
          case 'k':
            setActiveTool('chamfer');
            break;
          case 'o':
            setActiveTool('offset');
            break;
          case 'm':
            setActiveTool('mirror');
            break;
          case 'd':
            setActiveTool('dim_linear');
            break;
          case 'g':
            setActiveTool('gdt');
            break;
          case 'b':
            setActiveTool('balloon');
            break;
          case 'z':
            setFitTrigger((n) => n + 1);
            break;
          case 'escape':
            setActiveTool('select');
            setSelectedId(null);
            break;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, selectedId, handleDeleteSelected, handleUndo, handleRedo]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0B0E14] text-slate-100 overflow-hidden">
      {/* Top Workspace Header */}
      <WorkspaceTabs
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        sampleParts={SAMPLE_PARTS}
        activeSampleId={activeSampleId}
        onSelectSample={handleSelectSample}
        onExportDxf={handleExportDxf}
        onExportSvg={handleExportSvg}
        onExportPng={handleExportPng}
        onExportBomCsv={handleExportBomCsv}
      />

      {/* Active Workspace View */}
      {activeTab === 'sketcher' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <TopRibbonToolbar
            activeTool={activeTool}
            onSelectTool={setActiveTool}
            snapSettings={snapSettings}
            onToggleSnap={() => setSnapSettings((s) => ({ ...s, enabled: !s.enabled }))}
            orthoLocked={orthoLocked}
            onToggleOrtho={() => setOrthoLocked((p) => !p)}
            showGrid={showGrid}
            onToggleGrid={() => setShowGrid((g) => !g)}
            onDeleteSelected={handleDeleteSelected}
            hasSelection={Boolean(selectedId)}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onZoomFit={() => setFitTrigger((n) => n + 1)}
            onOpenGearModal={() => setGeneratorModal('gear')}
            onOpenFlangeModal={() => setGeneratorModal('flange')}
            modifyParamValue={modifyParamValue}
            onChangeModifyParam={setModifyParamValue}
          />

          <main className="flex-1 flex overflow-hidden">
            <DraftingCanvas
              entities={entities}
              layers={layers}
              activeLayerId={activeLayerId}
              activeTool={activeTool}
              selectedId={selectedId}
              onSelectEntity={setSelectedId}
              onCommitEntities={commitEntities}
              snapSettings={snapSettings}
              orthoLocked={orthoLocked}
              showGrid={showGrid}
              modifyParamValue={modifyParamValue}
              fitTrigger={fitTrigger}
              canvasRefExternal={canvasRef}
              nextBalloonNumber={nextBalloonNumber}
            />

            <LayerAndPropsPanel
              layers={layers}
              activeLayerId={activeLayerId}
              onSelectActiveLayer={setActiveLayerId}
              onToggleLayerVisible={(id) =>
                setLayers((prev) =>
                  prev.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l))
                )
              }
              onToggleLayerLock={(id) =>
                setLayers((prev) =>
                  prev.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l))
                )
              }
              entities={entities}
              selectedEntity={selectedEntity}
              onUpdateEntity={handleUpdateEntity}
              onDeleteEntity={(id) => {
                commitEntities(
                  entities.filter((e) => e.id !== id),
                  null
                );
              }}
              materialId={materialId}
              onChangeMaterial={handleChangeMaterial}
              thicknessMm={thicknessMm}
              onChangeThickness={setThicknessMm}
              sectionProps={sectionProps}
            />
          </main>
        </div>
      )}

      {activeTab === 'blueprint' && (
        <BlueprintSheet
          entities={entities}
          thicknessMm={thicknessMm}
          titleBlock={titleBlock}
          onUpdateTitleBlock={(patch) => setTitleBlock((prev) => ({ ...prev, ...patch }))}
          bom={bom}
          onUpdateBom={setBom}
          sectionProps={sectionProps}
          onExportDxf={handleExportDxf}
          onExportBomCsv={handleExportBomCsv}
        />
      )}

      {activeTab === 'formulas' && (
        <FormulaInspector
          sectionProps={sectionProps}
          materialId={materialId}
          onChangeMaterial={handleChangeMaterial}
          thicknessMm={thicknessMm}
          onChangeThickness={setThicknessMm}
          gearParams={gearParams}
          onApplyGearToSketch={(params) => handleGenerateGear(params, true)}
        />
      )}

      {/* Parametric Generator Modals */}
      {generatorModal === 'gear' && (
        <ParametricGeneratorModal
          mode="gear"
          initialParams={gearParams}
          onClose={() => setGeneratorModal(null)}
          onGenerate={handleGenerateGear}
        />
      )}

      {generatorModal === 'flange' && (
        <ParametricGeneratorModal
          mode="flange"
          initialParams={{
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
          }}
          onClose={() => setGeneratorModal(null)}
          onGenerate={handleGenerateFlange}
        />
      )}
    </div>
  );
}
