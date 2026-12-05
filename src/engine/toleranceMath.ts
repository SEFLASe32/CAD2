export type IsoFitDesignation =
  | 'H7/f7'
  | 'H7/g6'
  | 'H7/h6'
  | 'H7/js6'
  | 'H7/k6'
  | 'H7/m6'
  | 'H7/p6'
  | 'H7/s6';

export type FitCategory = 'Clearance Fit' | 'Transition Fit' | 'Interference Fit';

export interface IsoFitPreset {
  designation: IsoFitDesignation;
  name: string;
  application: string;
  holeZone: 'H7';
  shaftZone: 'f7' | 'g6' | 'h6' | 'js6' | 'k6' | 'm6' | 'p6' | 's6';
}

export const ISO_FIT_PRESETS: IsoFitPreset[] = [
  {
    designation: 'H7/f7',
    name: 'Normal Running Fit',
    application: 'Journal bearings, rotating shafts at moderate speeds with oil film',
    holeZone: 'H7',
    shaftZone: 'f7',
  },
  {
    designation: 'H7/g6',
    name: 'Precision Sliding Fit',
    application: 'Spigots, hydraulic spools, precision guide pins — free sliding with minimal play',
    holeZone: 'H7',
    shaftZone: 'g6',
  },
  {
    designation: 'H7/h6',
    name: 'Locational Clearance Fit',
    application: 'Removable gears, couplings, precision locating dowels assembled by hand',
    holeZone: 'H7',
    shaftZone: 'h6',
  },
  {
    designation: 'H7/js6',
    name: 'Symmetric Transition Fit',
    application: 'Accurate centering requiring light mallet assembly/disassembly',
    holeZone: 'H7',
    shaftZone: 'js6',
  },
  {
    designation: 'H7/k6',
    name: 'Keyed / Locational Transition Fit',
    application: 'Keyed spur gears, pulleys, bearing inner rings on precision shafts',
    holeZone: 'H7',
    shaftZone: 'k6',
  },
  {
    designation: 'H7/m6',
    name: 'Tight Transition Fit',
    application: 'Heavy-duty gears, precision press-located collars',
    holeZone: 'H7',
    shaftZone: 'm6',
  },
  {
    designation: 'H7/p6',
    name: 'Light Press Interference Fit',
    application: 'Permanent steel bushings, pressed sleeves, torque-transmitting hubs',
    holeZone: 'H7',
    shaftZone: 'p6',
  },
  {
    designation: 'H7/s6',
    name: 'Heavy Shrink / Force Fit',
    application: 'Permanent shrink-fit assemblies on steel/cast iron hubs under high torque',
    holeZone: 'H7',
    shaftZone: 's6',
  },
];

interface IsoStepRow {
  minExclusive: number;
  maxInclusive: number;
  it6: number; // µm
  it7: number; // µm
  f_es: number; // upper dev (µm, negative)
  g_es: number; // upper dev (µm, negative)
  k_ei: number; // lower dev (µm, positive)
  m_ei: number; // lower dev (µm, positive)
  p_ei: number; // lower dev (µm, positive)
  s_ei: number; // lower dev (µm, positive)
}

/**
 * Exact ISO 286-2:2010 standard tolerance & fundamental deviation lookup table (in micrometers, µm).
 */
const ISO_286_TABLE: IsoStepRow[] = [
  { minExclusive: 0, maxInclusive: 3, it6: 6, it7: 10, f_es: -6, g_es: -2, k_ei: 0, m_ei: 2, p_ei: 6, s_ei: 14 },
  { minExclusive: 3, maxInclusive: 6, it6: 8, it7: 12, f_es: -10, g_es: -4, k_ei: 1, m_ei: 4, p_ei: 12, s_ei: 19 },
  { minExclusive: 6, maxInclusive: 10, it6: 9, it7: 15, f_es: -13, g_es: -5, k_ei: 1, m_ei: 6, p_ei: 15, s_ei: 23 },
  { minExclusive: 10, maxInclusive: 18, it6: 11, it7: 18, f_es: -16, g_es: -6, k_ei: 1, m_ei: 7, p_ei: 18, s_ei: 28 },
  { minExclusive: 18, maxInclusive: 30, it6: 13, it7: 21, f_es: -20, g_es: -7, k_ei: 2, m_ei: 8, p_ei: 22, s_ei: 35 },
  { minExclusive: 30, maxInclusive: 50, it6: 16, it7: 25, f_es: -25, g_es: -9, k_ei: 2, m_ei: 9, p_ei: 26, s_ei: 43 },
  { minExclusive: 50, maxInclusive: 80, it6: 19, it7: 30, f_es: -30, g_es: -10, k_ei: 2, m_ei: 11, p_ei: 32, s_ei: 53 },
  { minExclusive: 80, maxInclusive: 120, it6: 22, it7: 35, f_es: -36, g_es: -12, k_ei: 3, m_ei: 13, p_ei: 37, s_ei: 71 },
  { minExclusive: 120, maxInclusive: 180, it6: 25, it7: 40, f_es: -43, g_es: -14, k_ei: 3, m_ei: 15, p_ei: 43, s_ei: 85 },
  { minExclusive: 180, maxInclusive: 250, it6: 29, it7: 46, f_es: -50, g_es: -15, k_ei: 4, m_ei: 17, p_ei: 50, s_ei: 108 },
  { minExclusive: 250, maxInclusive: 315, it6: 32, it7: 52, f_es: -56, g_es: -17, k_ei: 4, m_ei: 20, p_ei: 56, s_ei: 130 },
  { minExclusive: 315, maxInclusive: 400, it6: 36, it7: 57, f_es: -62, g_es: -18, k_ei: 4, m_ei: 21, p_ei: 62, s_ei: 158 },
  { minExclusive: 400, maxInclusive: 500, it6: 40, it7: 63, f_es: -68, g_es: -20, k_ei: 5, m_ei: 23, p_ei: 68, s_ei: 190 },
];

