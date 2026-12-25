import { ROLE_WORK_MAP } from '../config/roleWorkMap';

export type RoleId = keyof typeof ROLE_WORK_MAP;

export type RoleFunctionName =
  // Leadership
  | 'fetchExecutiveKpis'
  | 'approveRegulatoryReport'
  | 'exportApprovedReport'
  | 'updateTeamRoleAssignment'
  | 'loadShiftSummaryFeed'
  | 'submitReportForReview'
  // Exploration
  | 'saveOreBodyLayer'
  | 'uploadAssayOrCorePdf'
  | 'calculateReservePreview'
  | 'getGradeControlPrompts'
  | 'uploadSurveyBoundary'
  | 'saveDroneFlightMetadata'
  | 'comparePitProgression'
  | 'measureCoordinates'
  // Engineering
  | 'runExtractionSimulation'
  | 'updatePitBenchGeometry'
  | 'exportScheduleDraft'
  | 'toggleBlastPatternOverlay'
  | 'simulateBlastImpact'
  | 'uploadBlastDesignSheet'
  | 'submitBlastSafetyChecklist'
  | 'applyRiskZoneOverlay'
  | 'simulateSlopeStability'
  | 'uploadGeotechInspection'
  | 'acknowledgeSlopeAlert'
  | 'simulateRecoveryRate'
  | 'uploadLabAssayBatch'
  | 'getPlantThroughputSeries'
  | 'uploadMaintenanceManual'
  | 'queryTroubleshootingRag'
  | 'logEquipmentDowntime'
  // Safety & Environment
  | 'buildSafetyReportDraft'
  | 'submitIncidentLog'
  | 'uploadSafetyAuditDoc'
  | 'filterHazardZones'
  | 'exportEnvComplianceReport'
  | 'toggleReclamationLayers'
  | 'simulateEmissionsImpact'
  | 'getPermitExpiryAlerts'
  // Field Execution
  | 'loadAssignedHaulRoutes'
  | 'loadExclusionZones'
  | 'getAssignedBlastPlan'
  | 'loadLevelMap'
  | 'uploadHandwrittenShiftLog'
  | 'querySopRag';

export type RoleFunctionPayload = Record<string, unknown>;

export type RoleFunctionHandler<TResult = unknown> = (
  payload?: RoleFunctionPayload,
) => TResult;

export type RoleFunctionRegistry = Record<RoleFunctionName, RoleFunctionHandler>;

export interface StoredFileMeta {
  name: string;
  type: string;
  size: number;
}

export interface StoredRecord {
  id: string;
  createdAt: string;
  [key: string]: unknown;
}

export interface RoleFunctionState {
  approvedReports: StoredRecord[];
  teamRoleAssignments: StoredRecord[];
  submittedReports: StoredRecord[];
  oreBodyLayers: StoredRecord[];
  assayCoreUploads: StoredRecord[];
  surveyBoundaries: StoredRecord[];
  droneFlightMetadata: StoredRecord[];
  pitBenchGeometry: StoredRecord[];
  blastPatternOverlays: Record<string, boolean>;
  blastDesignSheets: StoredRecord[];
  blastSafetyChecklists: StoredRecord[];
  riskZoneOverlays: Record<string, boolean>;
  geotechInspections: StoredRecord[];
  acknowledgedSlopeAlerts: StoredRecord[];
  labAssayBatches: StoredRecord[];
  maintenanceManuals: StoredRecord[];
  equipmentDowntime: StoredRecord[];
  safetyReportDrafts: StoredRecord[];
  incidentLogs: StoredRecord[];
  safetyAuditDocs: StoredRecord[];
  reclamationLayers: {
    showWaste: boolean;
    showRehab: boolean;
    updatedAt: string;
  };
  handwrittenShiftLogs: StoredRecord[];
  simulations: StoredRecord[];
}

export type RoleAuditStatus = 'success' | 'unauthorized' | 'not_found' | 'error';

export interface RoleAuditEntry {
  id: string;
  roleId: RoleId | string;
  fnName: string;
  authorized: boolean;
  status: RoleAuditStatus;
  payload: RoleFunctionPayload;
  summary: string;
  createdAt: string;
}

export interface RoleFunctionResult<T = unknown> {
  ok: boolean;
  authorized: boolean;
  roleId: RoleId | string;
  fnName: string;
  data: T | null;
  error?: string;
  auditEntry: RoleAuditEntry;
}

type ArrayCollectionKey = Exclude<keyof RoleFunctionState, 'blastPatternOverlays' | 'riskZoneOverlays' | 'reclamationLayers'>;

const STATE_STORAGE_KEY = 'carbonexa_role_function_state';
const AUDIT_STORAGE_KEY = 'carbonexa_role_function_audit';
export const ROLE_FUNCTION_STATE_CHANGED_EVENT = 'carbonexa-role-function-state-changed';
const MAX_AUDIT_ENTRIES = 500;

