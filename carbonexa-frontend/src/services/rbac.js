export const roles = {
  // Existing role IDs, names, and legacy permissions stay stable for stored demo sessions.
  mining_engineer: {
    label: 'Mining Engineer',
    shortLabel: 'Engineer',
    dashboardLabel: 'Mining Engineering Workspace',
    reportsLabel: 'Engineering Reports',
    reportsPath: '/reports/engineering',
    category: 'Engineering & Technical Operations',
  },
  geologist: {
    label: 'Geologist',
    shortLabel: 'Geologist',
    dashboardLabel: 'Geology & GIS Workspace',
    reportsLabel: 'Geology Reports',
    reportsPath: '/reports/geology',
    category: 'Exploration & Planning',
  },
  operational_manager: {
    label: 'Operational Manager',
    shortLabel: 'Operations',
    dashboardLabel: 'Operations Control Center',
    reportsLabel: 'Operations Reports',
    reportsPath: '/reports/operations',
    category: 'Leadership & Management',
    targetEquivalent: 'Mine Manager / Site Manager',
  },
  mine_manager: {
    label: 'Mine Manager / Site Manager',
    shortLabel: 'Mine Manager',
    dashboardLabel: 'Mine Management Workspace',
    reportsLabel: 'Operations Reports',
    reportsPath: '/reports/operations',
    category: 'Leadership & Management',
  },
  compliance_reporting: {
    label: 'Technical & Compliance Officer',
    shortLabel: 'Compliance',
    dashboardLabel: 'Technical & Compliance Workspace',
    reportsLabel: 'Compliance Reports',
    reportsPath: '/reports/compliance',
    category: 'Safety, Environment & Compliance',
  },
  general_manager: {
    label: 'General Manager / Project Director',
    shortLabel: 'General Manager',
    dashboardLabel: 'Leadership & Project Overview',
    reportsLabel: 'Executive & Operations Reports',
    reportsPath: '/reports/operations',
    category: 'Leadership & Management',
  },
  mine_surveyor_drone_operator: {
    label: 'Mine Surveyor / Drone Operator',
    shortLabel: 'Mine Surveyor',
    dashboardLabel: 'Survey & Spatial Workspace',
    reportsLabel: 'Survey Reports',
    reportsPath: '/reports/geology',
    category: 'Exploration & Planning',
  },
  drill_and_blast_engineer: {
    label: 'Drill & Blast Engineer',
    shortLabel: 'Drill & Blast',
    dashboardLabel: 'Drill & Blast Engineering',
    reportsLabel: 'Drill & Blast Reports',
    reportsPath: '/reports/engineering',
    category: 'Engineering & Technical Operations',
  },
  geotechnical_engineer: {
    label: 'Geotechnical Engineer',
    shortLabel: 'Geotechnical',
    dashboardLabel: 'Geotechnical Engineering',
    reportsLabel: 'Geotechnical Reports',
    reportsPath: '/reports/engineering',
    category: 'Engineering & Technical Operations',
  },
  metallurgist: {
    label: 'Metallurgist / Mineral Processing Engineer',
    shortLabel: 'Metallurgy',
    dashboardLabel: 'Mineral Processing Workspace',
    reportsLabel: 'Processing Reports',
    reportsPath: '/reports/engineering',
    category: 'Engineering & Technical Operations',
  },
  mechanical_electrical_engineer: {
    label: 'Mechanical & Electrical Engineer',
    shortLabel: 'M&E Engineer',
    dashboardLabel: 'Mechanical & Electrical Workspace',
    reportsLabel: 'Maintenance Reports',
    reportsPath: '/reports/engineering',
    category: 'Engineering & Technical Operations',
  },
  health_safety_manager: {
    label: 'Health & Safety Manager / Officer',
    shortLabel: 'Health & Safety',
    dashboardLabel: 'Health & Safety Workspace',
    reportsLabel: 'Health & Safety Reports',
    reportsPath: '/reports/compliance',
    category: 'Safety, Environment & Compliance',
  },
  environmental_manager: {
    label: 'Environmental Manager / Specialist',
    shortLabel: 'Environment',
    dashboardLabel: 'Environmental Workspace',
    reportsLabel: 'Environmental Reports',
    reportsPath: '/reports/compliance',
    category: 'Safety, Environment & Compliance',
  },
  heavy_equipment_operator: {
    label: 'Heavy Equipment Operator',
    shortLabel: 'Equipment Operator',
    dashboardLabel: 'Equipment Operator Workspace',
    reportsLabel: 'Operations Reports',
    reportsPath: '/reports/operations',
    category: 'Field Execution & Extraction',
  },
  blaster_driller: {
    label: 'Blaster / Driller',
    shortLabel: 'Blaster / Driller',
    dashboardLabel: 'Drilling & Blasting Workspace',
    reportsLabel: 'Operations Reports',
    reportsPath: '/reports/operations',
    category: 'Field Execution & Extraction',
  },
  underground_miner_supervisor: {
    label: 'Underground Miner / Mine Supervisor',
    shortLabel: 'Underground',
    dashboardLabel: 'Underground Operations Workspace',
    reportsLabel: 'Operations Reports',
    reportsPath: '/reports/operations',
    category: 'Field Execution & Extraction',
  },
};

