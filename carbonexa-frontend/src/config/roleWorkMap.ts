export type PermissionLevel = 'none' | 'read' | 'write' | 'full';

export type ModuleKey =
  | 'gis'
  | 'ocr'
  | 'rag'
  | 'reports'
  | 'whatIf'
  | 'admin';

export interface RoleWorkMapEntry {
  workDistribution: string;
  permissions: Record<ModuleKey, PermissionLevel>;
  functions: string[];
}

export const ROLE_WORK_MAP = {
  general_manager: {
    workDistribution: 'Leadership & Management',
    permissions: { gis: 'read', ocr: 'read', rag: 'read', reports: 'full', whatIf: 'read', admin: 'full' },
    functions: ['fetchExecutiveKpis', 'approveRegulatoryReport', 'exportApprovedReport'],
  },
  mine_manager: {
    workDistribution: 'Leadership & Management',
    permissions: { gis: 'write', ocr: 'write', rag: 'write', reports: 'full', whatIf: 'write', admin: 'write' },
    functions: ['updateTeamRoleAssignment', 'loadShiftSummaryFeed', 'submitReportForReview'],
  },
  geologist: {
    workDistribution: 'Exploration & Planning',
    permissions: { gis: 'full', ocr: 'full', rag: 'write', reports: 'write', whatIf: 'write', admin: 'none' },
    functions: ['saveOreBodyLayer', 'uploadAssayOrCorePdf', 'calculateReservePreview', 'getGradeControlPrompts'],
  },
  mine_surveyor_drone_operator: {
    workDistribution: 'Exploration & Planning',
    permissions: { gis: 'full', ocr: 'write', rag: 'read', reports: 'read', whatIf: 'read', admin: 'none' },
    functions: ['uploadSurveyBoundary', 'saveDroneFlightMetadata', 'comparePitProgression', 'measureCoordinates'],
  },
  mining_engineer: {
    workDistribution: 'Engineering & Technical Operations',
    permissions: { gis: 'full', ocr: 'write', rag: 'write', reports: 'write', whatIf: 'full', admin: 'none' },
    functions: ['runExtractionSimulation', 'updatePitBenchGeometry', 'exportScheduleDraft'],
  },
  drill_and_blast_engineer: {
    workDistribution: 'Engineering & Technical Operations',
    permissions: { gis: 'write', ocr: 'write', rag: 'write', reports: 'write', whatIf: 'full', admin: 'none' },
    functions: ['toggleBlastPatternOverlay', 'simulateBlastImpact', 'uploadBlastDesignSheet', 'submitBlastSafetyChecklist'],
  },
  geotechnical_engineer: {
    workDistribution: 'Engineering & Technical Operations',
    permissions: { gis: 'full', ocr: 'write', rag: 'write', reports: 'write', whatIf: 'full', admin: 'none' },
    functions: ['applyRiskZoneOverlay', 'simulateSlopeStability', 'uploadGeotechInspection', 'acknowledgeSlopeAlert'],
  },
  metallurgist: {
    workDistribution: 'Engineering & Technical Operations',
    permissions: { gis: 'read', ocr: 'write', rag: 'write', reports: 'write', whatIf: 'write', admin: 'none' },
    functions: ['simulateRecoveryRate', 'uploadLabAssayBatch', 'getPlantThroughputSeries'],
  },
  mechanical_electrical_engineer: {
    workDistribution: 'Engineering & Technical Operations',
    permissions: { gis: 'read', ocr: 'write', rag: 'read', reports: 'read', whatIf: 'none', admin: 'none' },
    functions: ['uploadMaintenanceManual', 'queryTroubleshootingRag', 'logEquipmentDowntime'],
  },
  health_safety_manager: {
    workDistribution: 'Safety, Environment & Compliance',
    permissions: { gis: 'read', ocr: 'write', rag: 'write', reports: 'full', whatIf: 'read', admin: 'none' },
    functions: ['buildSafetyReportDraft', 'submitIncidentLog', 'uploadSafetyAuditDoc', 'filterHazardZones'],
  },
  environmental_manager: {
    workDistribution: 'Safety, Environment & Compliance',
    permissions: { gis: 'write', ocr: 'write', rag: 'write', reports: 'full', whatIf: 'write', admin: 'none' },
    functions: ['exportEnvComplianceReport', 'toggleReclamationLayers', 'simulateEmissionsImpact', 'getPermitExpiryAlerts'],
  },
  heavy_equipment_operator: {
    workDistribution: 'Field Execution & Extraction',
    permissions: { gis: 'read', ocr: 'none', rag: 'none', reports: 'none', whatIf: 'none', admin: 'none' },
    functions: ['loadAssignedHaulRoutes'],
  },
  blaster_driller: {
    workDistribution: 'Field Execution & Extraction',
    permissions: { gis: 'read', ocr: 'none', rag: 'none', reports: 'none', whatIf: 'none', admin: 'none' },
    functions: ['loadExclusionZones', 'getAssignedBlastPlan'],
  },
  underground_miner_supervisor: {
    workDistribution: 'Field Execution & Extraction',
    permissions: { gis: 'read', ocr: 'write', rag: 'read', reports: 'none', whatIf: 'none', admin: 'none' },
    functions: ['loadLevelMap', 'uploadHandwrittenShiftLog', 'querySopRag'],
  },
} satisfies Record<string, RoleWorkMapEntry>;
