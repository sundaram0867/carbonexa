import { getActiveRole, logRoleAction } from './rbac';

// PLACEHOLDER: Connect data source here later
const mockCollections = 'carbonexa-role-function-state';

const loadCollection = (key) => {
  try {
    const state = JSON.parse(localStorage.getItem(mockCollections) || '{}');
    const value = state[key];
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

const saveCollection = (key, value) => {
  try {
    const state = JSON.parse(localStorage.getItem(mockCollections) || '{}');
    state[key] = Array.isArray(value) ? value : [];
    localStorage.setItem(mockCollections, JSON.stringify(state));
  } catch {
    // The returned result remains available for this session.
  }
};

const appendRecord = (key, record) => {
  const recordWithId = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    ...record,
  };
  saveCollection(key, [recordWithId, ...loadCollection(key)]);
  return recordWithId;
};

const recordAction = (actionKey, payload, result) => {
  const roleId = getActiveRole();
  logRoleAction(roleId, actionKey, payload);
  return result;
};

const fileMetadata = (file) => (file ? {
  name: file.name || 'Unnamed file',
  type: file.type || '',
  size: Number(file.size) || 0,
} : null);

export const getExecutiveKpis = () => recordAction('getExecutiveKpis', {}, {
  productionTonnes: 98420,
  fleetUtilizationPct: 84,
  scope1Tonnes: 12640,
  openSafetyActions: 7,
});

export const approveRegulatoryReport = (reportId, notes = '') => recordAction('approveRegulatoryReport', { reportId, notes },
  appendRecord('approvedReports', { reportId, notes, status: 'approved' }));

export const exportApprovedReport = (reportId, format = 'pdf') => recordAction('exportApprovedReport', { reportId, format }, {
  reportId,
  format,
  filename: `approved-report-${reportId}.${format}`,
  content: 'Illustrative approved report export',
});

export const updateTeamRoleAssignment = (userId, roleId) => recordAction('updateTeamRoleAssignment', { userId, roleId },
  appendRecord('teamRoleAssignments', { userId, roleId }));

export const getShiftSummaryFeed = (date) => recordAction('getShiftSummaryFeed', { date }, {
  date,
  shifts: [
    { shift: 'Day', production: '2,840 t', safetyAlerts: 1 },
    { shift: 'Night', production: '2,610 t', safetyAlerts: 0 },
  ],
});

export const submitReportForReview = (reportId) => recordAction('submitReportForReview', { reportId },
  appendRecord('submittedReports', { reportId, status: 'pending_review' }));

export const saveOreBodyLayer = (geoJsonFeature) => recordAction('saveOreBodyLayer', { geoJsonFeature },
  appendRecord('oreBodyLayers', { feature: geoJsonFeature }));

export const queueAssayOrCorePdf = (file) => recordAction('queueAssayOrCorePdf', { file: fileMetadata(file) },
  appendRecord('assayCoreQueue', { file: fileMetadata(file), status: 'queued' }));

export const calculateReservePreview = (params = {}) => recordAction('calculateReservePreview', { params }, {
  estimatedReserveMt: Number(params.areaHa || 0) * Number(params.thicknessM || 0) * Number(params.density || 2.7) / 1000000,
  confidence: 'illustrative',
});

export const getGradeControlPrompts = () => recordAction('getGradeControlPrompts', {}, [
  'Compare mapped grade samples with the nearest bench intersections.',
  'Verify assay outliers before updating the ore-body boundary.',
  'Review dilution and ore-waste contact confidence.',
]);

export const validateSurveyBoundary = (file, format) => recordAction('validateSurveyBoundary', { file: fileMetadata(file), format }, {
  valid: Boolean(file) && Boolean(format),
  format: format || 'unknown',
  file: fileMetadata(file),
});

export const saveDroneFlightMetadata = (meta = {}) => recordAction('saveDroneFlightMetadata', { meta },
  appendRecord('droneFlightMetadata', meta));

export const comparePitProgression = (baselineId, currentId) => recordAction('comparePitProgression', { baselineId, currentId }, {
  baselineId,
  currentId,
  areaChangeM2: 1840,
  volumeChangeM3: 12600,
});

export const measureCoordinates = (pointA, pointB) => recordAction('measureCoordinates', { pointA, pointB }, {
  distanceM: pointA && pointB
    ? Math.round(Math.hypot(Number(pointB.x || 0) - Number(pointA.x || 0), Number(pointB.y || 0) - Number(pointA.y || 0)) * 100) / 100
    : 0,
});

export const runExtractionSimulation = (inputs = {}) => recordAction('runExtractionSimulation', { inputs }, {
  projectedTonnes: Number(inputs.tonnes || 0),
  fleetRequirement: Number(inputs.fleetCount || 0),
  result: 'illustrative',
});

export const updatePitBenchGeometry = (benchData = {}) => recordAction('updatePitBenchGeometry', { benchData },
  appendRecord('pitBenchGeometry', benchData));

export const exportScheduleDraft = (scheduleId) => recordAction('exportScheduleDraft', { scheduleId }, {
  scheduleId,
  filename: `schedule-draft-${scheduleId}.csv`,
  content: 'Illustrative schedule draft',
});

export const toggleBlastPatternOverlay = (patternId) => recordAction('toggleBlastPatternOverlay', { patternId }, {
  patternId,
  visible: !(loadCollection('blastPatternOverlays').some((item) => item.patternId === patternId)),
});

export const simulateBlastImpact = (burden, spacing, chargeKg) => recordAction('simulateBlastImpact', { burden, spacing, chargeKg }, {
  estimatedVibration: Number(chargeKg || 0) * 0.42,
  confidence: 'illustrative',
});

export const queueBlastDesignSheet = (file) => recordAction('queueBlastDesignSheet', { file: fileMetadata(file) },
  appendRecord('blastDesignQueue', { file: fileMetadata(file), status: 'queued' }));

export const saveBlastSafetyChecklist = (checklist = {}) => recordAction('saveBlastSafetyChecklist', { checklist },
  appendRecord('blastSafetyChecklists', checklist));

export const applyRiskZoneOverlay = (zoneLevel) => recordAction('applyRiskZoneOverlay', { zoneLevel }, {
  zoneLevel,
  visible: true,
});

export const simulateSlopeStability = (factorInputs = {}) => recordAction('simulateSlopeStability', { factorInputs }, {
  factorOfSafety: Number(factorInputs.cohesion || 0) / 12 + Number(factorInputs.slopeAngle || 45) * -0.01 + 2,
  status: 'illustrative',
});

export const queueGeotechInspection = (file) => recordAction('queueGeotechInspection', { file: fileMetadata(file) },
  appendRecord('geotechInspectionQueue', { file: fileMetadata(file), status: 'queued' }));

export const acknowledgeSlopeAlert = (alertId) => recordAction('acknowledgeSlopeAlert', { alertId },
  appendRecord('acknowledgedSlopeAlerts', { alertId, acknowledged: true }));

export const simulateRecoveryRate = (feedGrade, reagentRatio) => recordAction('simulateRecoveryRate', { feedGrade, reagentRatio }, {
  recoveryPct: Math.min(99, Math.max(0, 70 + Number(feedGrade || 0) * 2 - Number(reagentRatio || 0))),
});

export const queueLabAssayBatch = (files = []) => recordAction('queueLabAssayBatch', { files: [...files].map(fileMetadata) },
  appendRecord('labAssayQueue', { files: [...files].map(fileMetadata), status: 'queued' }));

export const getPlantThroughputSeries = (range) => recordAction('getPlantThroughputSeries', { range }, [
  { period: '06:00', tonnes: 420 },
  { period: '12:00', tonnes: 468 },
  { period: '18:00', tonnes: 451 },
]);

export const queueMaintenanceManual = (file, assetId) => recordAction('queueMaintenanceManual', { file: fileMetadata(file), assetId },
  appendRecord('maintenanceManualQueue', { file: fileMetadata(file), assetId, status: 'queued' }));

export const getTroubleshootingPrompts = (assetId) => recordAction('getTroubleshootingPrompts', { assetId }, [
  `Review recent fault codes for asset ${assetId}.`,
  'Compare vibration and temperature trends with the maintenance baseline.',
  'Confirm isolation and lockout procedures before field action.',
]);

export const logEquipmentDowntime = (assetId, reason, minutes) => recordAction('logEquipmentDowntime', { assetId, reason, minutes },
  appendRecord('equipmentDowntime', { assetId, reason, minutes: Number(minutes) || 0 }));

export const buildSafetyReportDraft = (filters = {}) => recordAction('buildSafetyReportDraft', { filters },
  appendRecord('safetyReportDrafts', { filters, status: 'draft' }));

export const saveIncidentLog = (incident = {}) => recordAction('saveIncidentLog', { incident },
  appendRecord('safetyIncidents', incident));

export const queueSafetyAuditDoc = (file) => recordAction('queueSafetyAuditDoc', { file: fileMetadata(file) },
  appendRecord('safetyAuditQueue', { file: fileMetadata(file), status: 'queued' }));

export const filterHazardZones = (severity) => recordAction('filterHazardZones', { severity }, {
  severity,
  zoneIds: severity ? [`zone-${String(severity).toLowerCase()}`] : ['zone-low', 'zone-medium', 'zone-high'],
});

export const exportEnvComplianceReport = (period) => recordAction('exportEnvComplianceReport', { period }, {
  period,
  filename: `environmental-compliance-${period}.csv`,
  content: 'Illustrative environmental compliance report',
});

export const toggleReclamationLayers = (showWaste, showRehab) => recordAction('toggleReclamationLayers', { showWaste, showRehab }, {
  showWaste: Boolean(showWaste),
  showRehab: Boolean(showRehab),
});

export const simulateEmissionsImpact = (dustSuppressionPct) => recordAction('simulateEmissionsImpact', { dustSuppressionPct }, {
  estimatedDustReductionPct: Math.min(100, Math.max(0, Number(dustSuppressionPct || 0))),
});

export const getPermitExpiryAlerts = (daysAhead) => recordAction('getPermitExpiryAlerts', { daysAhead }, [
  { permit: 'Air emissions permit', expiresInDays: 42 },
  { permit: 'Discharge permit', expiresInDays: 118 },
].filter((item) => item.expiresInDays <= Number(daysAhead || 365)));

export const getAssignedHaulRoutes = (operatorId) => recordAction('getAssignedHaulRoutes', { operatorId }, [
  { id: 'route-a', name: 'North pit to crusher', operatorId },
  { id: 'route-b', name: 'South stockpile loop', operatorId },
]);

export const getExclusionZones = (shiftId) => recordAction('getExclusionZones', { shiftId }, [
  { id: 'zone-north', name: 'North blast exclusion', shiftId },
  { id: 'zone-east', name: 'East access exclusion', shiftId },
]);

export const getAssignedBlastPlan = (planId) => recordAction('getAssignedBlastPlan', { planId }, {
  planId,
  name: `Blast plan ${planId}`,
  status: 'assigned',
});

export const getLevelMap = (levelCode) => recordAction('getLevelMap', { levelCode }, {
  levelCode,
  mapUrl: null,
  status: 'illustrative',
});

export const queueHandwrittenShiftLog = (imageFile) => recordAction('queueHandwrittenShiftLog', { file: fileMetadata(imageFile) },
  appendRecord('handwrittenShiftLogQueue', { file: fileMetadata(imageFile), status: 'queued' }));

export const getSopPrompts = (topic) => recordAction('getSopPrompts', { topic }, [
  `Review the approved SOP for ${topic || 'the assigned underground task'}.`,
  'Confirm current gas, ground, communication and escape-route status.',
  'Escalate any discrepancy to the mine supervisor.',
]);