const legacyRoleAliases = {
  engineer_geologist: 'geologist',
  general_manager_project_director: 'general_manager',
  mine_manager_site_manager: 'mine_manager',
  drill_blast_engineer: 'drill_and_blast_engineer',
  metallurgist_mineral_processing_engineer: 'metallurgist',
  health_safety_manager_officer: 'health_safety_manager',
  environmental_manager_specialist: 'environmental_manager',
  underground_miner_mine_supervisor: 'underground_miner_supervisor',
};

export const moduleNames = ['GIS', 'OCR', 'RAG', 'Reports', 'WhatIf', 'Admin'];
const accessRank = { none: 0, read: 1, write: 2, full: 3 };

// Module access aligns with canonical role IDs. Existing legacy rolePermissions below remain untouched.
export const modulePermissionMatrix = {
  general_manager: { GIS: 'read', OCR: 'read', RAG: 'read', Reports: 'full', WhatIf: 'read', Admin: 'full' },
  operational_manager: { GIS: 'write', OCR: 'write', RAG: 'write', Reports: 'full', WhatIf: 'write', Admin: 'write' },
  mine_manager: { GIS: 'write', OCR: 'write', RAG: 'write', Reports: 'full', WhatIf: 'write', Admin: 'write' },
  geologist: { GIS: 'full', OCR: 'full', RAG: 'write', Reports: 'write', WhatIf: 'write', Admin: 'none' },
  mine_surveyor_drone_operator: { GIS: 'full', OCR: 'write', RAG: 'read', Reports: 'read', WhatIf: 'read', Admin: 'none' },
  mining_engineer: { GIS: 'full', OCR: 'write', RAG: 'write', Reports: 'write', WhatIf: 'full', Admin: 'none' },
  drill_and_blast_engineer: { GIS: 'write', OCR: 'write', RAG: 'write', Reports: 'write', WhatIf: 'full', Admin: 'none' },
  geotechnical_engineer: { GIS: 'full', OCR: 'write', RAG: 'write', Reports: 'write', WhatIf: 'full', Admin: 'none' },
  metallurgist: { GIS: 'read', OCR: 'write', RAG: 'write', Reports: 'write', WhatIf: 'write', Admin: 'none' },
  mechanical_electrical_engineer: { GIS: 'read', OCR: 'write', RAG: 'read', Reports: 'read', WhatIf: 'none', Admin: 'none' },
  health_safety_manager: { GIS: 'read', OCR: 'write', RAG: 'write', Reports: 'full', WhatIf: 'read', Admin: 'none' },
  environmental_manager: { GIS: 'write', OCR: 'write', RAG: 'write', Reports: 'full', WhatIf: 'write', Admin: 'none' },
  heavy_equipment_operator: { GIS: 'read', OCR: 'none', RAG: 'none', Reports: 'none', WhatIf: 'none', Admin: 'none' },
  blaster_driller: { GIS: 'read', OCR: 'none', RAG: 'none', Reports: 'none', WhatIf: 'none', Admin: 'none' },
  underground_miner_supervisor: { GIS: 'read', OCR: 'write', RAG: 'read', Reports: 'none', WhatIf: 'none', Admin: 'none' },
  // Existing technical/compliance role is retained and gets a compatible module-level preview.
  compliance_reporting: { GIS: 'read', OCR: 'write', RAG: 'write', Reports: 'full', WhatIf: 'read', Admin: 'write' },
};

export const normalizeRole = (role) => {
  const normalized = legacyRoleAliases[role] || role;
  return Object.prototype.hasOwnProperty.call(roles, normalized) ? normalized : 'operational_manager';
};