const notifyStateChanged = (scope: 'state' | 'audit'): void => {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    window.dispatchEvent(new CustomEvent(ROLE_FUNCTION_STATE_CHANGED_EVENT, { detail: { scope } }));
  } catch {
    // Ignore event errors outside browser environments.
  }
};

const createEmptyState = (): RoleFunctionState => ({
  approvedReports: [],
  teamRoleAssignments: [],
  submittedReports: [],
  oreBodyLayers: [],
  assayCoreUploads: [],
  surveyBoundaries: [],
  droneFlightMetadata: [],
  pitBenchGeometry: [],
  blastPatternOverlays: {},
  blastDesignSheets: [],
  blastSafetyChecklists: [],
  riskZoneOverlays: {},
  geotechInspections: [],
  acknowledgedSlopeAlerts: [],
  labAssayBatches: [],
  maintenanceManuals: [],
  equipmentDowntime: [],
  safetyReportDrafts: [],
  incidentLogs: [],
  safetyAuditDocs: [],
  reclamationLayers: {
    showWaste: false,
    showRehab: false,
    updatedAt: new Date(0).toISOString(),
  },
  handwrittenShiftLogs: [],
  simulations: [],
});

let memoryState: RoleFunctionState = createEmptyState();
let memoryAuditLog: RoleAuditEntry[] = [];

const hasLocalStorage = (): boolean => {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  } catch {
    return false;
  }
};

const readState = (): RoleFunctionState => {
  if (!hasLocalStorage()) {
    return memoryState;
  }
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw) as Partial<RoleFunctionState>;
    const defaults = createEmptyState();
    return {
      ...defaults,
      ...parsed,
      blastPatternOverlays:
        parsed.blastPatternOverlays && typeof parsed.blastPatternOverlays === 'object'
          ? parsed.blastPatternOverlays
          : {},
      riskZoneOverlays:
        parsed.riskZoneOverlays && typeof parsed.riskZoneOverlays === 'object'
          ? parsed.riskZoneOverlays
          : {},
      reclamationLayers:
        parsed.reclamationLayers && typeof parsed.reclamationLayers === 'object'
          ? parsed.reclamationLayers
          : defaults.reclamationLayers,
    };
  } catch {
    return memoryState;
  }
};

const writeState = (nextState: RoleFunctionState): void => {
  memoryState = nextState;
  if (hasLocalStorage()) {
    try {
      localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // In-memory state stays available when browser storage is unavailable or full.
    }
  }
  notifyStateChanged('state');
};

const makeId = (): string => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const appendCollectionRecord = (
  key: ArrayCollectionKey,
  record: Record<string, unknown>,
): StoredRecord => {
  const state = readState();
  const entry: StoredRecord = {
    id: makeId(),
    createdAt: new Date().toISOString(),
    ...record,
  };
  const existing = Array.isArray(state[key]) ? state[key] : [];
  state[key] = [entry, ...existing];
  writeState(state);
  return entry;
};

const readAuditEntries = (): RoleAuditEntry[] => {
  if (!hasLocalStorage()) {
    return memoryAuditLog;
  }
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RoleAuditEntry[]) : [];
  } catch {
    return memoryAuditLog;
  }
};

const appendAuditEntry = (entry: RoleAuditEntry): RoleAuditEntry => {
  const next = [entry, ...readAuditEntries()].slice(0, MAX_AUDIT_ENTRIES);
  memoryAuditLog = next;
  if (hasLocalStorage()) {
    try {
      localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // In-memory audit log stays available when browser storage is unavailable.
    }
  }
  notifyStateChanged('audit');
  return entry;
};

const isRoleId = (value: unknown): value is RoleId => (
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(ROLE_WORK_MAP, value)
);

const isFileLike = (value: unknown): value is { name?: string; type?: string; size?: number } => (
  typeof value === 'object'
  && value !== null
  && ('name' in value || 'size' in value)
);

const extractFileMeta = (value: unknown): StoredFileMeta => {
  if (!isFileLike(value)) {
    return { name: 'unnamed-file', type: 'application/octet-stream', size: 0 };
  }
  return {
    name: typeof value.name === 'string' && value.name.trim() ? value.name : 'unnamed-file',
    type: typeof value.type === 'string' ? value.type : '',
    size: Number(value.size) || 0,
  };
};

const extractFileMetaList = (value: unknown): StoredFileMeta[] => {
  if (!Array.isArray(value)) return [];
  return value.map(extractFileMeta);
};

const asString = (value: unknown, fallback = ''): string => (
  typeof value === 'string' && value.trim().length > 0 ? value : fallback
);