export interface IsoFitCalculationResult {
  nominalMm: number;
  designation: IsoFitDesignation;
  preset: IsoFitPreset;
  // Deviations in micrometers (µm)
  holeUpperUm: number; // ES
  holeLowerUm: number; // EI (0 for H)
  holeToleranceUm: number;
  shaftUpperUm: number; // es
  shaftLowerUm: number; // ei
  shaftToleranceUm: number;
  // Exact limits in mm
  holeMaxMm: number;
  holeMinMm: number;
  shaftMaxMm: number;
  shaftMinMm: number;
  // Clearance (+) / Interference (-) in µm and mm
  maxClearanceUm: number; // ES - ei
  minClearanceUm: number; // EI - es
  maxClearanceMm: number;
  minClearanceMm: number;
  maxInterferenceUm: number; // max(0, es - EI)
  minInterferenceUm: number; // max(0, ei - ES)
  fitCategory: FitCategory;
  diameterBandLabel: string;
}

export function calculateIso286Fit(
  nominalDiameterMm: number,
  designation: IsoFitDesignation
): IsoFitCalculationResult {
  const nominal = Math.max(1, Math.min(500, nominalDiameterMm));
  const preset =
    ISO_FIT_PRESETS.find((p) => p.designation === designation) ?? ISO_FIT_PRESETS[1];

  const row =
    ISO_286_TABLE.find((r) => nominal > r.minExclusive && nominal <= r.maxInclusive) ??
    ISO_286_TABLE[ISO_286_TABLE.length - 1];

  const holeLowerUm = 0; // Hole-basis H always has EI = 0
  const holeUpperUm = row.it7;
  const holeToleranceUm = holeUpperUm - holeLowerUm;

  let shaftUpperUm = 0;
  let shaftLowerUm = 0;

  switch (preset.shaftZone) {
    case 'f7':
      shaftUpperUm = row.f_es;
      shaftLowerUm = row.f_es - row.it7;
      break;
    case 'g6':
      shaftUpperUm = row.g_es;
      shaftLowerUm = row.g_es - row.it6;
      break;
    case 'h6':
      shaftUpperUm = 0;
      shaftLowerUm = -row.it6;
      break;
    case 'js6':
      shaftUpperUm = row.it6 / 2;
      shaftLowerUm = -row.it6 / 2;
      break;
    case 'k6':
      shaftLowerUm = row.k_ei;
      shaftUpperUm = row.k_ei + row.it6;
      break;
    case 'm6':
      shaftLowerUm = row.m_ei;
      shaftUpperUm = row.m_ei + row.it6;
      break;
    case 'p6':
      shaftLowerUm = row.p_ei;
      shaftUpperUm = row.p_ei + row.it6;
      break;
    case 's6':
      shaftLowerUm = row.s_ei;
      shaftUpperUm = row.s_ei + row.it6;
      break;
  }

  const shaftToleranceUm = shaftUpperUm - shaftLowerUm;

  const holeMaxMm = nominal + holeUpperUm / 1000;
  const holeMinMm = nominal + holeLowerUm / 1000;
  const shaftMaxMm = nominal + shaftUpperUm / 1000;
  const shaftMinMm = nominal + shaftLowerUm / 1000;

  // Clearance equations (positive = clearance, negative = interference)
  const maxClearanceUm = holeUpperUm - shaftLowerUm;
  const minClearanceUm = holeLowerUm - shaftUpperUm;

  const maxInterferenceUm = Math.max(0, shaftUpperUm - holeLowerUm);
  const minInterferenceUm = Math.max(0, shaftLowerUm - holeUpperUm);

  let fitCategory: FitCategory;
  if (minClearanceUm >= 0) {
    fitCategory = 'Clearance Fit';
  } else if (maxClearanceUm <= 0) {
    fitCategory = 'Interference Fit';
  } else {
    fitCategory = 'Transition Fit';
  }

  return {
    nominalMm: nominal,
    designation,
    preset,
    holeUpperUm,
    holeLowerUm,
    holeToleranceUm,
    shaftUpperUm,
    shaftLowerUm,
    shaftToleranceUm,
    holeMaxMm,
    holeMinMm,
    shaftMaxMm,
    shaftMinMm,
    maxClearanceUm,
    minClearanceUm,
    maxClearanceMm: maxClearanceUm / 1000,
    minClearanceMm: minClearanceUm / 1000,
    maxInterferenceUm,
    minInterferenceUm,
    fitCategory,
    diameterBandLabel: `>${row.minExclusive} to ${row.maxInclusive} mm`,
  };
}