export const getModulePermissions = (role) => (
  modulePermissionMatrix[normalizeRole(role)] || modulePermissionMatrix.operational_manager
);

export const hasPermission = (role, module, action = 'read') => {
  const moduleAliases = { gis: 'GIS', ocr: 'OCR', rag: 'RAG', reports: 'Reports', whatIf: 'WhatIf', admin: 'Admin' };
  const normalizedModule = moduleAliases[module] || module;
  const normalizedAction = action === 'none' ? 'none' : action;
  const level = getModulePermissions(role)[normalizedModule];
  if (normalizedAction === 'none') return level === 'none';
  return Number.isInteger(accessRank[level])
    && Number.isInteger(accessRank[normalizedAction])
    && accessRank[level] >= accessRank[normalizedAction];
};

const legacyRolePermissions = {
  mining_engineer: {
    designMinePlans: true,
    editProductionPlans: true,
    uploadGeology: false,
    gisSpatialQuery: false,
    viewExecutiveKPIs: 'read',
    approveOperations: false,
    exportExecutiveSummaries: false,
    validateData: false,
    signOffReports: false,
    auditLineage: false,
  },
  geologist: {
    designMinePlans: false,
    editProductionPlans: false,
    uploadGeology: true,
    gisSpatialQuery: true,
    annotateGIS: true,
    editGIS: true,
    viewExecutiveKPIs: 'read',
    approveOperations: false,
    exportExecutiveSummaries: false,
    validateData: false,
    signOffReports: false,
    auditLineage: true,
  },
  operational_manager: {
    designMinePlans: false,
    editProductionPlans: false,
    uploadGeology: false,
    gisSpatialQuery: false,
    annotateGIS: false,
    editGIS: false,
    viewExecutiveKPIs: 'full',
    approveOperations: true,
    exportExecutiveSummaries: true,
    validateData: false,
    signOffReports: false,
    auditLineage: false,
  },
  compliance_reporting: {
    designMinePlans: false,
    editProductionPlans: false,
    uploadGeology: false,
    gisSpatialQuery: false,
    annotateGIS: false,
    editGIS: false,
    viewExecutiveKPIs: 'read',
    approveOperations: false,
    exportExecutiveSummaries: true,
    validateData: true,
    signOffReports: true,
    auditLineage: true,
  },
};

const addedRoleIds = Object.keys(roles).filter((roleId) => !legacyRolePermissions[roleId]);
const legacyPermissionsForAddedRole = (roleId) => {
  const permission = getModulePermissions(roleId);
  const gisReadable = permission.GIS !== 'none';
  const reportsReadable = permission.Reports !== 'none';
  return {
    designMinePlans: ['drill_and_blast_engineer', 'geotechnical_engineer'].includes(roleId),
    editProductionPlans: ['general_manager', 'operational_manager', 'mine_manager', 'metallurgist'].includes(roleId),
    uploadGeology: ['mine_surveyor_drone_operator', 'geotechnical_engineer'].includes(roleId),
    gisSpatialQuery: gisReadable,
    annotateGIS: hasPermission(roleId, 'GIS', 'write'),
    editGIS: hasPermission(roleId, 'GIS', 'write'),
    viewExecutiveKPIs: permission.Reports === 'full' ? 'full' : reportsReadable ? 'read' : false,
    approveOperations: hasPermission(roleId, 'Admin', 'write'),
    exportExecutiveSummaries: hasPermission(roleId, 'Reports', 'write'),
    validateData: hasPermission(roleId, 'Reports', 'write'),
    signOffReports: permission.Reports === 'full',
    auditLineage: permission.RAG !== 'none',
  };
};

export const rolePermissions = {
  ...legacyRolePermissions,
  ...Object.fromEntries(addedRoleIds.map((roleId) => [roleId, legacyPermissionsForAddedRole(roleId)])),
};

const geologistNavigation = ['/', '/role-dashboard', '/intelligence', '/projects', '/documents', '/reports/geology', '/ai-assistant', '/settings', '/notifications'];

const navigationForAddedRole = (roleId) => {
  const access = getModulePermissions(roleId);
  const paths = ['/', '/role-dashboard', '/settings', '/notifications'];
  if (access.GIS !== 'none') paths.push('/intelligence');
  if (access.OCR !== 'none') paths.push('/documents');
  if (access.RAG !== 'none') paths.push('/ai-assistant');
  if (access.Reports !== 'none') paths.push(roles[roleId].reportsPath);
  if (access.WhatIf !== 'none') paths.push('/analysis');
  if (access.Admin !== 'none') paths.push('/projects');
  if (access.Admin === 'full') paths.push('/archives', '/compliance');
  if (roleId === 'underground_miner_supervisor') paths.push('/shift-handover');
  return [...new Set(paths)];
};