const asNumber = (value: unknown, fallback = 0): number => {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

const sanitizePayload = (payload: RoleFunctionPayload = {}): RoleFunctionPayload => {
  const sanitized: RoleFunctionPayload = {};
  for (const [key, value] of Object.entries(payload)) {
    if (key === 'file' || key === 'imageFile') {
      sanitized[key] = value ? extractFileMeta(value) : null;
    } else if (key === 'files') {
      sanitized[key] = extractFileMetaList(value);
    } else if (typeof value === 'function') {
      continue;
    } else {
      sanitized[key] = value;
    }
  }
  try {
    return JSON.parse(JSON.stringify(sanitized)) as RoleFunctionPayload;
  } catch {
    return { note: 'Payload contained non-serializable values.' };
  }
};

export const roleFunctionRegistry: RoleFunctionRegistry = {
  // Leadership
  fetchExecutiveKpis: (payload = {}) => {
    const period = asString(payload.period, 'current_month');
    // PLACEHOLDER: Connect data source here later
    return {
      period,
      productionTonnes: 98420,
      targetTonnes: 102000,
      fleetUtilizationPct: 84.2,
      scope1TonnesCo2e: 12640,
      openSafetyActions: 7,
      costPerTonneUsd: 41.8,
      illustrative: true,
    };
  },

  approveRegulatoryReport: (payload = {}) => {
    const reportId = asString(payload.reportId, `rpt-${Date.now()}`);
    const notes = asString(payload.notes);
    const approvedBy = asString(payload.approvedBy, 'general_manager');
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('approvedReports', {
      reportId,
      notes,
      approvedBy,
      status: 'approved',
      approvedAt: new Date().toISOString(),
    });
  },

  exportApprovedReport: (payload = {}) => {
    const reportId = asString(payload.reportId, 'latest');
    const format = asString(payload.format, 'pdf').toLowerCase();
    const record = readState().approvedReports.find((item) => item.reportId === reportId) || null;
    // PLACEHOLDER: Connect data source here later
    return {
      reportId,
      format,
      filename: `approved-report-${reportId}.${format}`,
      approvedRecord: record,
      content: `Illustrative approved report export for ${reportId} (${format.toUpperCase()}).`,
      exportedAt: new Date().toISOString(),
    };
  },

  updateTeamRoleAssignment: (payload = {}) => {
    const userId = asString(payload.userId, 'unassigned-user');
    const assignedRoleId = asString(payload.roleId, 'heavy_equipment_operator');
    const shift = asString(payload.shift, 'day');
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('teamRoleAssignments', {
      userId,
      roleId: assignedRoleId,
      shift,
      status: 'active',
    });
  },

  loadShiftSummaryFeed: (payload = {}) => {
    const date = asString(payload.date, new Date().toISOString().slice(0, 10));
    // PLACEHOLDER: Connect data source here later
    return {
      date,
      shifts: [
        { shift: 'Day', productionTonnes: 2840, haulCycles: 142, safetyAlerts: 1, supervisor: 'Shift A Lead' },
        { shift: 'Night', productionTonnes: 2610, haulCycles: 129, safetyAlerts: 0, supervisor: 'Shift B Lead' },
      ],
      illustrative: true,
    };
  },

  submitReportForReview: (payload = {}) => {
    const reportId = asString(payload.reportId, `rpt-${Date.now()}`);
    const title = asString(payload.title, `Operational report ${reportId}`);
    const notes = asString(payload.notes);
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('submittedReports', {
      reportId,
      title,
      notes,
      status: 'pending_review',
      submittedAt: new Date().toISOString(),
    });
  },

  // Exploration
  saveOreBodyLayer: (payload = {}) => {
    const layerName = asString(payload.name, 'Unnamed ore-body layer');
    const geoJsonFeature = payload.geoJsonFeature ?? { type: 'Feature', geometry: null, properties: {} };
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('oreBodyLayers', {
      name: layerName,
      feature: geoJsonFeature,
      status: 'saved_locally',
    });
  },

  uploadAssayOrCorePdf: (payload = {}) => {
    const file = extractFileMeta(payload.file);
    const drillholeId = asString(payload.drillholeId, 'DH-UNKNOWN');
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('assayCoreUploads', {
      drillholeId,
      file,
      ocrStatus: 'queued_locally',
    });
  },

  calculateReservePreview: (payload = {}) => {
    const params = (typeof payload.params === 'object' && payload.params !== null
      ? payload.params
      : payload) as RoleFunctionPayload;
    const areaHa = asNumber(params.areaHa, 12);
    const thicknessM = asNumber(params.thicknessM, 8.5);
    const density = asNumber(params.density, 2.7);
    const gradePct = asNumber(params.gradePct, 1.4);
    const volumeM3 = areaHa * 10_000 * thicknessM;
    const estimatedTonnes = Math.round(volumeM3 * density);
    const estimatedReserveMt = Math.round((estimatedTonnes / 1_000_000) * 1000) / 1000;
    // PLACEHOLDER: Connect data source here later
    return {
      areaHa,
      thicknessM,
      density,
      gradePct,
      volumeM3,
      estimatedReserveMt,
      containedMetalTonnes: Math.round(estimatedTonnes * (gradePct / 100)),
      confidence: 'illustrative',
    };
  },

  getGradeControlPrompts: (payload = {}) => {
    const bench = asString(payload.bench, 'current bench');
    // PLACEHOLDER: Connect data source here later
    return [
      `Compare mapped grade samples on ${bench} with the nearest drillhole intersections.`,
      'Flag assay outliers before updating the ore-body boundary.',
      'Review dilution assumptions and ore-waste contact confidence.',
    ];
  },

  uploadSurveyBoundary: (payload = {}) => {
    const file = extractFileMeta(payload.file);
    const format = asString(payload.format, 'geojson').toLowerCase();
    const supportedFormats = ['geojson', 'kml', 'dxf', 'csv', 'shp'];
    const valid = file.name !== 'unnamed-file' && supportedFormats.includes(format);
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('surveyBoundaries', {
      file,
      format,
      valid,
      crs: asString(payload.crs, 'WGS84'),
      status: valid ? 'validated_locally' : 'needs_review',
    });
  },

  saveDroneFlightMetadata: (payload = {}) => {
    const meta = (typeof payload.meta === 'object' && payload.meta !== null
      ? payload.meta
      : payload) as RoleFunctionPayload;
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('droneFlightMetadata', {
      flightCode: asString(meta.flightCode, `FLT-${Date.now().toString().slice(-4)}`),
      pilot: asString(meta.pilot, 'Unassigned'),
      altitudeM: asNumber(meta.altitudeM, 120),
      gsdCm: asNumber(meta.gsdCm, 2.5),
      areaSqKm: asNumber(meta.areaSqKm, 0),
      capturedAt: asString(meta.capturedAt, new Date().toISOString()),
    });
  },

  comparePitProgression: (payload = {}) => {
    const baselineId = asString(payload.baselineId, 'survey-baseline');
    const currentId = asString(payload.currentId, 'survey-current');
    // PLACEHOLDER: Connect data source here later
    return {
      baselineId,
      currentId,
      areaChangeM2: 1840,
      volumeChangeM3: 12600,
      maxDepthDeltaM: 3.4,
      illustrative: true,
    };
  },

  measureCoordinates: (payload = {}) => {
    const pointA = (typeof payload.pointA === 'object' && payload.pointA !== null
      ? payload.pointA
      : { x: 0, y: 0, z: 0 }) as RoleFunctionPayload;
    const pointB = (typeof payload.pointB === 'object' && payload.pointB !== null
      ? payload.pointB
      : { x: 0, y: 0, z: 0 }) as RoleFunctionPayload;
    const dx = asNumber(pointB.x) - asNumber(pointA.x);
    const dy = asNumber(pointB.y) - asNumber(pointA.y);
    const dz = asNumber(pointB.z) - asNumber(pointA.z);
    const distance2dM = Math.round(Math.hypot(dx, dy) * 100) / 100;
    const distance3dM = Math.round(Math.hypot(dx, dy, dz) * 100) / 100;
    // PLACEHOLDER: Connect data source here later
    return {
      pointA: { x: asNumber(pointA.x), y: asNumber(pointA.y), z: asNumber(pointA.z) },
      pointB: { x: asNumber(pointB.x), y: asNumber(pointB.y), z: asNumber(pointB.z) },
      distance2dM,
      distance3dM,
      elevationDeltaM: Math.round(dz * 100) / 100,
    };
  },

  // Engineering
  runExtractionSimulation: (payload = {}) => {
    const inputs = (typeof payload.inputs === 'object' && payload.inputs !== null
      ? payload.inputs
      : payload) as RoleFunctionPayload;
    const tonnes = asNumber(inputs.tonnes, 50000);
    const fleetCount = Math.max(1, asNumber(inputs.fleetCount, 6));
    const shiftCapacity = asNumber(inputs.shiftCapacityTonnes, 3200);
    const estimatedShifts = Math.ceil(tonnes / (shiftCapacity * (fleetCount / 6)));
    const result = {
      projectedTonnes: tonnes,
      fleetCount,
      estimatedShifts,
      stripRatio: asNumber(inputs.stripRatio, 2.4),
      confidence: 'illustrative',
    };
    appendCollectionRecord('simulations', { kind: 'extraction', ...result });
    // PLACEHOLDER: Connect data source here later
    return result;
  },

  updatePitBenchGeometry: (payload = {}) => {
    const benchData = (typeof payload.benchData === 'object' && payload.benchData !== null
      ? payload.benchData
      : payload) as RoleFunctionPayload;
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('pitBenchGeometry', {
      benchId: asString(benchData.benchId, `bench-${Date.now().toString().slice(-4)}`),
      elevationM: asNumber(benchData.elevationM, 240),
      benchHeightM: asNumber(benchData.benchHeightM, 12),
      faceAngleDeg: asNumber(benchData.faceAngleDeg, 68),
      bermWidthM: asNumber(benchData.bermWidthM, 8),
    });
  },

  exportScheduleDraft: (payload = {}) => {
    const scheduleId = asString(payload.scheduleId, 'draft-current');
    // PLACEHOLDER: Connect data source here later
    return {
      scheduleId,
      filename: `schedule-draft-${scheduleId}.csv`,
      rows: [
        { week: 'W1', bench: 'B-120', plannedTonnes: 22400 },
        { week: 'W2', bench: 'B-110', plannedTonnes: 23800 },
      ],
      content: 'week,bench,plannedTonnes\nW1,B-120,22400\nW2,B-110,23800',
      exportedAt: new Date().toISOString(),
    };
  },

  toggleBlastPatternOverlay: (payload = {}) => {
    const patternId = asString(payload.patternId, 'pattern-default');
    const state = readState();
    const nextVisible = typeof payload.visible === 'boolean'
      ? payload.visible
      : !state.blastPatternOverlays[patternId];
    state.blastPatternOverlays = {
      ...state.blastPatternOverlays,
      [patternId]: nextVisible,
    };
    writeState(state);
    // PLACEHOLDER: Connect data source here later
    return {
      patternId,
      visible: nextVisible,
      allOverlays: state.blastPatternOverlays,
    };
  },

  simulateBlastImpact: (payload = {}) => {
    const burdenM = asNumber(payload.burden, 4.5);
    const spacingM = asNumber(payload.spacing, 5.2);
    const chargeKg = asNumber(payload.chargeKg, 120);
    const powderFactor = burdenM * spacingM > 0
      ? Math.round((chargeKg / (burdenM * spacingM * 10)) * 1000) / 1000
      : 0;
    const result = {
      burdenM,
      spacingM,
      chargeKg,
      estimatedPowderFactorKgM3: powderFactor,
      estimatedVibrationMmS: Math.round(chargeKg * 0.08 * 100) / 100,
      confidence: 'illustrative',
    };
    appendCollectionRecord('simulations', { kind: 'blast_impact', ...result });
    // PLACEHOLDER: Connect data source here later
    return result;
  },

  uploadBlastDesignSheet: (payload = {}) => {
    const file = extractFileMeta(payload.file);
    const patternId = asString(payload.patternId, 'BP-UNASSIGNED');
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('blastDesignSheets', {
      patternId,
      file,
      status: 'queued_locally',
    });
  },

  submitBlastSafetyChecklist: (payload = {}) => {
    const checklist = (typeof payload.checklist === 'object' && payload.checklist !== null
      ? payload.checklist
      : payload) as RoleFunctionPayload;
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('blastSafetyChecklists', {
      patternId: asString(checklist.patternId, 'BP-UNASSIGNED'),
      exclusionVerified: Boolean(checklist.exclusionVerified),
      clearanceConfirmed: Boolean(checklist.clearanceConfirmed),
      notes: asString(checklist.notes),
      status: 'submitted_locally',
    });
  },

  applyRiskZoneOverlay: (payload = {}) => {
    const zoneLevel = asString(payload.zoneLevel, 'high').toLowerCase();
    const state = readState();
    const nextVisible = typeof payload.visible === 'boolean' ? payload.visible : true;
    state.riskZoneOverlays = {
      ...state.riskZoneOverlays,
      [zoneLevel]: nextVisible,
    };
    writeState(state);
    // PLACEHOLDER: Connect data source here later
    return {
      zoneLevel,
      visible: nextVisible,
      activeZones: state.riskZoneOverlays,
    };
  },

  simulateSlopeStability: (payload = {}) => {
    const factorInputs = (typeof payload.factorInputs === 'object' && payload.factorInputs !== null
      ? payload.factorInputs
      : payload) as RoleFunctionPayload;
    const cohesion = asNumber(factorInputs.cohesion, 24);
    const slopeAngle = asNumber(factorInputs.slopeAngle, 45);
    const porePressure = asNumber(factorInputs.porePressure, 0.2);
    const factorOfSafety = Math.max(
      0.2,
      Math.round((2.0 + cohesion / 20 - slopeAngle * 0.015 - porePressure * 0.6) * 100) / 100,
    );
    const stabilityBand = factorOfSafety >= 1.5 ? 'stable' : factorOfSafety >= 1.2 ? 'monitor' : 'critical';
    const result = {
      cohesion,
      slopeAngle,
      porePressure,
      factorOfSafety,
      stabilityBand,
      confidence: 'illustrative',
    };
    appendCollectionRecord('simulations', { kind: 'slope_stability', ...result });
    // PLACEHOLDER: Connect data source here later
    return result;
  },

  uploadGeotechInspection: (payload = {}) => {
    const file = extractFileMeta(payload.file);
    const sector = asString(payload.sector, 'North Wall');
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('geotechInspections', {
      sector,
      file,
      status: 'queued_locally',
    });
  },

  acknowledgeSlopeAlert: (payload = {}) => {
    const alertId = asString(payload.alertId, `alert-${Date.now()}`);
    const note = asString(payload.note);
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('acknowledgedSlopeAlerts', {
      alertId,
      note,
      acknowledged: true,
      acknowledgedAt: new Date().toISOString(),
    });
  },

  simulateRecoveryRate: (payload = {}) => {
    const feedGrade = asNumber(payload.feedGrade, 2.2);
    const reagentRatio = asNumber(payload.reagentRatio, 1.0);
    const recoveryPct = Math.round(Math.min(99, Math.max(0, 74 + feedGrade * 3.5 - reagentRatio * 2.2)) * 10) / 10;
    const result = {
      feedGrade,
      reagentRatio,
      recoveryPct,
      confidence: 'illustrative',
    };
    appendCollectionRecord('simulations', { kind: 'recovery_rate', ...result });
    // PLACEHOLDER: Connect data source here later
    return result;
  },

  uploadLabAssayBatch: (payload = {}) => {
    const files = extractFileMetaList(payload.files);
    const batchId = asString(payload.batchId, `LAB-${Date.now().toString().slice(-5)}`);
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('labAssayBatches', {
      batchId,
      files,
      fileCount: files.length,
      status: 'queued_locally',
    });
  },

  getPlantThroughputSeries: (payload = {}) => {
    const range = asString(payload.range, '24h');
    // PLACEHOLDER: Connect data source here later
    return {
      range,
      unit: 'tph',
      series: [
        { period: '00:00', tonnes: 412 },
        { period: '06:00', tonnes: 428 },
        { period: '12:00', tonnes: 468 },
        { period: '18:00', tonnes: 451 },
      ],
      illustrative: true,
    };
  },

  uploadMaintenanceManual: (payload = {}) => {
    const file = extractFileMeta(payload.file);
    const assetId = asString(payload.assetId, 'ASSET-UNKNOWN');
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('maintenanceManuals', {
      assetId,
      file,
      status: 'indexed_locally',
    });
  },

  queryTroubleshootingRag: (payload = {}) => {
    const assetId = asString(payload.assetId, 'selected asset');
    const question = asString(payload.question, 'General fault check');
    // PLACEHOLDER: Connect data source here later
    return {
      assetId,
      question,
      suggestions: [
        `Inspect recent fault codes recorded for ${assetId}.`,
        'Compare bearing temperature and vibration readings against baseline limits.',
        'Confirm isolation and lockout steps before any physical inspection.',
      ],
      sources: [`Local Manual Index — ${assetId}`],
      illustrative: true,
    };
  },

  logEquipmentDowntime: (payload = {}) => {
    const assetId = asString(payload.assetId, 'ASSET-UNKNOWN');
    const reason = asString(payload.reason, 'Unplanned inspection');
    const minutes = Math.max(0, asNumber(payload.minutes, 0));
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('equipmentDowntime', {
      assetId,
      reason,
      minutes,
      status: 'logged_locally',
    });
  },

  // Safety & Environment
  buildSafetyReportDraft: (payload = {}) => {
    const filters = (typeof payload.filters === 'object' && payload.filters !== null
      ? payload.filters
      : payload) as RoleFunctionPayload;
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('safetyReportDrafts', {
      filters,
      status: 'draft',
      summary: 'Illustrative safety compliance report draft assembled from local state.',
    });
  },

  submitIncidentLog: (payload = {}) => {
    const incident = (typeof payload.incident === 'object' && payload.incident !== null
      ? payload.incident
      : payload) as RoleFunctionPayload;
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('incidentLogs', {
      title: asString(incident.title, 'Field safety observation'),
      severity: asString(incident.severity, 'low'),
      location: asString(incident.location, 'Site-wide'),
      description: asString(incident.description),
      status: 'open',
    });
  },

  uploadSafetyAuditDoc: (payload = {}) => {
    const file = extractFileMeta(payload.file);
    const auditPeriod = asString(payload.auditPeriod, 'current_quarter');
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('safetyAuditDocs', {
      auditPeriod,
      file,
      status: 'queued_locally',
    });
  },

  filterHazardZones: (payload = {}) => {
    const severity = asString(payload.severity, '').toLowerCase();
    const allZones = [
      { id: 'zone-high-1', name: 'North Wall Crest', severity: 'high' },
      { id: 'zone-med-1', name: 'Primary Crusher Ramp', severity: 'medium' },
      { id: 'zone-low-1', name: 'South Laydown Yard', severity: 'low' },
    ];
    const matched = severity ? allZones.filter((zone) => zone.severity === severity) : allZones;
    // PLACEHOLDER: Connect data source here later
    return {
      severity: severity || 'all',
      zones: matched,
      illustrative: true,
    };
  },

  exportEnvComplianceReport: (payload = {}) => {
    const period = asString(payload.period, 'current_quarter');
    const format = asString(payload.format, 'csv').toLowerCase();
    // PLACEHOLDER: Connect data source here later
    return {
      period,
      format,
      filename: `environmental-compliance-${period}.${format}`,
      content: 'metric,value,unit\nPM10,34,ug/m3\nWaterRecycled,78,%',
      exportedAt: new Date().toISOString(),
    };
  },

  toggleReclamationLayers: (payload = {}) => {
    const state = readState();
    const next = {
      showWaste: typeof payload.showWaste === 'boolean' ? payload.showWaste : !state.reclamationLayers.showWaste,
      showRehab: typeof payload.showRehab === 'boolean' ? payload.showRehab : !state.reclamationLayers.showRehab,
      updatedAt: new Date().toISOString(),
    };
    state.reclamationLayers = next;
    writeState(state);
    // PLACEHOLDER: Connect data source here later
    return next;
  },

  simulateEmissionsImpact: (payload = {}) => {
    const dustSuppressionPct = Math.min(100, Math.max(0, asNumber(payload.dustSuppressionPct, 60)));
    const baselinePm10 = 48;
    const projectedPm10 = Math.round(baselinePm10 * (1 - (dustSuppressionPct * 0.6) / 100) * 10) / 10;
    const result = {
      dustSuppressionPct,
      baselinePm10UgM3: baselinePm10,
      projectedPm10UgM3: projectedPm10,
      estimatedReductionPct: Math.round(((baselinePm10 - projectedPm10) / baselinePm10) * 1000) / 10,
      confidence: 'illustrative',
    };
    appendCollectionRecord('simulations', { kind: 'emissions_impact', ...result });
    // PLACEHOLDER: Connect data source here later
    return result;
  },

  getPermitExpiryAlerts: (payload = {}) => {
    const daysAhead = asNumber(payload.daysAhead, 180);
    const permits = [
      { id: 'prm-air-01', permit: 'Air Emissions Permit', expiresInDays: 42, status: 'renew_soon' },
      { id: 'prm-wtr-02', permit: 'Water Discharge Permit', expiresInDays: 118, status: 'scheduled' },
      { id: 'prm-exp-03', permit: 'Tailings Expansion Clearance', expiresInDays: 245, status: 'active' },
    ];
    // PLACEHOLDER: Connect data source here later
    return permits.filter((item) => item.expiresInDays <= daysAhead);
  },

  // Field Execution
  loadAssignedHaulRoutes: (payload = {}) => {
    const operatorId = asString(payload.operatorId, 'active-operator');
    // PLACEHOLDER: Connect data source here later
    return [
      { id: 'route-a', name: 'North Pit Bench 120 to Primary Crusher', distanceKm: 2.8, operatorId },
      { id: 'route-b', name: 'South Stockpile Reclaim Loop', distanceKm: 1.6, operatorId },
    ];
  },

  loadExclusionZones: (payload = {}) => {
    const shiftId = asString(payload.shiftId, 'current-shift');
    // PLACEHOLDER: Connect data source here later
    return [
      { id: 'excl-north', name: 'North Blast Exclusion Perimeter', radiusM: 350, shiftId },
      { id: 'excl-east', name: 'East Bench Geotechnical Buffer', radiusM: 120, shiftId },
    ];
  },

  getAssignedBlastPlan: (payload = {}) => {
    const planId = asString(payload.planId, 'BP-CURRENT');
    // PLACEHOLDER: Connect data source here later
    return {
      planId,
      name: `Assigned Blast Plan ${planId}`,
      bench: 'B-120',
      scheduledWindow: '14:00 - 15:00 local time',
      status: 'assigned',
      illustrative: true,
    };
  },

  loadLevelMap: (payload = {}) => {
    const levelCode = asString(payload.levelCode, 'L-240');
    // PLACEHOLDER: Connect data source here later
    return {
      levelCode,
      zones: ['Shaft Access', 'Ventilation Raise A', 'Face 4 Heading'],
      status: 'illustrative',
    };
  },

  uploadHandwrittenShiftLog: (payload = {}) => {
    const file = extractFileMeta(payload.imageFile ?? payload.file);
    const levelCode = asString(payload.levelCode, 'L-240');
    // PLACEHOLDER: Connect data source here later
    return appendCollectionRecord('handwrittenShiftLogs', {
      levelCode,
      file,
      ocrStatus: 'queued_locally',
    });
  },

  querySopRag: (payload = {}) => {
    const topic = asString(payload.topic, 'underground shift entry');
    // PLACEHOLDER: Connect data source here later
    return {
      topic,
      guidance: [
        `Review the current site SOP covering ${topic}.`,
        'Verify gas checks, ground support status, radio communications, and escape routes.',
        'Escalate any unresolved hazard to the mine supervisor before starting work.',
      ],
      sources: ['Local SOP Reference Pack'],
      illustrative: true,
    };
  },
};

export const isRoleAuthorizedForFunction = (
  roleId: RoleId | string,
  fnName: string,
): boolean => {
  if (!isRoleId(roleId)) return false;
  return ROLE_WORK_MAP[roleId].functions.includes(fnName);
};

export const getRegisteredFunctionNames = (): RoleFunctionName[] => (
  Object.keys(roleFunctionRegistry) as RoleFunctionName[]
);

export const getRoleFunctionAuditLog = (roleId?: RoleId | string): RoleAuditEntry[] => {
  const entries = readAuditEntries();
  if (!roleId) return entries;
  return entries.filter((entry) => entry.roleId === roleId);
};

export const clearRoleFunctionAuditLog = (): void => {
  memoryAuditLog = [];
  if (hasLocalStorage()) {
    try {
      localStorage.removeItem(AUDIT_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors.
    }
  }
  notifyStateChanged('audit');
};

export const getRoleFunctionState = (): RoleFunctionState => readState();

export const resetRoleFunctionState = (): void => {
  writeState(createEmptyState());
};

export const updateRoleRecord = (
  collectionKey: ArrayCollectionKey,
  recordId: string,
  patch: Record<string, unknown>,
  actorRoleId: RoleId | string = 'mine_manager',
): StoredRecord | null => {
  const state = readState();
  const list = Array.isArray(state[collectionKey]) ? state[collectionKey] : [];
  const index = list.findIndex((item) => item.id === recordId);
  if (index === -1) return null;

  const updated: StoredRecord = {
    ...list[index],
    ...patch,
    id: list[index].id,
    createdAt: list[index].createdAt,
    updatedAt: new Date().toISOString(),
    updatedBy: actorRoleId,
  };
  const nextList = [...list];
  nextList[index] = updated;
  state[collectionKey] = nextList;
  writeState(state);

  appendAuditEntry({
    id: makeId(),
    roleId: actorRoleId,
    fnName: `update:${collectionKey}`,
    authorized: true,
    status: 'success',
    payload: sanitizePayload({ recordId, ...patch }),
    summary: `Updated record "${recordId}" in ${collectionKey} (${actorRoleId}).`,
    createdAt: updated.updatedAt as string,
  });

  return updated;
};

export const deleteRoleRecord = (
  collectionKey: ArrayCollectionKey,
  recordId: string,
  actorRoleId: RoleId | string = 'mine_manager',
): boolean => {
  const state = readState();
  const list = Array.isArray(state[collectionKey]) ? state[collectionKey] : [];
  const nextList = list.filter((item) => item.id !== recordId);
  if (nextList.length === list.length) return false;

  state[collectionKey] = nextList;
  writeState(state);

  appendAuditEntry({
    id: makeId(),
    roleId: actorRoleId,
    fnName: `delete:${collectionKey}`,
    authorized: true,
    status: 'success',
    payload: { recordId },
    summary: `Removed record "${recordId}" from ${collectionKey} (${actorRoleId}).`,
    createdAt: new Date().toISOString(),
  });

  return true;
};

export const runRoleFunction = <T = unknown>(
  roleId: RoleId | string,
  fnName: RoleFunctionName | string,
  payload: RoleFunctionPayload = {},
): RoleFunctionResult<T> => {
  const safePayload = sanitizePayload(payload);
  const createdAt = new Date().toISOString();

  if (!isRoleAuthorizedForFunction(roleId, fnName)) {
    const error = isRoleId(roleId)
      ? `Role "${roleId}" is not authorized to invoke "${fnName}".`
      : `Unknown role "${String(roleId)}".`;
    const auditEntry = appendAuditEntry({
      id: makeId(),
      roleId,
      fnName,
      authorized: false,
      status: 'unauthorized',
      payload: safePayload,
      summary: error,
      createdAt,
    });
    return {
      ok: false,
      authorized: false,
      roleId,
      fnName,
      data: null,
      error,
      auditEntry,
    };
  }

  const handler = Object.prototype.hasOwnProperty.call(roleFunctionRegistry, fnName)
    ? roleFunctionRegistry[fnName as RoleFunctionName]
    : undefined;

  if (!handler) {
    const error = `No local handler registered for "${fnName}".`;
    const auditEntry = appendAuditEntry({
      id: makeId(),
      roleId,
      fnName,
      authorized: true,
      status: 'not_found',
      payload: safePayload,
      summary: error,
      createdAt,
    });
    return {
      ok: false,
      authorized: true,
      roleId,
      fnName,
      data: null,
      error,
      auditEntry,
    };
  }

  try {
    const data = handler(payload) as T;
    const auditEntry = appendAuditEntry({
      id: makeId(),
      roleId,
      fnName,
      authorized: true,
      status: 'success',
      payload: safePayload,
      summary: `Executed "${fnName}" for role "${roleId}" locally.`,
      createdAt,
    });
    return {
      ok: true,
      authorized: true,
      roleId,
      fnName,
      data,
      auditEntry,
    };
  } catch (err) {
    const error = err instanceof Error ? err.message : `Failed to execute "${fnName}".`;
    const auditEntry = appendAuditEntry({
      id: makeId(),
      roleId,
      fnName,
      authorized: true,
      status: 'error',
      payload: safePayload,
      summary: error,
      createdAt,
    });
    return {
      ok: false,
      authorized: true,
      roleId,
      fnName,
      data: null,
      error,
      auditEntry,
    };
  }
};
