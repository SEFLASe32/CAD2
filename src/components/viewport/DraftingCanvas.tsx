import React, { useEffect, useRef, useState, useCallback } from 'react';
import type {
  CadEntity,
  CadLayer,
  CameraState,
  GdtSymbol,
  LayerId,
  LineEntity,
  Point2D,
  SnapResult,
  SnapSettings,
  ToolId,
} from '../../types/cad';
import {
  applyOrthoLock,
  computeEntitiesBoundingBox,
  createChamferBetweenLines,
  createEntityId,
  createFilletBetweenLines,
  dist2D,
  findNearestSnap,
  hitTestEntity,
  mirrorEntity,
  offsetEntity,
  radToDeg,
} from '../../engine/geometryMath';

interface DraftingCanvasProps {
  entities: CadEntity[];
  layers: CadLayer[];
  activeLayerId: LayerId;
  activeTool: ToolId;
  selectedId: string | null;
  onSelectEntity: (id: string | null) => void;
  onCommitEntities: (nextEntities: CadEntity[], nextSelectedId?: string | null) => void;
  snapSettings: SnapSettings;
  orthoLocked: boolean;
  showGrid: boolean;
  modifyParamValue: number;
  fitTrigger: number;
  canvasRefExternal?: React.RefObject<HTMLCanvasElement | null>;
  nextBalloonNumber: number;
}