export const roleNavItems = {
  mining_engineer: ['/', '/role-dashboard', '/projects', '/reports/engineering', '/documents', '/ai-assistant', '/settings', '/notifications'],
  geologist: geologistNavigation,
  // Keep old stored links valid while the old combined role is migrated to Geologist.
  engineer_geologist: geologistNavigation,
  operational_manager: ['/', '/role-dashboard', '/intelligence', '/projects', '/analysis', '/reports/operations', '/shift-handover', '/documents', '/ai-assistant', '/settings', '/notifications'],
  compliance_reporting: ['/', '/compliance', '/reports/compliance', '/documents', '/archives', '/ai-assistant', '/settings', '/notifications'],
  ...Object.fromEntries(addedRoleIds.map((roleId) => [roleId, navigationForAddedRole(roleId)])),
};

export const roleAssistantContext = {
  mining_engineer: 'Act for a Mining Engineer. Prioritize mine design, extraction sequencing, production targets, equipment capacity, slope and ground-control assumptions, and engineering review. Distinguish saved project values from illustrative examples.',
  geologist: 'Act for a Geologist. Prioritize boreholes, strata, ore boundaries and grade, sampling, geological models, GIS interpretation, exploration trends, and uncertainty in field data.',
  engineer_geologist: 'Act for a Geologist. Prioritize boreholes, strata, ore boundaries and grade, sampling, geological models, GIS interpretation, exploration trends, and uncertainty in field data.',
  operational_manager: 'Act for an Operational Manager. Prioritize daily extraction, equipment utilization, site alerts, resource allocation, production efficiency, safety risks, operational approvals, and concise executive recommendations.',
  compliance_reporting: 'Act for a Technical & Compliance Officer. Prioritize data validation, environmental indicators, emissions, audit lineage, report sign-off, regulatory workflows, and clear PDF/CSV export readiness.',
  general_manager: 'Act for a General Manager or Project Director. Focus on strategic tradeoffs, budgets, verified production KPIs, portfolio risk, and clear executive summaries.',
  mine_manager: 'Act for a Mine Manager or Site Manager. Prioritize shift summaries, team role assignments, report review, production coordination, safety, and operational approvals.',
  mine_surveyor_drone_operator: 'Act for a Mine Surveyor or Drone Operator. Focus on spatial accuracy, pit and tunnel surveys, drone terrain data, coordinate references, and survey validation.',
  drill_and_blast_engineer: 'Act for a Drill & Blast Engineer. Focus on blast patterns, charge calculations, vibration controls, exclusions, and engineering review. Do not invent site-specific explosive instructions.',
  geotechnical_engineer: 'Act for a Geotechnical Engineer. Focus on slope and rock stability, monitoring evidence, ground support, uncertainty, and approved review processes.',
  metallurgist: 'Act for a Metallurgist or Mineral Processing Engineer. Focus on ore characteristics, separation, recovery, processing constraints, and plant optimization evidence.',
  mechanical_electrical_engineer: 'Act for a Mechanical & Electrical Engineer. Focus on machinery, conveyors, ventilation, power systems, maintenance evidence, and equipment reliability.',
  health_safety_manager: 'Act for a Health & Safety Manager or Officer. Focus on risk assessments, incident evidence, statutory safety obligations, corrective actions, and approved procedures.',
  environmental_manager: 'Act for an Environmental Manager or Specialist. Focus on air and water quality, waste rock, reclamation, environmental permits, and monitoring evidence.',
  heavy_equipment_operator: 'Act for a Heavy Equipment Operator. Focus on equipment status, safe operating logs, haulage, and clear shift handover information.',
  blaster_driller: 'Act for a Blaster or Driller. Focus on drilling records, blast execution logs, site controls, and approved supervisor procedures. Do not invent explosive-loading instructions.',
  underground_miner_supervisor: 'Act for an Underground Miner or Mine Supervisor. Focus on face conditions, shift notes, ground support records, hazards, and approved site procedures.',
};

export const getRoleWorkspacePath = (role) => (
  normalizeRole(role) === 'compliance_reporting' ? '/compliance' : '/role-dashboard'
);

