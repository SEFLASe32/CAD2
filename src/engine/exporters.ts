import type { BomItem, CadEntity, CadLayer, TitleBlockData } from '../types/cad';
import { computeEntitiesBoundingBox, radToDeg } from './geometryMath';

function dxfLineTypeName(lt: CadLayer['lineType']): string {
  switch (lt) {
    case 'dashed':
      return 'DASHED';
    case 'center':
      return 'CENTER';
    case 'phantom':
      return 'PHANTOM';
    default:
      return 'CONTINUOUS';
  }
}

/**
 * Generates a standards-compliant AutoCAD R12/R2000 ASCII .DXF string
 * containing HEADER, TABLES (LTYPE + LAYER), ENTITIES, and EOF.
 * Note: Canvas Y-down coordinates are flipped to mathematical/CAD Y-up (-y).
 */
export function exportToDxf(entities: CadEntity[], layers: CadLayer[]): string {
  const lines: string[] = [];
  const push = (code: number, value: string | number) => {
    lines.push(String(code), typeof value === 'number' ? value.toFixed(4) : value);
  };

  const bbox = computeEntitiesBoundingBox(entities);

  // --- HEADER SECTION ---
  push(0, 'SECTION');
  push(2, 'HEADER');
  push(9, '$ACADVER');
  push(1, 'AC1015');
  push(9, '$INSUNITS');
  push(70, '4'); // Millimeters
  push(9, '$EXTMIN');
  push(10, bbox.minX);
  push(20, -bbox.maxY);
  push(30, 0);
  push(9, '$EXTMAX');
  push(10, bbox.maxX);
  push(20, -bbox.minY);
  push(30, 0);
  push(0, 'ENDSEC');

  // --- TABLES SECTION ---
  push(0, 'SECTION');
  push(2, 'TABLES');

  // LTYPE Table
  push(0, 'TABLE');
  push(2, 'LTYPE');
  push(70, '3');

  // CONTINUOUS
  push(0, 'LTYPE');
  push(2, 'CONTINUOUS');
  push(70, '0');
  push(3, 'Solid line');
  push(72, '65');
  push(73, '0');
  push(40, 0);

  // DASHED
  push(0, 'LTYPE');
  push(2, 'DASHED');
  push(70, '0');
  push(3, 'Dashed __ __ __');
  push(72, '65');
  push(73, '2');
  push(40, 6);
  push(49, 4);
  push(49, -2);

  // CENTER
  push(0, 'LTYPE');
  push(2, 'CENTER');
  push(70, '0');
  push(3, 'Center ____ _ ____');
  push(72, '65');
  push(73, '4');
  push(40, 14);
  push(49, 8);
  push(49, -2);
  push(49, 2);
  push(49, -2);

  push(0, 'ENDTAB');

  // LAYER Table
  push(0, 'TABLE');
  push(2, 'LAYER');
  push(70, String(layers.length));

  for (const layer of layers) {
    push(0, 'LAYER');
    push(2, layer.id);
    push(70, layer.locked ? '4' : '0');
    push(62, String(layer.visible ? layer.dxfColorIndex : -layer.dxfColorIndex));
    push(6, dxfLineTypeName(layer.lineType));
  }

  push(0, 'ENDTAB');
  push(0, 'ENDSEC');

  // --- ENTITIES SECTION ---
  push(0, 'SECTION');
  push(2, 'ENTITIES');

  const visibleLayerIds = new Set(layers.filter((l) => l.visible).map((l) => l.id));

  for (const e of entities) {
    if (!visibleLayerIds.has(e.layerId)) continue;

    switch (e.type) {
      case 'line':
        push(0, 'LINE');
        push(8, e.layerId);
        push(10, e.x1);
        push(20, -e.y1);
        push(30, 0);
        push(11, e.x2);
        push(21, -e.y2);
        push(31, 0);
        break;

      case 'circle':
        push(0, 'CIRCLE');
        push(8, e.layerId);
        push(10, e.cx);
        push(20, -e.cy);
        push(30, 0);
        push(40, e.r);
        break;

      case 'arc': {
        // Flip Y reverses angle sign and swaps start/end for CCW DXF arcs
        const startDeg = ((-radToDeg(e.endAngle)) % 360 + 360) % 360;
        const endDeg = ((-radToDeg(e.startAngle)) % 360 + 360) % 360;
        push(0, 'ARC');
        push(8, e.layerId);
        push(10, e.cx);
        push(20, -e.cy);
        push(30, 0);
        push(40, e.r);
        push(50, startDeg);
        push(51, endDeg);
        break;
      }

      case 'rect': {
        const pts = [
          { x: e.x, y: e.y },
          { x: e.x + e.width, y: e.y },
          { x: e.x + e.width, y: e.y + e.height },
          { x: e.x, y: e.y + e.height },
        ];
        push(0, 'LWPOLYLINE');
        push(8, e.layerId);
        push(90, String(pts.length));
        push(70, '1'); // Closed
        for (const p of pts) {
          push(10, p.x);
          push(20, -p.y);
        }
        break;
      }

      case 'polyline': {
        if (e.points.length < 2) break;
        push(0, 'LWPOLYLINE');
        push(8, e.layerId);
        push(90, String(e.points.length));
        push(70, e.closed ? '1' : '0');
        for (const p of e.points) {
          push(10, p.x);
          push(20, -p.y);
        }
        break;
      }

      case 'dimension': {
        // Export dimension line + numeric label
        push(0, 'LINE');
        push(8, e.layerId);
        push(10, e.p1.x);
        push(20, -e.p1.y);
        push(30, 0);
        push(11, e.p2.x);
        push(21, -e.p2.y);
        push(31, 0);

        const label = e.overrideText ?? e.value.toFixed(2);
        const mx = (e.p1.x + e.p2.x) / 2;
        const my = (e.p1.y + e.p2.y) / 2;
        push(0, 'TEXT');
        push(8, e.layerId);
        push(10, mx);
        push(20, -my + 2);
        push(30, 0);
        push(40, 3.2);
        push(1, label);
        break;
      }

      case 'gdt': {
        push(0, 'LINE');
        push(8, e.layerId);
        push(10, e.target.x);
        push(20, -e.target.y);
        push(30, 0);
        push(11, e.anchor.x);
        push(21, -e.anchor.y);
        push(31, 0);

        const text = `[${e.symbol.toUpperCase()} | ${e.diameterZone ? 'DIA ' : ''}${e.tolerance.toFixed(2)} | ${e.datumPrimary}]`;
        push(0, 'TEXT');
        push(8, e.layerId);
        push(10, e.anchor.x);
        push(20, -e.anchor.y);
        push(30, 0);
        push(40, 2.8);
        push(1, text);
        break;
      }

      case 'balloon': {
        push(0, 'LINE');
        push(8, e.layerId);
        push(10, e.target.x);
        push(20, -e.target.y);
        push(30, 0);
        push(11, e.anchor.x);
        push(21, -e.anchor.y);
        push(31, 0);

        push(0, 'CIRCLE');
        push(8, e.layerId);
        push(10, e.anchor.x);
        push(20, -e.anchor.y);
        push(30, 0);
        push(40, 4.5);

        push(0, 'TEXT');
        push(8, e.layerId);
        push(10, e.anchor.x - 1.5);
        push(20, -e.anchor.y - 1.5);
        push(30, 0);
        push(40, 3.2);
        push(1, String(e.itemNumber));
        break;
      }
    }
  }

  push(0, 'ENDSEC');
  push(0, 'EOF');

  return lines.join('\n') + '\n';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exports the active CAD entities into a crisp engineering vector .SVG file.
 */
export function exportSketchToSvg(
  entities: CadEntity[],
  layers: CadLayer[],
  titleBlock: TitleBlockData
): string {
  const bbox = computeEntitiesBoundingBox(entities);
  const pad = Math.max(25, Math.max(bbox.width, bbox.height) * 0.22);
  const vx = bbox.minX - pad;
  const vy = bbox.minY - pad;
  const vw = Math.max(80, bbox.width + pad * 2);
  const vh = Math.max(80, bbox.height + pad * 2);

  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx.toFixed(2)} ${vy.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}" width="1200" height="840">`
  );
  parts.push(`<rect x="${vx.toFixed(2)}" y="${vy.toFixed(2)}" width="${vw.toFixed(2)}" height="${vh.toFixed(2)}" fill="#FFFFFF" />`);
  parts.push(`<title>${escapeXml(titleBlock.partName)} — ${escapeXml(titleBlock.drawingNumber)}</title>`);

  const strokeForLayer = (layer: CadLayer): string => {
    if (layer.id === '0_VISIBLE') return '#0F172A';
    if (layer.id === '1_HIDDEN') return '#475569';
    if (layer.id === '2_CENTER') return '#B45309';
    if (layer.id === '3_DIMENSION') return '#0369A1';
    return '#047857';
  };

  const dashForLayer = (layer: CadLayer): string => {
    if (layer.lineType === 'dashed') return ' stroke-dasharray="3,2"';
    if (layer.lineType === 'center') return ' stroke-dasharray="8,2,2,2"';
    return '';
  };

  for (const e of entities) {
    const layer = layerMap.get(e.layerId);
    if (!layer || !layer.visible) continue;
    const stroke = strokeForLayer(layer);
    const sw = Math.max(0.35, layer.lineWidth * 0.35).toFixed(2);
    const dash = dashForLayer(layer);

    if (e.type === 'line') {
      parts.push(
        `<line x1="${e.x1.toFixed(2)}" y1="${e.y1.toFixed(2)}" x2="${e.x2.toFixed(2)}" y2="${e.y2.toFixed(2)}" stroke="${stroke}" stroke-width="${sw}"${dash} />`
      );
    } else if (e.type === 'circle') {
      parts.push(
        `<circle cx="${e.cx.toFixed(2)}" cy="${e.cy.toFixed(2)}" r="${e.r.toFixed(2)}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash} />`
      );
    } else if (e.type === 'rect') {
      parts.push(
        `<rect x="${e.x.toFixed(2)}" y="${e.y.toFixed(2)}" width="${e.width.toFixed(2)}" height="${e.height.toFixed(2)}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash} />`
      );
    } else if (e.type === 'arc') {
      const sx = e.cx + e.r * Math.cos(e.startAngle);
      const sy = e.cy + e.r * Math.sin(e.startAngle);
      const ex = e.cx + e.r * Math.cos(e.endAngle);
      const ey = e.cy + e.r * Math.sin(e.endAngle);
      const diff = ((e.endAngle - e.startAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const largeArc = diff > Math.PI ? 1 : 0;
      parts.push(
        `<path d="M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${e.r.toFixed(2)} ${e.r.toFixed(2)} 0 ${largeArc} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash} />`
      );
    } else if (e.type === 'polyline' && e.points.length >= 2) {
      const ptsStr = e.points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
      const tag = e.closed ? 'polygon' : 'polyline';
      parts.push(`<${tag} points="${ptsStr}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash} />`);
    } else if (e.type === 'dimension') {
      const label = escapeXml(e.overrideText ?? `${e.value.toFixed(2)}`);
      const mx = (e.p1.x + e.p2.x) / 2;
      const my = (e.p1.y + e.p2.y) / 2;
      parts.push(
        `<line x1="${e.p1.x.toFixed(2)}" y1="${e.p1.y.toFixed(2)}" x2="${e.p2.x.toFixed(2)}" y2="${e.p2.y.toFixed(2)}" stroke="${stroke}" stroke-width="0.45" />`,
        `<text x="${mx.toFixed(2)}" y="${(my - 2).toFixed(2)}" font-family="monospace" font-size="3.4" fill="${stroke}" text-anchor="middle">${label}</text>`
      );
    } else if (e.type === 'gdt') {
      const label = escapeXml(`${e.symbol.toUpperCase()} | ${e.diameterZone ? 'Ø' : ''}${e.tolerance.toFixed(2)} | ${e.datumPrimary}`);
      parts.push(
        `<line x1="${e.target.x.toFixed(2)}" y1="${e.target.y.toFixed(2)}" x2="${e.anchor.x.toFixed(2)}" y2="${e.anchor.y.toFixed(2)}" stroke="${stroke}" stroke-width="0.45" />`,
        `<rect x="${e.anchor.x.toFixed(2)}" y="${(e.anchor.y - 4.5).toFixed(2)}" width="34" height="6" fill="#FFFFFF" stroke="${stroke}" stroke-width="0.45" />`,
        `<text x="${(e.anchor.x + 2).toFixed(2)}" y="${(e.anchor.y - 0.5).toFixed(2)}" font-family="monospace" font-size="2.8" fill="${stroke}">${label}</text>`
      );
    } else if (e.type === 'balloon') {
      parts.push(
        `<line x1="${e.target.x.toFixed(2)}" y1="${e.target.y.toFixed(2)}" x2="${e.anchor.x.toFixed(2)}" y2="${e.anchor.y.toFixed(2)}" stroke="#0F172A" stroke-width="0.45" />`,
        `<circle cx="${e.anchor.x.toFixed(2)}" cy="${e.anchor.y.toFixed(2)}" r="4.5" fill="#FFFFFF" stroke="#0F172A" stroke-width="0.55" />`,
        `<text x="${e.anchor.x.toFixed(2)}" y="${(e.anchor.y + 1.2).toFixed(2)}" font-family="monospace" font-size="3.5" fill="#0F172A" text-anchor="middle">${e.itemNumber}</text>`
      );
    }
  }

  parts.push('</svg>');
  return parts.join('\n');
}

/**
 * Generates an RFC-4180 compliant Bill of Materials (BOM) .CSV file.
 */
export function exportBomToCsv(bom: BomItem[], titleBlock: TitleBlockData): string {
  const escapeCsv = (val: string | number): string => {
    const s = String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows: string[] = [
    `Drawing,${escapeCsv(titleBlock.drawingNumber)},Part Name,${escapeCsv(titleBlock.partName)},Rev,${escapeCsv(titleBlock.revision)}`,
    'Item No,Part Number,Description,Material,Qty,Unit Mass (kg),Total Mass (kg),Notes',
  ];

  for (const item of bom) {
    const totalMass = (item.unitMassKg * item.quantity).toFixed(3);
    rows.push(
      [
        item.itemNo,
        item.partNumber,
        item.description,
        item.material,
        item.quantity,
        item.unitMassKg.toFixed(3),
        totalMass,
        item.notes,
      ]
        .map(escapeCsv)
        .join(',')
    );
  }

  return rows.join('\n') + '\n';
}

/**
 * Triggers a browser file download cleanly using Blob URLs.
 */
export function triggerFileDownload(content: string | Blob, filename: string, mimeType: string): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