const GDT_GLYPH: Record<GdtSymbol, string> = {
  position: '⌖',
  concentricity: '◎',
  perpendicularity: '⊥',
  parallelism: '∥',
  flatness: '⏥',
  circularity: '○',
  cylindricity: '⌭',
  runout: '↗',
  profile_surface: '⌓',
};

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  angle: number,
  size = 8
): void {
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.34);
  ctx.lineTo(-size, size * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export const DraftingCanvas: React.FC<DraftingCanvasProps> = ({
  entities,
  layers,
  activeLayerId,
  activeTool,
  selectedId,
  onSelectEntity,
  onCommitEntities,
  snapSettings,
  orthoLocked,
  showGrid,
  modifyParamValue,
  fitTrigger,
  canvasRefExternal,
  nextBalloonNumber,
}) => {
  const internalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = canvasRefExternal ?? internalCanvasRef;
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [viewportSize, setViewportSize] = useState({ width: 960, height: 640 });
  const [camera, setCamera] = useState<CameraState>({ offsetX: 480, offsetY: 320, zoom: 3.4 });

  // Interactive drafting state
  const [cursorWorld, setCursorWorld] = useState<Point2D>({ x: 0, y: 0 });
  const [cursorScreen, setCursorScreen] = useState<Point2D | null>(null);
  const [activeSnap, setActiveSnap] = useState<SnapResult | null>(null);
  const [draftPoints, setDraftPoints] = useState<Point2D[]>([]);
  const [pendingLineId, setPendingLineId] = useState<string | null>(null);
  const [pendingOffsetId, setPendingOffsetId] = useState<string | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);

  const isPanningRef = useRef(false);
  const panStartRef = useRef<{ x: number; y: number; camX: number; camY: number } | null>(null);

  // Reset in-progress tool steps when active tool changes
  useEffect(() => {
    setDraftPoints([]);
    setPendingLineId(null);
    setPendingOffsetId(null);
  }, [activeTool]);

  // Spacebar temporary pan listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) {
        e.preventDefault();
        setSpacePressed(true);
      } else if (e.key === 'Escape') {
        setDraftPoints([]);
        setPendingLineId(null);
        setPendingOffsetId(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Track container dimensions with ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 50 && height > 50) {
          setViewportSize({ width: Math.floor(width), height: Math.floor(height) });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Zoom-to-fit whenever fitTrigger increments or initial mount
  const fitToExtents = useCallback(() => {
    const bbox = computeEntitiesBoundingBox(entities);
    const padFactor = 0.72;
    const zoomX = (viewportSize.width * padFactor) / Math.max(40, bbox.width);
    const zoomY = (viewportSize.height * padFactor) / Math.max(40, bbox.height);
    const nextZoom = Math.max(0.5, Math.min(18, Math.min(zoomX, zoomY)));
    setCamera({
      zoom: nextZoom,
      offsetX: viewportSize.width / 2 - bbox.cx * nextZoom,
      offsetY: viewportSize.height / 2 - bbox.cy * nextZoom,
    });
  }, [entities, viewportSize.width, viewportSize.height]);

  useEffect(() => {
    fitToExtents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitTrigger, viewportSize.width > 50 && viewportSize.height > 50]);

  const screenToWorld = useCallback(
    (sx: number, sy: number): Point2D => ({
      x: (sx - camera.offsetX) / camera.zoom,
      y: (sy - camera.offsetY) / camera.zoom,
    }),
    [camera]
  );

  const worldToScreen = useCallback(
    (wx: number, wy: number): Point2D => ({
      x: wx * camera.zoom + camera.offsetX,
      y: wy * camera.zoom + camera.offsetY,
    }),
    [camera]
  );

  const visibleLayerSet = useCallback(
    () => new Set(layers.filter((l) => l.visible).map((l) => l.id)),
    [layers]
  );

  const lockedLayerSet = useCallback(
    () => new Set(layers.filter((l) => l.locked).map((l) => l.id)),
    [layers]
  );

  const computeEffectiveWorldPoint = useCallback(
    (rawScreenX: number, rawScreenY: number): { point: Point2D; snap: SnapResult | null } => {
      const rawWorld = screenToWorld(rawScreenX, rawScreenY);
      const tolWorld = 12 / camera.zoom;
      const snap = findNearestSnap(rawWorld, entities, visibleLayerSet(), snapSettings, tolWorld);
      let pt = snap ? snap.point : rawWorld;

      if (
        orthoLocked &&
        draftPoints.length > 0 &&
        (activeTool === 'line' ||
          activeTool === 'centerline' ||
          activeTool === 'mirror' ||
          activeTool === 'dim_linear')
      ) {
        pt = applyOrthoLock(draftPoints[draftPoints.length - 1], pt);
      }

      return { point: pt, snap };
    },
    [screenToWorld, camera.zoom, entities, visibleLayerSet, snapSettings, orthoLocked, draftPoints, activeTool]
  );

  // Wheel Zoom-to-Cursor
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
    const nextZoom = Math.max(0.35, Math.min(35, camera.zoom * factor));
    const worldBefore = screenToWorld(mx, my);

    setCamera({
      zoom: nextZoom,
      offsetX: mx - worldBefore.x * nextZoom,
      offsetY: my - worldBefore.y * nextZoom,
    });
  };

  const findHitEntity = (worldPt: Point2D): CadEntity | null => {
    const visible = visibleLayerSet();
    const locked = lockedLayerSet();
    const tol = 9 / camera.zoom;
    // Search reverse order (topmost drawn first)
    for (let i = entities.length - 1; i >= 0; i--) {
      const ent = entities[i];
      if (!visible.has(ent.layerId) || locked.has(ent.layerId)) continue;
      if (hitTestEntity(ent, worldPt, tol)) return ent;
    }
    return null;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    // Middle-click or Space+drag or Pan tool
    if (e.button === 1 || activeTool === 'pan' || spacePressed) {
      e.preventDefault();
      isPanningRef.current = true;
      panStartRef.current = { x: e.clientX, y: e.clientY, camX: camera.offsetX, camY: camera.offsetY };
      return;
    }

    if (e.button !== 0) return;

    const { point: worldPt } = computeEffectiveWorldPoint(sx, sy);

    // SELECT TOOL
    if (activeTool === 'select') {
      const hit = findHitEntity(screenToWorld(sx, sy));
      onSelectEntity(hit ? hit.id : null);
      return;
    }

    // Check if active drawing layer is locked
    const activeLayer = layers.find((l) => l.id === activeLayerId);
    if (
      activeLayer?.locked &&
      (activeTool === 'line' || activeTool === 'circle' || activeTool === 'rect' || activeTool === 'arc')
    ) {
      return;
    }

    // FILLET & CHAMFER (2-line selection)
    if (activeTool === 'fillet' || activeTool === 'chamfer') {
      const hit = findHitEntity(screenToWorld(sx, sy));
      if (!hit || hit.type !== 'line') return;

      if (!pendingLineId) {
        setPendingLineId(hit.id);
        onSelectEntity(hit.id);
        return;
      }

      if (pendingLineId === hit.id) return;
      const firstLine = entities.find((en) => en.id === pendingLineId);
      if (!firstLine || firstLine.type !== 'line') {
        setPendingLineId(hit.id);
        return;
      }

      if (activeTool === 'fillet') {
        const res = createFilletBetweenLines(firstLine as LineEntity, hit, modifyParamValue);
        if (res) {
          const next = entities
            .map((en) => {
              if (en.id === firstLine.id) return res.updatedA;
              if (en.id === hit.id) return res.updatedB;
              return en;
            })
            .concat(res.arc);
          onCommitEntities(next, res.arc.id);
        }
      } else {
        const res = createChamferBetweenLines(firstLine as LineEntity, hit, modifyParamValue, modifyParamValue);
        if (res) {
          const next = entities
            .map((en) => {
              if (en.id === firstLine.id) return res.updatedA;
              if (en.id === hit.id) return res.updatedB;
              return en;
            })
            .concat(res.chamferLine);
          onCommitEntities(next, res.chamferLine.id);
        }
      }
      setPendingLineId(null);
      return;
    }

    // OFFSET TOOL (Step 1: pick entity; Step 2: pick side)
    if (activeTool === 'offset') {
      if (!pendingOffsetId) {
        const hit = findHitEntity(screenToWorld(sx, sy));
        if (hit) {
          setPendingOffsetId(hit.id);
          onSelectEntity(hit.id);
        }
        return;
      }
      const target = entities.find((en) => en.id === pendingOffsetId);
      if (target) {
        const offsetted = offsetEntity(target, modifyParamValue, worldPt);
        if (offsetted) {
          onCommitEntities([...entities, offsetted], offsetted.id);
        }
      }
      setPendingOffsetId(null);
      return;
    }

    // MIRROR TOOL (requires selected entity, then 2 points for mirror axis)
    if (activeTool === 'mirror') {
      if (!selectedId) {
        const hit = findHitEntity(screenToWorld(sx, sy));
        if (hit) onSelectEntity(hit.id);
        return;
      }
      if (draftPoints.length === 0) {
        setDraftPoints([worldPt]);
      } else {
        const target = entities.find((en) => en.id === selectedId);
        if (target && dist2D(draftPoints[0], worldPt) > 0.5) {
          const mirrored = mirrorEntity(target, draftPoints[0], worldPt);
          onCommitEntities([...entities, mirrored], mirrored.id);
        }
        setDraftPoints([]);
      }
      return;
    }

    // LINE / CENTERLINE
    if (activeTool === 'line' || activeTool === 'centerline') {
      if (draftPoints.length === 0) {
        setDraftPoints([worldPt]);
      } else {
        const p1 = draftPoints[0];
        if (dist2D(p1, worldPt) > 0.25) {
          const newLine: CadEntity = {
            id: createEntityId(activeTool === 'centerline' ? 'cl' : 'line'),
            type: 'line',
            layerId: activeTool === 'centerline' ? '2_CENTER' : activeLayerId,
            x1: p1.x,
            y1: p1.y,
            x2: worldPt.x,
            y2: worldPt.y,
            name: activeTool === 'centerline' ? 'Centerline' : 'Line',
          };
          onCommitEntities([...entities, newLine], newLine.id);
        }
        setDraftPoints([]);
      }
      return;
    }

    // CIRCLE (Center -> Edge)
    if (activeTool === 'circle') {
      if (draftPoints.length === 0) {
        setDraftPoints([worldPt]);
      } else {
        const r = dist2D(draftPoints[0], worldPt);
        if (r > 0.5) {
          const newCircle: CadEntity = {
            id: createEntityId('circle'),
            type: 'circle',
            layerId: activeLayerId,
            cx: draftPoints[0].x,
            cy: draftPoints[0].y,
            r,
            name: `Circle Ø${(r * 2).toFixed(1)}`,
          };
          onCommitEntities([...entities, newCircle], newCircle.id);
        }
        setDraftPoints([]);
      }
      return;
    }

    // RECTANGLE (Corner 1 -> Corner 2)
    if (activeTool === 'rect') {
      if (draftPoints.length === 0) {
        setDraftPoints([worldPt]);
      } else {
        const p1 = draftPoints[0];
        const x = Math.min(p1.x, worldPt.x);
        const y = Math.min(p1.y, worldPt.y);
        const width = Math.abs(worldPt.x - p1.x);
        const height = Math.abs(worldPt.y - p1.y);
        if (width > 0.5 && height > 0.5) {
          const newRect: CadEntity = {
            id: createEntityId('rect'),
            type: 'rect',
            layerId: activeLayerId,
            x,
            y,
            width,
            height,
            name: `Rect ${width.toFixed(1)}×${height.toFixed(1)}`,
          };
          onCommitEntities([...entities, newRect], newRect.id);
        }
        setDraftPoints([]);
      }
      return;
    }

    // ARC (Center -> Start -> End)
    if (activeTool === 'arc') {
      if (draftPoints.length < 2) {
        setDraftPoints([...draftPoints, worldPt]);
      } else {
        const [center, startPt] = draftPoints;
        const r = dist2D(center, startPt);
        if (r > 0.5) {
          const startAngle = Math.atan2(startPt.y - center.y, startPt.x - center.x);
          const endAngle = Math.atan2(worldPt.y - center.y, worldPt.x - center.x);
          const newArc: CadEntity = {
            id: createEntityId('arc'),
            type: 'arc',
            layerId: activeLayerId,
            cx: center.x,
            cy: center.y,
            r,
            startAngle,
            endAngle,
            name: `Arc R${r.toFixed(1)}`,
          };
          onCommitEntities([...entities, newArc], newArc.id);
        }
        setDraftPoints([]);
      }
      return;
    }

    // LINEAR DIMENSION (P1 -> P2)
    if (activeTool === 'dim_linear') {
      if (draftPoints.length === 0) {
        setDraftPoints([worldPt]);
      } else {
        const p1 = draftPoints[0];
        const val = dist2D(p1, worldPt);
        if (val > 0.5) {
          const dim: CadEntity = {
            id: createEntityId('dim'),
            type: 'dimension',
            layerId: '3_DIMENSION',
            kind: 'linear',
            p1,
            p2: worldPt,
            offset: 12,
            value: val,
          };
          onCommitEntities([...entities, dim], dim.id);
        }
        setDraftPoints([]);
      }
      return;
    }

    // RADIAL / DIAMETER DIMENSION (Click circle/arc or 2 points)
    if (activeTool === 'dim_radial') {
      const hit = findHitEntity(screenToWorld(sx, sy));
      if (hit && (hit.type === 'circle' || hit.type === 'arc')) {
        const angle = Math.atan2(worldPt.y - hit.cy, worldPt.x - hit.cx);
        const edgePt = { x: hit.cx + hit.r * Math.cos(angle), y: hit.cy + hit.r * Math.sin(angle) };
        const isCircle = hit.type === 'circle';
        const dim: CadEntity = {
          id: createEntityId('dim_r'),
          type: 'dimension',
          layerId: '3_DIMENSION',
          kind: isCircle ? 'diameter' : 'radial',
          p1: { x: hit.cx, y: hit.cy },
          p2: edgePt,
          offset: 14,
          value: isCircle ? hit.r * 2 : hit.r,
          overrideText: isCircle ? `Ø${(hit.r * 2).toFixed(2)}` : `R${hit.r.toFixed(2)}`,
        };
        onCommitEntities([...entities, dim], dim.id);
      } else if (draftPoints.length === 0) {
        setDraftPoints([worldPt]);
      } else {
        const r = dist2D(draftPoints[0], worldPt);
        if (r > 0.5) {
          const dim: CadEntity = {
            id: createEntityId('dim_r'),
            type: 'dimension',
            layerId: '3_DIMENSION',
            kind: 'radial',
            p1: draftPoints[0],
            p2: worldPt,
            offset: 12,
            value: r,
            overrideText: `R${r.toFixed(2)}`,
          };
          onCommitEntities([...entities, dim], dim.id);
        }
        setDraftPoints([]);
      }
      return;
    }

    // ANGULAR DIMENSION (Vertex -> Ray1 -> Ray2)
    if (activeTool === 'dim_angle') {
      if (draftPoints.length < 2) {
        setDraftPoints([...draftPoints, worldPt]);
      } else {
        const [vertex, ray1] = draftPoints;
        const a1 = Math.atan2(ray1.y - vertex.y, ray1.x - vertex.x);
        const a2 = Math.atan2(worldPt.y - vertex.y, worldPt.x - vertex.x);
        let diff = Math.abs(radToDeg(a2 - a1));
        if (diff > 180) diff = 360 - diff;
        const dim: CadEntity = {
          id: createEntityId('dim_ang'),
          type: 'dimension',
          layerId: '3_DIMENSION',
          kind: 'angular',
          p1: ray1,
          p2: worldPt,
          p3: vertex,
          offset: 16,
          value: diff,
          overrideText: `${diff.toFixed(1)}°`,
        };
        onCommitEntities([...entities, dim], dim.id);
        setDraftPoints([]);
      }
      return;
    }

    // GD&T FEATURE CONTROL FRAME (Target point -> Frame anchor)
    if (activeTool === 'gdt') {
      if (draftPoints.length === 0) {
        setDraftPoints([worldPt]);
      } else {
        const frame: CadEntity = {
          id: createEntityId('gdt'),
          type: 'gdt',
          layerId: '4_GDT',
          target: draftPoints[0],
          anchor: worldPt,
          symbol: 'position',
          diameterZone: true,
          tolerance: 0.05,
          materialCondition: 'MMC',
          datumPrimary: 'A',
          datumSecondary: 'B',
          name: 'GD&T Callout',
        };
        onCommitEntities([...entities, frame], frame.id);
        setDraftPoints([]);
      }
      return;
    }

    // BALLOON CALLOUT (Target point -> Balloon anchor)
    if (activeTool === 'balloon') {
      if (draftPoints.length === 0) {
        setDraftPoints([worldPt]);
      } else {
        const balloon: CadEntity = {
          id: createEntityId('bal'),
          type: 'balloon',
          layerId: '3_DIMENSION',
          itemNumber: nextBalloonNumber,
          target: draftPoints[0],
          anchor: worldPt,
          label: `Item ${nextBalloonNumber}`,
        };
        onCommitEntities([...entities, balloon], balloon.id);
        setDraftPoints([]);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    setCursorScreen({ x: sx, y: sy });

    if (isPanningRef.current && panStartRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setCamera((prev) => ({
        ...prev,
        offsetX: panStartRef.current!.camX + dx,
        offsetY: panStartRef.current!.camY + dy,
      }));
      return;
    }

    const { point, snap } = computeEffectiveWorldPoint(sx, sy);
    setCursorWorld(point);
    setActiveSnap(snap);
  };

  const handleMouseUp = () => {
    isPanningRef.current = false;
    panStartRef.current = null;
  };

  const handleMouseLeave = () => {
    isPanningRef.current = false;
    panStartRef.current = null;
    setCursorScreen(null);
  };

  // --- MAIN HIGH-DPI CANVAS 2D RENDER LOOP ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const { width, height } = viewportSize;
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Background
    ctx.fillStyle = '#0B0E14';
    ctx.fillRect(0, 0, width, height);

    // 2. Dynamic Engineering Grid
    if (showGrid) {
      let minorStep = 5; // mm
      if (camera.zoom < 1.2) minorStep = 20;
      else if (camera.zoom < 2.2) minorStep = 10;
      else if (camera.zoom > 10) minorStep = 1;
      else if (camera.zoom > 5) minorStep = 2;
      const majorStep = minorStep * 5;

      const worldLeft = -camera.offsetX / camera.zoom;
      const worldTop = -camera.offsetY / camera.zoom;
      const worldRight = (width - camera.offsetX) / camera.zoom;
      const worldBottom = (height - camera.offsetY) / camera.zoom;

      const startX = Math.floor(worldLeft / minorStep) * minorStep;
      const startY = Math.floor(worldTop / minorStep) * minorStep;

      ctx.lineWidth = 1;
      for (let x = startX; x <= worldRight; x += minorStep) {
        const sx = Math.round(x * camera.zoom + camera.offsetX) + 0.5;
        const isMajor = Math.abs(Math.round(x) % majorStep) < 1e-4;
        ctx.strokeStyle = isMajor ? '#1A2334' : '#111824';
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
        ctx.stroke();
      }
      for (let y = startY; y <= worldBottom; y += minorStep) {
        const sy = Math.round(y * camera.zoom + camera.offsetY) + 0.5;
        const isMajor = Math.abs(Math.round(y) % majorStep) < 1e-4;
        ctx.strokeStyle = isMajor ? '#1A2334' : '#111824';
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
        ctx.stroke();
      }
    }

    // 3. World Origin Axes (X red-amber subtle, Y emerald subtle)
    const origin = worldToScreen(0, 0);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, origin.y);
    ctx.lineTo(width, origin.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.28)';
    ctx.beginPath();
    ctx.moveTo(origin.x, 0);
    ctx.lineTo(origin.x, height);
    ctx.stroke();

    // Origin triad mark
    ctx.fillStyle = '#64748B';
    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.fillText('0,0', origin.x + 5, origin.y - 5);

    // 4. Render CAD Entities grouped by layer rules
    const layerMap = new Map(layers.map((l) => [l.id, l]));

    const applyLayerStroke = (layer: CadLayer, isSelected: boolean, isPending: boolean) => {
      ctx.strokeStyle = isPending ? '#F59E0B' : isSelected ? '#22D3EE' : layer.color;
      ctx.fillStyle = isPending ? '#F59E0B' : isSelected ? '#22D3EE' : layer.color;
      ctx.lineWidth = isSelected || isPending ? layer.lineWidth + 1.1 : layer.lineWidth;
      if (layer.lineType === 'dashed') ctx.setLineDash([7, 4]);
      else if (layer.lineType === 'center') ctx.setLineDash([14, 4, 3, 4]);
      else ctx.setLineDash([]);
    };

    for (const ent of entities) {
      const layer = layerMap.get(ent.layerId);
      if (!layer || !layer.visible) continue;

      const isSelected = ent.id === selectedId;
      const isPending = ent.id === pendingLineId || ent.id === pendingOffsetId;

      ctx.save();
      applyLayerStroke(layer, isSelected, isPending);

      if (ent.type === 'line') {
        const a = worldToScreen(ent.x1, ent.y1);
        const b = worldToScreen(ent.x2, ent.y2);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (ent.type === 'circle') {
        const c = worldToScreen(ent.cx, ent.cy);
        const rPx = Math.max(0.5, ent.r * camera.zoom);
        ctx.beginPath();
        ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2);
        ctx.stroke();
      } else if (ent.type === 'arc') {
        const c = worldToScreen(ent.cx, ent.cy);
        const rPx = Math.max(0.5, ent.r * camera.zoom);
        ctx.beginPath();
        ctx.arc(c.x, c.y, rPx, ent.startAngle, ent.endAngle, Boolean(ent.ccw));
        ctx.stroke();
      } else if (ent.type === 'rect') {
        const p = worldToScreen(ent.x, ent.y);
        ctx.strokeRect(p.x, p.y, ent.width * camera.zoom, ent.height * camera.zoom);
      } else if (ent.type === 'polyline' && ent.points.length >= 2) {
        ctx.beginPath();
        const first = worldToScreen(ent.points[0].x, ent.points[0].y);
        ctx.moveTo(first.x, first.y);
        for (let i = 1; i < ent.points.length; i++) {
          const p = worldToScreen(ent.points[i].x, ent.points[i].y);
          ctx.lineTo(p.x, p.y);
        }
        if (ent.closed) ctx.closePath();
        ctx.stroke();
      } else if (ent.type === 'dimension') {
        ctx.setLineDash([]);
        ctx.lineWidth = isSelected ? 1.8 : 1.1;
        const s1 = worldToScreen(ent.p1.x, ent.p1.y);
        const s2 = worldToScreen(ent.p2.x, ent.p2.y);

        if (ent.kind === 'linear') {
          const dx = s2.x - s1.x;
          const dy = s2.y - s1.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const offPx = ent.offset * Math.min(camera.zoom, 2.2);

          const d1 = { x: s1.x + nx * offPx, y: s1.y + ny * offPx };
          const d2 = { x: s2.x + nx * offPx, y: s2.y + ny * offPx };

          // Extension lines
          ctx.strokeStyle = isSelected ? '#22D3EE' : 'rgba(56, 189, 248, 0.55)';
          ctx.beginPath();
          ctx.moveTo(s1.x, s1.y);
          ctx.lineTo(d1.x + nx * 4, d1.y + ny * 4);
          ctx.moveTo(s2.x, s2.y);
          ctx.lineTo(d2.x + nx * 4, d2.y + ny * 4);
          ctx.stroke();

          // Main dimension line
          ctx.strokeStyle = isSelected ? '#22D3EE' : layer.color;
          ctx.beginPath();
          ctx.moveTo(d1.x, d1.y);
          ctx.lineTo(d2.x, d2.y);
          ctx.stroke();

          const ang = Math.atan2(d2.y - d1.y, d2.x - d1.x);
          drawArrowhead(ctx, d1.x, d1.y, ang + Math.PI, 7);
          drawArrowhead(ctx, d2.x, d2.y, ang, 7);

          const label = ent.overrideText ?? `${ent.value.toFixed(2)}`;
          const midX = (d1.x + d2.x) / 2;
          const midY = (d1.y + d2.y) / 2;
          ctx.font = '500 11px "IBM Plex Mono", monospace';
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = '#0B0E14';
          ctx.fillRect(midX - tw / 2 - 4, midY - 8, tw + 8, 16);
          ctx.fillStyle = isSelected ? '#22D3EE' : '#7DD3FC';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, midX, midY);
        } else if (ent.kind === 'diameter' || ent.kind === 'radial') {
          const ang = Math.atan2(s2.y - s1.y, s2.x - s1.x);
          const extLen = Math.max(22, ent.offset * 1.6);
          const leaderEnd = {
            x: s2.x + Math.cos(ang) * extLen,
            y: s2.y + Math.sin(ang) * extLen,
          };
          const horizDir = Math.cos(ang) >= 0 ? 1 : -1;
          const shoulder = { x: leaderEnd.x + horizDir * 24, y: leaderEnd.y };

          ctx.beginPath();
          ctx.moveTo(s2.x, s2.y);
          ctx.lineTo(leaderEnd.x, leaderEnd.y);
          ctx.lineTo(shoulder.x, shoulder.y);
          ctx.stroke();
          drawArrowhead(ctx, s2.x, s2.y, ang + Math.PI, 7);

          const label =
            ent.overrideText ??
            (ent.kind === 'diameter' ? `Ø${ent.value.toFixed(2)}` : `R${ent.value.toFixed(2)}`);
          ctx.font = '500 11px "IBM Plex Mono", monospace';
          ctx.fillStyle = isSelected ? '#22D3EE' : '#7DD3FC';
          ctx.textAlign = horizDir > 0 ? 'left' : 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, shoulder.x + horizDir * 5, shoulder.y);
        } else if (ent.kind === 'angular' && ent.p3) {
          const sv = worldToScreen(ent.p3.x, ent.p3.y);
          const a1 = Math.atan2(s1.y - sv.y, s1.x - sv.x);
          const a2 = Math.atan2(s2.y - sv.y, s2.x - sv.x);
          const rArc = Math.max(26, Math.min(dist2D(sv, s1), dist2D(sv, s2)) * 0.65);

          ctx.beginPath();
          ctx.moveTo(sv.x, sv.y);
          ctx.lineTo(s1.x, s1.y);
          ctx.moveTo(sv.x, sv.y);
          ctx.lineTo(s2.x, s2.y);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(sv.x, sv.y, rArc, Math.min(a1, a2), Math.max(a1, a2));
          ctx.stroke();

          const midA = (a1 + a2) / 2;
          const lx = sv.x + Math.cos(midA) * (rArc + 14);
          const ly = sv.y + Math.sin(midA) * (rArc + 14);
          ctx.font = '500 11px "IBM Plex Mono", monospace';
          ctx.fillStyle = isSelected ? '#22D3EE' : '#7DD3FC';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ent.overrideText ?? `${ent.value.toFixed(1)}°`, lx, ly);
        }
      } else if (ent.type === 'gdt') {
        ctx.setLineDash([]);
        const st = worldToScreen(ent.target.x, ent.target.y);
        const sa = worldToScreen(ent.anchor.x, ent.anchor.y);

        // Leader line from target to frame
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(sa.x, sa.y);
        ctx.stroke();
        drawArrowhead(ctx, st.x, st.y, Math.atan2(st.y - sa.y, st.x - sa.x), 7);

        // Build Feature Control Frame compartments
        const cells: string[] = [
          GDT_GLYPH[ent.symbol],
          `${ent.diameterZone ? 'Ø' : ''}${ent.tolerance.toFixed(2)}${
            ent.materialCondition === 'MMC' ? ' Ⓜ' : ent.materialCondition === 'LMC' ? ' Ⓛ' : ''
          }`,
          ent.datumPrimary,
        ];
        if (ent.datumSecondary) cells.push(ent.datumSecondary);
        if (ent.datumTertiary) cells.push(ent.datumTertiary);

        ctx.font = '600 11px "IBM Plex Mono", monospace';
        const cellWidths = cells.map((c, idx) =>
          Math.max(idx === 0 ? 22 : 20, ctx.measureText(c).width + 12)
        );
        const totalW = cellWidths.reduce((a, b) => a + b, 0);
        const boxH = 22;
        const bx = sa.x;
        const by = sa.y - boxH / 2;

        ctx.fillStyle = '#0D1518';
        ctx.fillRect(bx, by, totalW, boxH);
        ctx.strokeStyle = isSelected ? '#22D3EE' : layer.color;
        ctx.lineWidth = isSelected ? 1.8 : 1.25;
        ctx.strokeRect(bx, by, totalW, boxH);

        let curX = bx;
        ctx.fillStyle = isSelected ? '#67E8F9' : '#6EE7B7';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < cells.length; i++) {
          if (i > 0) {
            ctx.beginPath();
            ctx.moveTo(curX, by);
            ctx.lineTo(curX, by + boxH);
            ctx.stroke();
          }
          ctx.fillText(cells[i], curX + cellWidths[i] / 2, by + boxH / 2 + 0.5);
          curX += cellWidths[i];
        }
      } else if (ent.type === 'balloon') {
        ctx.setLineDash([]);
        const st = worldToScreen(ent.target.x, ent.target.y);
        const sa = worldToScreen(ent.anchor.x, ent.anchor.y);
        const r = 11;

        ctx.strokeStyle = isSelected ? '#22D3EE' : '#E2E8F0';
        ctx.fillStyle = isSelected ? '#22D3EE' : '#E2E8F0';
        ctx.lineWidth = isSelected ? 1.8 : 1.2;

        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(sa.x, sa.y);
        ctx.stroke();

        // Target dot
        ctx.beginPath();
        ctx.arc(st.x, st.y, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Balloon circle
        ctx.fillStyle = '#0B0E14';
        ctx.beginPath();
        ctx.arc(sa.x, sa.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isSelected ? '#67E8F9' : '#F8FAFC';
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(ent.itemNumber), sa.x, sa.y + 0.5);
      }

      ctx.restore();
    }

    // 5. Live Rubber-Band Preview for Active Drawing Tool
    if (draftPoints.length > 0 && cursorScreen) {
      const curScr = worldToScreen(cursorWorld.x, cursorWorld.y);
      ctx.save();
      ctx.strokeStyle = '#22D3EE';
      ctx.fillStyle = '#22D3EE';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);

      const p0 = worldToScreen(draftPoints[0].x, draftPoints[0].y);

      if (
        activeTool === 'line' ||
        activeTool === 'centerline' ||
        activeTool === 'mirror' ||
        activeTool === 'dim_linear' ||
        activeTool === 'gdt' ||
        activeTool === 'balloon'
      ) {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(curScr.x, curScr.y);
        ctx.stroke();

        const lenMm = dist2D(draftPoints[0], cursorWorld);
        const angleDeg = radToDeg(
          Math.atan2(cursorWorld.y - draftPoints[0].y, cursorWorld.x - draftPoints[0].x)
        );
        ctx.setLineDash([]);
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#0B0E14';
        const txt = `L ${lenMm.toFixed(2)} mm · ${angleDeg.toFixed(1)}°`;
        const tw = ctx.measureText(txt).width;
        ctx.fillRect((p0.x + curScr.x) / 2 - tw / 2 - 5, (p0.y + curScr.y) / 2 - 22, tw + 10, 18);
        ctx.fillStyle = '#67E8F9';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, (p0.x + curScr.x) / 2, (p0.y + curScr.y) / 2 - 13);
      } else if (activeTool === 'circle' || activeTool === 'dim_radial') {
        const rPx = dist2D(p0, curScr);
        ctx.beginPath();
        ctx.arc(p0.x, p0.y, rPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(curScr.x, curScr.y);
        ctx.stroke();

        const rMm = dist2D(draftPoints[0], cursorWorld);
        ctx.setLineDash([]);
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#67E8F9';
        ctx.fillText(`R ${rMm.toFixed(2)} (Ø${(rMm * 2).toFixed(2)})`, curScr.x + 10, curScr.y - 8);
      } else if (activeTool === 'rect') {
        ctx.strokeRect(
          Math.min(p0.x, curScr.x),
          Math.min(p0.y, curScr.y),
          Math.abs(curScr.x - p0.x),
          Math.abs(curScr.y - p0.y)
        );
        const wMm = Math.abs(cursorWorld.x - draftPoints[0].x);
        const hMm = Math.abs(cursorWorld.y - draftPoints[0].y);
        ctx.setLineDash([]);
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#67E8F9';
        ctx.fillText(`${wMm.toFixed(1)} × ${hMm.toFixed(1)} mm`, curScr.x + 10, curScr.y - 8);
      } else if (activeTool === 'arc') {
        if (draftPoints.length === 1) {
          const rPx = dist2D(p0, curScr);
          ctx.beginPath();
          ctx.arc(p0.x, p0.y, rPx, 0, Math.PI * 2);
          ctx.stroke();
        } else if (draftPoints.length === 2) {
          const p1 = worldToScreen(draftPoints[1].x, draftPoints[1].y);
          const rPx = dist2D(p0, p1);
          const sa = Math.atan2(p1.y - p0.y, p1.x - p0.x);
          const ea = Math.atan2(curScr.y - p0.y, curScr.x - p0.x);
          ctx.beginPath();
          ctx.arc(p0.x, p0.y, rPx, sa, ea);
          ctx.stroke();
        }
      } else if (activeTool === 'dim_angle') {
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(curScr.x, curScr.y);
        if (draftPoints.length === 2) {
          const p1 = worldToScreen(draftPoints[1].x, draftPoints[1].y);
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. O-SNAP Visual Glyph Indicator
    if (activeSnap && cursorScreen && activeTool !== 'pan') {
      const sp = worldToScreen(activeSnap.point.x, activeSnap.point.y);
      ctx.save();
      ctx.strokeStyle = activeSnap.type === 'grid' ? '#64748B' : '#10B981';
      ctx.lineWidth = 1.6;
      const sz = 6;

      if (activeSnap.type === 'endpoint') {
        ctx.strokeRect(sp.x - sz, sp.y - sz, sz * 2, sz * 2);
      } else if (activeSnap.type === 'midpoint') {
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y - sz - 1);
        ctx.lineTo(sp.x + sz + 1, sp.y + sz);
        ctx.lineTo(sp.x - sz - 1, sp.y + sz);
        ctx.closePath();
        ctx.stroke();
      } else if (activeSnap.type === 'center') {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sz, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sp.x - sz - 2, sp.y);
        ctx.lineTo(sp.x + sz + 2, sp.y);
        ctx.moveTo(sp.x, sp.y - sz - 2);
        ctx.lineTo(sp.x, sp.y + sz + 2);
        ctx.stroke();
      } else if (activeSnap.type === 'quadrant') {
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y - sz - 1);
        ctx.lineTo(sp.x + sz + 1, sp.y);
        ctx.lineTo(sp.x, sp.y + sz + 1);
        ctx.lineTo(sp.x - sz - 1, sp.y);
        ctx.closePath();
        ctx.stroke();
      } else if (activeSnap.type === 'intersection') {
        ctx.beginPath();
        ctx.moveTo(sp.x - sz, sp.y - sz);
        ctx.lineTo(sp.x + sz, sp.y + sz);
        ctx.moveTo(sp.x + sz, sp.y - sz);
        ctx.lineTo(sp.x - sz, sp.y + sz);
        ctx.stroke();
      } else if (activeSnap.type === 'grid') {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (activeSnap.type !== 'grid') {
        ctx.font = '600 9px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#34D399';
        ctx.fillText(activeSnap.type.toUpperCase(), sp.x + 10, sp.y - 8);
      }
      ctx.restore();
    }

    // 7. Full-Viewport CAD Crosshair Cursor
    if (cursorScreen && activeTool !== 'pan' && !spacePressed) {
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(cursorScreen.y) + 0.5);
      ctx.lineTo(width, Math.round(cursorScreen.y) + 0.5);
      ctx.moveTo(Math.round(cursorScreen.x) + 0.5, 0);
      ctx.lineTo(Math.round(cursorScreen.x) + 0.5, height);
      ctx.stroke();

      // Center aperture pick-box
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.6)';
      ctx.strokeRect(cursorScreen.x - 4, cursorScreen.y - 4, 8, 8);
      ctx.restore();
    }

    // 8. Scale Bar (bottom-right of canvas)
    const targetPx = 80;
    const rawMm = targetPx / camera.zoom;
    const niceSteps = [1, 2, 5, 10, 20, 25, 50, 100, 200];
    const scaleMm = niceSteps.find((s) => s >= rawMm) ?? 200;
    const scalePx = scaleMm * camera.zoom;
    const sbX = width - scalePx - 20;
    const sbY = height - 20;

    ctx.save();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sbX, sbY - 4);
    ctx.lineTo(sbX, sbY);
    ctx.lineTo(sbX + scalePx, sbY);
    ctx.lineTo(sbX + scalePx, sbY - 4);
    ctx.stroke();
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${scaleMm} mm`, sbX + scalePx / 2, sbY - 7);
    ctx.restore();

    ctx.restore();
  }, [
    viewportSize,
    camera,
    entities,
    layers,
    selectedId,
    pendingLineId,
    pendingOffsetId,
    draftPoints,
    cursorWorld,
    cursorScreen,
    activeSnap,
    activeTool,
    showGrid,
    spacePressed,
    worldToScreen,
    canvasRef,
  ]);

  const toolInstruction = (): string => {
    switch (activeTool) {
      case 'select':
        return 'Click entity to select & edit properties · Scroll to zoom · Space+Drag to pan';
      case 'pan':
        return 'Drag viewport to pan · Scroll to zoom';
      case 'line':
        return draftPoints.length === 0 ? 'LINE: Specify first point' : 'LINE: Specify endpoint (F8 Ortho)';
      case 'centerline':
        return draftPoints.length === 0 ? 'CENTERLINE: Specify start point' : 'CENTERLINE: Specify endpoint';
      case 'circle':
        return draftPoints.length === 0 ? 'CIRCLE: Specify center point' : 'CIRCLE: Specify radius point';
      case 'rect':
        return draftPoints.length === 0 ? 'RECTANGLE: Specify first corner' : 'RECTANGLE: Specify opposite corner';
      case 'arc':
        return draftPoints.length === 0
          ? 'ARC: Specify center point'
          : draftPoints.length === 1
          ? 'ARC: Specify start point on radius'
          : 'ARC: Specify end angle';
      case 'fillet':
        return pendingLineId
          ? `FILLET (R=${modifyParamValue} mm): Select second intersecting line`
          : `FILLET (R=${modifyParamValue} mm): Select first line`;
      case 'chamfer':
        return pendingLineId
          ? `CHAMFER (D=${modifyParamValue} mm): Select second intersecting line`
          : `CHAMFER (D=${modifyParamValue} mm): Select first line`;
      case 'offset':
        return pendingOffsetId
          ? `OFFSET (${modifyParamValue} mm): Click side to place offset copy`
          : `OFFSET (${modifyParamValue} mm): Select entity to offset`;
      case 'mirror':
        return !selectedId
          ? 'MIRROR: Select an entity first'
          : draftPoints.length === 0
          ? 'MIRROR: Specify first point of mirror axis'
          : 'MIRROR: Specify second point of mirror axis';
      case 'dim_linear':
        return draftPoints.length === 0 ? 'LINEAR DIM: Pick first point' : 'LINEAR DIM: Pick second point';
      case 'dim_radial':
        return 'RADIAL / DIA DIM: Click a circle or arc (or pick center then radius)';
      case 'dim_angle':
        return draftPoints.length === 0
          ? 'ANGLE DIM: Specify vertex point'
          : draftPoints.length === 1
          ? 'ANGLE DIM: Specify first ray point'
          : 'ANGLE DIM: Specify second ray point';
      case 'gdt':
        return draftPoints.length === 0 ? 'GD&T FRAME: Click feature target' : 'GD&T FRAME: Place control frame';
      case 'balloon':
        return draftPoints.length === 0
          ? `BALLOON #${nextBalloonNumber}: Click target edge`
          : `BALLOON #${nextBalloonNumber}: Place callout bubble`;
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative flex-1 bg-[#0B0E14] overflow-hidden select-none"
      data-testid="cad-viewport-container"
    >
      <canvas
        ref={canvasRef}
        data-testid="cad-drafting-canvas"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        style={{ width: viewportSize.width, height: viewportSize.height }}
        className={`block ${
          activeTool === 'pan' || spacePressed ? 'cursor-grab active:cursor-grabbing' : 'cursor-none'
        }`}
      />

      {/* Top-Left Live Tool Prompt */}
      <div className="pointer-events-none absolute top-3 left-3 bg-[#111620]/90 border border-[#232C3D] rounded px-3 py-1.5 text-xs text-slate-200 backdrop-blur-xs">
        {toolInstruction()}
      </div>

      {/* Bottom-Left Live Coordinate HUD */}
      <div className="pointer-events-none absolute bottom-3 left-3 bg-[#111620]/92 border border-[#232C3D] rounded px-3 py-1.5 flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-300">
        <span>
          X <strong className="text-slate-100">{cursorWorld.x.toFixed(2)}</strong>
        </span>
        <span className="text-slate-600">·</span>
        <span>
          Y <strong className="text-slate-100">{(-cursorWorld.y).toFixed(2)}</strong>
        </span>
        <span className="text-slate-600">·</span>
        <span>
          Zoom <strong className="text-cyan-300">{Math.round((camera.zoom / 3.4) * 100)}%</strong>
        </span>
        {orthoLocked && (
          <>
            <span className="text-slate-600">·</span>
            <span className="text-amber-400">ORTHO 90°</span>
          </>
        )}
        {snapSettings.enabled && activeSnap && (
          <>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400">SNAP: {activeSnap.type.toUpperCase()}</span>
          </>
        )}
      </div>
    </div>
  );
};