export const getReportsWorkspacePath = (role) => roles[normalizeRole(role)].reportsPath;

export const canAccessRoute = (role, path) => roleNavItems[normalizeRole(role)].includes(path);

export const modulePermissions = Object.fromEntries(
  Object.entries(modulePermissionMatrix).map(([roleId, permissions]) => [roleId, {
    gis: permissions.GIS,
    ocr: permissions.OCR,
    rag: permissions.RAG,
    reports: permissions.Reports,
    whatIf: permissions.WhatIf,
    admin: permissions.Admin,
  }])
);

export const roleFunctions = {
  general_manager: ['getExecutiveKpis', 'approveRegulatoryReport', 'exportApprovedReport'],
  operational_manager: ['updateTeamRoleAssignment', 'getShiftSummaryFeed', 'submitReportForReview'],
  mine_manager: ['updateTeamRoleAssignment', 'getShiftSummaryFeed', 'submitReportForReview'],
  geologist: ['saveOreBodyLayer', 'queueAssayOrCorePdf', 'calculateReservePreview', 'getGradeControlPrompts'],
  mine_surveyor_drone_operator: ['validateSurveyBoundary', 'saveDroneFlightMetadata', 'comparePitProgression', 'measureCoordinates'],
  mining_engineer: ['runExtractionSimulation', 'updatePitBenchGeometry', 'exportScheduleDraft'],
  drill_and_blast_engineer: ['toggleBlastPatternOverlay', 'simulateBlastImpact', 'queueBlastDesignSheet', 'saveBlastSafetyChecklist'],
  geotechnical_engineer: ['applyRiskZoneOverlay', 'simulateSlopeStability', 'queueGeotechInspection', 'acknowledgeSlopeAlert'],
  metallurgist: ['simulateRecoveryRate', 'queueLabAssayBatch', 'getPlantThroughputSeries'],
  mechanical_electrical_engineer: ['queueMaintenanceManual', 'getTroubleshootingPrompts', 'logEquipmentDowntime'],
  health_safety_manager: ['buildSafetyReportDraft', 'saveIncidentLog', 'queueSafetyAuditDoc', 'filterHazardZones'],
  environmental_manager: ['exportEnvComplianceReport', 'toggleReclamationLayers', 'simulateEmissionsImpact', 'getPermitExpiryAlerts'],
  heavy_equipment_operator: ['getAssignedHaulRoutes'],
  blaster_driller: ['getExclusionZones', 'getAssignedBlastPlan'],
  underground_miner_supervisor: ['getLevelMap', 'queueHandwrittenShiftLog', 'getSopPrompts'],
};

export const activeRoleStorageKey = 'carbonexa-active-role';
export const activeRoleChangedEvent = 'carbonexa-active-role-changed';
export const roleAuditLogStorageKey = 'carbonexa-role-action-log';

export const getActiveRole = () => {
  try {
    const stored = localStorage.getItem(activeRoleStorageKey);
    if (stored) return normalizeRole(stored);
  } catch {
    // Continue with the authenticated role fallback.
  }
  try {
    const auth = JSON.parse(sessionStorage.getItem('carbonexa-demo-auth') || localStorage.getItem('carbonexa-demo-auth') || '{}');
    return normalizeRole(auth.role);
  } catch {
    return 'operational_manager';
  }
};

export const setActiveRole = (roleId) => {
  const normalized = normalizeRole(roleId);
  try {
    localStorage.setItem(activeRoleStorageKey, normalized);
  } catch {
    // The role remains active for this session if storage is unavailable.
  }
  try {
    window.dispatchEvent(new CustomEvent(activeRoleChangedEvent, { detail: { roleId: normalized } }));
  } catch {
    // Window events are unavailable outside a browser session.
  }
  return normalized;
};

export const getRoleFunctions = (roleId) => roleFunctions[normalizeRole(roleId)] || [];

export const logRoleAction = (roleId, actionKey, payload = {}) => {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    roleId: normalizeRole(roleId),
    actionKey,
    payload,
    createdAt: new Date().toISOString(),
  };
  try {
    const current = JSON.parse(localStorage.getItem(roleAuditLogStorageKey) || '[]');
    const entries = Array.isArray(current) ? current : [];
    localStorage.setItem(roleAuditLogStorageKey, JSON.stringify([entry, ...entries].slice(0, 500)));
  } catch {
    // Audit entries cannot be persisted when browser storage is unavailable.
  }
  return entry;
};
