import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BarChart3, ClipboardCheck, Factory, FileText, Leaf, ShieldCheck, TrendingUp } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import MiningIntelligenceWorkbench from '../components/MiningIntelligenceWorkbench';
import ProjectGeologyExplorer from '../components/ProjectGeologyExplorer';
import IntelligenceErrorBoundary from '../components/IntelligenceErrorBoundary';
import { getMiningDataset, miningDatasets } from '../data/miningIntelligenceData';
import { useProjectResource } from '../hooks/useProjectResource';
import { productionService } from '../services/productionService';
import { roles } from '../services/rbac';
import useActiveRole, { WORK_MAP_ROLE_LABELS } from '../hooks/useActiveRole';
import { runRoleFunction } from '../services/roleFunctionRegistry';
import { serializeCsvRows } from '../utils/csvExport.js';
import { GeneralManagerWorkspace, MineManagerWorkspace } from '../components/roleWorkspaces/LeadershipWorkspaces';
import { GeologistToolsPanel, SurveyorWorkspace } from '../components/roleWorkspaces/ExplorationWorkspaces';
import {
  DrillBlastWorkspace,
  GeotechnicalWorkspace,
  MechanicalElectricalWorkspace,
  MetallurgistWorkspace,
  MiningEngineerToolsPanel,
} from '../components/roleWorkspaces/EngineeringWorkspaces';
import { EnvironmentalWorkspace, HealthSafetyWorkspace } from '../components/roleWorkspaces/SafetyEnvWorkspaces';
import {
  BlasterDrillerWorkspace,
  HeavyEquipmentOperatorWorkspace,
  UndergroundSupervisorWorkspace,
} from '../components/roleWorkspaces/FieldWorkspaces';
import '../components/roleWorkspaces/RoleWorkspaces.css';

const roleHeroMeta = {
  general_manager: {
    eyebrow: 'EXECUTIVE GOVERNANCE HUB',
    title: 'General Manager / Project Director',
    description: 'Executive KPIs, regulatory report sign-off, and centralized cross-department oversight.',
  },
  mine_manager: {
    eyebrow: 'CENTRALIZED PROJECT COMMAND HUB',
    title: 'Mine Manager / Project Manager',
    description: 'Central coordination across every mining team — live shift feeds, role assignments, escalations, and audit stream.',
  },
  geologist: {
    eyebrow: 'GEOLOGY & GIS WORKSPACE',
    title: 'Geology & Exploration Workspace',
    description: 'Interpret ore bodies, boreholes, assay PDFs, reserve estimates, and grade control evidence.',
  },
  mine_surveyor_drone_operator: {
    eyebrow: 'SURVEY & SPATIAL INTELLIGENCE',
    title: 'Mine Surveyor & Drone Operations',
    description: 'Validate spatial boundaries, log drone flights, compare pit progression, and measure 2D/3D coordinates.',
  },
  mining_engineer: {
    eyebrow: 'MINE DESIGN & ENGINEERING',
    title: 'Mining Engineering Workspace',
    description: 'Review design assumptions, run extraction simulations, update bench geometry, and export schedules.',
  },
  drill_and_blast_engineer: {
    eyebrow: 'DRILL & BLAST OPERATIONS',
    title: 'Drill & Blast Engineering',
    description: 'Toggle blast pattern overlays, simulate charge vibration impact, upload design sheets, and submit clearances.',
  },
  geotechnical_engineer: {
    eyebrow: 'SLOPE & GROUND CONTROL',
    title: 'Geotechnical Engineering',
    description: 'Manage risk overlays, model slope Factor of Safety, log inspections, and acknowledge radar alerts.',
  },
  metallurgist: {
    eyebrow: 'MINERAL PROCESSING & PLANT',
    title: 'Metallurgy & Processing Workspace',
    description: 'Simulate recovery rates, track plant throughput series, and queue lab assay batches.',
  },
  mechanical_electrical_engineer: {
    eyebrow: 'ASSET RELIABILITY & MAINTENANCE',
    title: 'Mechanical & Electrical Workspace',
    description: 'Log equipment downtime, index maintenance manuals, and run asset troubleshooting diagnostics.',
  },
  health_safety_manager: {
    eyebrow: 'HEALTH & SAFETY COMPLIANCE',
    title: 'Health & Safety Workspace',
    description: 'Log field incidents, filter hazard zones, queue statutory audit docs, and draft safety reports.',
  },
  environmental_manager: {
    eyebrow: 'ENVIRONMENTAL STEWARDSHIP',
    title: 'Environmental Management Workspace',
    description: 'Simulate dust suppression emissions, toggle reclamation layers, track permit expiries, and export compliance reports.',
  },
  heavy_equipment_operator: {
    eyebrow: 'FIELD EXECUTION · CAB VIEW',
    title: 'Heavy Equipment Operator',
    description: 'Distraction-free view of assigned haul routes and active field dispatch details.',
  },
  blaster_driller: {
    eyebrow: 'FIELD EXECUTION · BLAST CREW',
    title: 'Blaster / Driller Workspace',
    description: 'Review your assigned blast plan, firing window, and active exclusion perimeters.',
  },
  underground_miner_supervisor: {
    eyebrow: 'FIELD EXECUTION · UNDERGROUND',
    title: 'Underground Operations Supervisor',
    description: 'Inspect level maps, upload handwritten shift logs, and check approved underground SOP guidance.',
  },
};

const trend = [
  { week: 'W1', actual: 7200, projected: 7450 },
  { week: 'W2', actual: 7680, projected: 7720 },
  { week: 'W3', actual: 7510, projected: 8010 },
  { week: 'W4', actual: null, projected: 8240 },
  { week: 'W5', actual: null, projected: 8460 },
];

function MiningEngineeringWorkspace({ project }) {
  const { records, loading, error } = useProjectResource(productionService, project?.id || '');
  const inputs = project ? [
    ['Mine type', project.mineType],
    ['Mining method', project.miningMethod],
    ['Reserve estimate', project.geologicalReservesMt !== '' && project.geologicalReservesMt !== undefined ? `${project.geologicalReservesMt} MT` : ''],
    ['Annual production target', project.productionTarget !== '' && project.productionTarget !== undefined ? `${project.productionTarget} MT` : ''],
    ['Lease area', project.leaseAreaHa !== '' && project.leaseAreaHa !== undefined ? `${project.leaseAreaHa} ha` : ''],
    ['Planned start', project.startDate],
  ] : [];
  const completeInputs = inputs.filter(([, value]) => value).length;
  const readiness = inputs.length ? Math.round((completeInputs / inputs.length) * 100) : 0;

  return (
    <section className="engineering-workspace" aria-label="Mining engineering project planning">
      {!project ? (
        <section className="engineering-empty-project">
          <Factory size={24} aria-hidden="true" />
          <h2>Select a project to review its mine plan</h2>
          <p>Engineering inputs and production schedules are attached to project records. Select a project in the header to load them here.</p>
          <Link to="/projects">Open Projects <ArrowRight size={14} /></Link>
        </section>
      ) : (
        <>
          <div className="engineering-summary-grid">
            <article><span>PROJECT STAGE</span><strong>{project.status || 'Not set'}</strong><small>{project.projectType || 'Project type not recorded'}</small></article>
            <article><span>MINE TYPE</span><strong>{project.mineType || 'Not set'}</strong><small>{project.miningMethod || 'Mining method not recorded'}</small></article>
            <article><span>ANNUAL PRODUCTION TARGET</span><strong>{project.productionTarget ? `${project.productionTarget} MT` : 'Not set'}</strong><small>Saved project profile value</small></article>
            <article><span>DESIGN INPUTS</span><strong>{readiness}%</strong><small>{completeInputs} of {inputs.length} tracked inputs recorded</small></article>
          </div>

          <div className="engineering-workspace-grid">
            <section className="role-dashboard-card engineering-input-card">
              <div className="role-dashboard-card-heading"><div><span className="intelligence-eyebrow">DESIGN BASIS</span><h2>{project.name}</h2></div><Factory size={18} aria-hidden="true" /></div>
              <p className="engineering-card-intro">Review project-level assumptions before preparing an extraction sequence or production schedule.</p>
              <div className="engineering-input-list">
                {inputs.map(([label, value]) => (
                  <div key={label}><span className={value ? 'is-recorded' : 'is-missing'} aria-hidden="true">{value ? '✓' : '!'}</span><span><small>{label}</small><strong>{value || 'Not recorded'}</strong></span></div>
                ))}
              </div>
              <div className="engineering-card-actions"><Link to="/projects">Edit project profile <ArrowRight size={14} /></Link><Link to={`/projects/${encodeURIComponent(project.id)}`}>Open project workspace <ArrowRight size={14} /></Link></div>
            </section>

            <section className="role-dashboard-card engineering-schedule-card">
              <div className="role-dashboard-card-heading"><div><span className="intelligence-eyebrow">SAVED PROJECT DATA</span><h2>Production schedule</h2></div><BarChart3 size={18} aria-hidden="true" /></div>
              <p className="engineering-card-intro">Targets and actuals come from this project’s saved production records.</p>
              {loading ? <p className="engineering-schedule-state">Loading project production records…</p>
                : error ? <p className="engineering-schedule-state is-error" role="alert">{error}</p>
                  : records.length ? (
                    <div className="engineering-schedule-table-wrap"><table className="engineering-schedule-table"><thead><tr><th>Period</th><th>Target</th><th>Actual</th><th>Achievement</th></tr></thead><tbody>
                      {[...records].sort((first, second) => String(second.period || '').localeCompare(String(first.period || ''))).slice(0, 6).map((record) => <tr key={record.id}><td>{record.period || 'Period not set'}</td><td>{record.targetMt || 0} MT</td><td>{record.actualMt || 0} MT</td><td>{record.achievementPercent === '' || record.achievementPercent === undefined ? '—' : `${record.achievementPercent}%`}</td></tr>)}
                    </tbody></table></div>
                  ) : <p className="engineering-schedule-state">No project production schedule has been recorded yet. Add a period, target and actual in the project workspace.</p>}
              <div className="engineering-card-actions"><Link to={`/projects/${encodeURIComponent(project.id)}`}>Manage production records <ArrowRight size={14} /></Link><Link to="/reports/engineering">Prepare engineering report <ArrowRight size={14} /></Link></div>
            </section>
          </div>

          <div className="role-dashboard-link-card"><div><strong>Engineering reports</strong><p>Keep mine design reviews and schedule assessments separate from geology and operations reports.</p></div><Link to="/reports/engineering">Open Engineering Reports <ArrowRight size={15} /></Link></div>
          <p className="role-dashboard-demo-note" role="note">Readiness reflects only the project profile fields shown here. It is not a safety assessment or engineering approval.</p>
        </>
      )}
    </section>
  );
}

function RoleDashboard({
  user,
  datasetId = miningDatasets[0].id,
  onDatasetChange = () => {},
  selectedSectorId,
  onSelectSector = () => {},
  intelligencePreferences,
  activeProject,
}) {
  const role = user.role;
  const {
    activeRole,
    activeFunctions,
    canAccess,
    hasFunction,
  } = useActiveRole(role);
  const activeProjectId = activeProject?.id || '';
  const [geologySelection, setGeologySelection] = useState(() => ({
    projectId: activeProjectId,
    mode: activeProject ? 'project' : 'sample',
  }));
  const geologyView = geologySelection.projectId === activeProjectId
    ? geologySelection.mode
    : activeProject ? 'project' : 'sample';
  const [workflowApproved, setWorkflowApproved] = useState(false);
  const [managerActionMessage, setManagerActionMessage] = useState('');
  const [aiRecommendation, setAiRecommendation] = useState('');
  const [aiRecommendationError, setAiRecommendationError] = useState('');
  const [aiRecommendationLoading, setAiRecommendationLoading] = useState(false);
  const dataset = getMiningDataset(datasetId);
  const selectedSector = dataset.geojson.features.find((item) => item.id === selectedSectorId) || dataset.geojson.features[0];

  const changeGeologyView = (mode) => setGeologySelection({ projectId: activeProjectId, mode });

  const changeDataset = (nextId) => {
    const nextDataset = getMiningDataset(nextId);
    onDatasetChange(nextId);
    onSelectSector(nextDataset.geojson.features[0].id);
  };

  const runActiveRoleAction = (fnName, extraPayload = {}) => {
    const result = runRoleFunction(activeRole.id, fnName, {
      projectId: activeProject?.id || '',
      datasetId: dataset.id,
      ...extraPayload,
    });
    if (!result.ok) {
      setManagerActionMessage(result.error || `Blocked unauthorized action "${fnName}".`);
      return result;
    }
    setManagerActionMessage(`Recorded "${fnName}" for ${activeRole.id} (audit ${result.auditEntry.id}).`);
    return result;
  };

  const exportExecutiveSummary = () => {
    const exportFn = hasFunction('exportApprovedReport')
      ? 'exportApprovedReport'
      : hasFunction('exportScheduleDraft')
        ? 'exportScheduleDraft'
        : hasFunction('exportEnvComplianceReport')
          ? 'exportEnvComplianceReport'
          : 'exportApprovedReport';
    const result = runRoleFunction(activeRole.id, exportFn, {
      reportId: dataset.id,
      scheduleId: dataset.id,
      period: 'current_quarter',
      format: 'csv',
    });
    if (!result.ok) {
      setManagerActionMessage(result.error || 'Export is not authorized for the active role.');
      return;
    }
    try {
      const rows = [
        ['Block', dataset.name],
        ['Production tonnes', dataset.metrics.productionTonnes],
        ['Dispatch tonnes', dataset.metrics.dispatchTonnes],
        ['Fleet utilization percent', dataset.metrics.fleetUtilization],
        ['Scope 1 emissions tonnes', dataset.metrics.scope1Tonnes],
        ['Open anomaly sectors', dataset.geojson.features.filter((item) => item.properties.anomaly).length],
        ['Provenance', dataset.provenance],
      ];
      const csv = serializeCsvRows(rows);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `carbonexa-executive-summary-${dataset.id}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setManagerActionMessage(`Illustrative executive summary exported (audit ${result.auditEntry.id}).`);
    } catch (error) {
      setManagerActionMessage(error.message || 'The executive summary export could not be created.');
    }
  };

  const generateOperationalRecommendation = async () => {
    setAiRecommendationLoading(true);
    setAiRecommendationError('');
    try {
      const sampleIndicators = dataset.geojson.features.map((item) => ({
        sector: item.properties.name,
        productionTonnes: item.properties.production,
        dustIndex: item.properties.dust,
        dustThreshold: item.properties.dustLimit,
        anomaly: item.properties.anomaly,
        waterRisk: item.properties.waterRisk,
      }));
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Using only these illustrative demo indicators for ${dataset.name}, provide three short operational priorities for a mining operations manager. Label them as recommendations for sample data, do not claim they are live or verified, and mention risks requiring field review. Data: ${JSON.stringify(sampleIndicators)}`,
          history: [],
          role: 'operational_manager',
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'The AI recommendation service is unavailable.');
      if (typeof result?.text !== 'string' || !result.text.trim()) {
        throw new Error('The AI recommendation service returned an empty response.');
      }
      setAiRecommendation(result.text.trim());
    } catch (error) {
      setAiRecommendationError(error.message || 'The AI recommendation could not be generated.');
    } finally {
      setAiRecommendationLoading(false);
    }
  };

  const activeRoleId = activeRole.id;
  const heroMeta = roleHeroMeta[activeRoleId] || {
    eyebrow: activeRole.workDistribution.toUpperCase(),
    title: WORK_MAP_ROLE_LABELS[activeRoleId]?.label || roles[role].dashboardLabel,
    description: `Welcome, ${user.name}. Your workspace is tailored for ${roles[role].label.toLowerCase()} operations.`,
  };
  const isGeologist = activeRoleId === 'geologist';
  const isMiningEngineer = activeRoleId === 'mining_engineer';
  const isLegacyOperations = role === 'operational_manager';

  return (
    <main className={`workspace-page role-dashboard${isGeologist ? ' role-dashboard--geology' : ''}${isMiningEngineer ? ' role-dashboard--engineering' : ''}${isLegacyOperations || activeRoleId === 'mine_manager' || activeRoleId === 'general_manager' ? ' role-dashboard--operations' : ''}`}>
      <header className="role-dashboard-heading workspace-photo-hero">
        <div>
          <span className="intelligence-eyebrow">{heroMeta.eyebrow}</span>
          <h1>{heroMeta.title}</h1>
          <p>{heroMeta.description}</p>
        </div>
        {(isLegacyOperations || (isGeologist && geologyView === 'sample')) && (
          <label className="intelligence-dataset-picker">
            Sample data block
            <select value={dataset.id} onChange={(event) => changeDataset(event.target.value)}>
              {miningDatasets.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>
        )}
      </header>

      <p className="role-dashboard-demo-note" role="note">Illustrative local workspace data synced across roles in this browser session — no live telemetry or server records.</p>

      {activeRoleId === 'general_manager' && <GeneralManagerWorkspace activeProject={activeProject} />}

      {activeRoleId === 'mine_manager' && !isLegacyOperations && <MineManagerWorkspace activeProject={activeProject} />}

      {isMiningEngineer && (
        <>
          <MiningEngineeringWorkspace key={activeProject?.id || 'no-project'} project={activeProject} />
          <MiningEngineerToolsPanel activeProject={activeProject} />
        </>
      )}

      {activeRoleId === 'mine_surveyor_drone_operator' && <SurveyorWorkspace activeProject={activeProject} />}
      {activeRoleId === 'drill_and_blast_engineer' && <DrillBlastWorkspace activeProject={activeProject} />}
      {activeRoleId === 'geotechnical_engineer' && <GeotechnicalWorkspace activeProject={activeProject} />}
      {activeRoleId === 'metallurgist' && <MetallurgistWorkspace activeProject={activeProject} />}
      {activeRoleId === 'mechanical_electrical_engineer' && <MechanicalElectricalWorkspace activeProject={activeProject} />}
      {activeRoleId === 'health_safety_manager' && <HealthSafetyWorkspace activeProject={activeProject} />}
      {activeRoleId === 'environmental_manager' && <EnvironmentalWorkspace activeProject={activeProject} />}
      {activeRoleId === 'heavy_equipment_operator' && <HeavyEquipmentOperatorWorkspace activeProject={activeProject} />}
      {activeRoleId === 'blaster_driller' && <BlasterDrillerWorkspace activeProject={activeProject} />}
      {activeRoleId === 'underground_miner_supervisor' && <UndergroundSupervisorWorkspace activeProject={activeProject} />}

      {isGeologist && (
        <>
          {activeProject && (
            <div className="geology-workspace-tabs" role="group" aria-label="Geology data source">
              <button type="button" aria-pressed={geologyView === 'project'} className={geologyView === 'project' ? 'is-selected' : ''} onClick={() => changeGeologyView('project')}>
                Project records <span>{activeProject.name}</span>
              </button>
              <button type="button" aria-pressed={geologyView === 'sample'} className={geologyView === 'sample' ? 'is-selected' : ''} onClick={() => changeGeologyView('sample')}>
                Sample exploration <span>Illustrative data</span>
              </button>
            </div>
          )}
          {!activeProject && (
            <p className="geology-project-prompt" role="note">
              Choose a workspace project in the header to explore its saved geology and GIS records.{' '}
              <Link to="/projects">Open Projects <ArrowRight size={13} /></Link>
            </p>
          )}
          {activeProject && geologyView === 'project' ? (
            <ProjectGeologyExplorer key={activeProject.id} project={activeProject} />
          ) : (
            <IntelligenceErrorBoundary key={`gis-${dataset.id}`}>
              <MiningIntelligenceWorkbench
                dataset={dataset}
                role={role}
                selectedSectorId={selectedSector?.id}
                onSelectSector={onSelectSector}
                showGeologySectors={intelligencePreferences?.showGeologySectors ?? true}
                showBoreholeMarkers={intelligencePreferences?.showBoreholeMarkers ?? true}
                defaultGISQuery={intelligencePreferences?.defaultGISQuery ?? ''}
                environmentalAlertSectorIds={[]}
              />
            </IntelligenceErrorBoundary>
          )}
          <GeologistToolsPanel activeProject={activeProject} />
          <div className="role-dashboard-link-card">
            <div><strong>Geology reporting</strong><p>Prepare technical reports from verified geology, borehole and GIS findings.</p></div>
            <Link to="/reports/geology">Open Geology Reports <ArrowRight size={15} /></Link>
          </div>
        </>
      )}

      {isLegacyOperations && (
        <>
          <div className="role-dashboard-kpis">
            <Kpi icon={<TrendingUp size={18} />} label="Daily extraction" value={`${Math.round(dataset.metrics.productionTonnes / 30).toLocaleString()} t`} detail="Sample daily average" />
            <Kpi icon={<Factory size={18} />} label="Fleet utilization" value={`${dataset.metrics.fleetUtilization}%`} detail="Sample operational metric" />
            <Kpi icon={<AlertTriangle size={18} />} label="Active site alerts" value={dataset.geojson.features.filter((item) => item.properties.anomaly || item.properties.dust > item.properties.dustLimit).length} detail="Anomaly / dust indicators" />
            <Kpi icon={<Leaf size={18} />} label="Scope 1 emissions" value={`${dataset.metrics.scope1Tonnes.toLocaleString()} t`} detail="Synthetic telemetry estimate" />
          </div>
          <div className="role-dashboard-grid">
            <section className="role-dashboard-card role-trend-card">
              <div className="role-dashboard-card-heading"><div><span className="intelligence-eyebrow">PREDICTIVE TREND</span><h2>Production outlook</h2></div><BarChart3 size={18} /></div>
              <div className="role-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend}>
                    <CartesianGrid stroke="#e5eeec" strokeDasharray="3 3" />
                    <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 9 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="actual" stroke="#146c6c" strokeWidth={2} connectNulls={false} />
                    <Line type="monotone" dataKey="projected" stroke="#da9c46" strokeWidth={2} strokeDasharray="5 4" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <small>Sample forecast, not an AI prediction or production commitment.</small>
            </section>
            <section className="role-dashboard-card">
              <div className="role-dashboard-card-heading"><div><span className="intelligence-eyebrow">OPERATIONAL RECOMMENDATIONS</span><h2>Priority review</h2></div><ShieldCheck size={18} /></div>
              <p className="role-recommendation-note">Rule-based prompts from synthetic sample indicators. Request an AI-generated summary when the service is connected.</p>
              <ul className="role-recommendations">
                {dataset.geojson.features.filter((item) => item.properties.anomaly || item.properties.dust > item.properties.dustLimit).map((item) => (
                  <li key={item.id}><AlertTriangle size={15} /><span><strong>{item.properties.name}</strong><small>Check anomaly and environmental telemetry before the next shift.</small></span></li>
                ))}
                <li><ClipboardCheck size={15} /><span><strong>Review dispatch reconciliation</strong><small>Compare shift dispatch with weighbridge source records.</small></span></li>
              </ul>
              <button type="button" className="role-ai-recommendation-button" onClick={generateOperationalRecommendation} disabled={aiRecommendationLoading}>
                <ShieldCheck size={14} /> {aiRecommendationLoading ? 'Generating AI recommendation…' : 'Generate AI recommendation'}
              </button>
              {aiRecommendationError && <p className="role-manager-action-error" role="alert">{aiRecommendationError}</p>}
              {aiRecommendation && <p className="role-ai-recommendation" aria-live="polite">{aiRecommendation}</p>}
              <div className="role-manager-actions">
                <button
                  type="button"
                  disabled={!hasFunction('approveRegulatoryReport') && !hasFunction('submitReportForReview')}
                  onClick={() => {
                    const fnName = hasFunction('approveRegulatoryReport') ? 'approveRegulatoryReport' : 'submitReportForReview';
                    const result = runRoleFunction(activeRole.id, fnName, { reportId: dataset.id, notes: 'Demo review action' });
                    if (result.ok) {
                      setWorkflowApproved(true);
                      setManagerActionMessage(`Demo operational review recorded via ${fnName} (audit ${result.auditEntry.id}).`);
                    } else {
                      setManagerActionMessage(result.error || 'Action not authorized for this role.');
                    }
                  }}
                >
                  <ShieldCheck size={14} /> {workflowApproved ? 'Review approved' : 'Approve demo workflow'}
                </button>
                <button
                  type="button"
                  disabled={!canAccess('reports', 'read')}
                  onClick={exportExecutiveSummary}
                >
                  <FileText size={14} /> Export executive CSV
                </button>
                {canAccess('whatIf', 'read') && (
                  <Link className="role-card-action" to="/intelligence">Run what-if forecast <ArrowRight size={14} /></Link>
                )}
              </div>
              {managerActionMessage && <p className="role-manager-action-message" role="status">{managerActionMessage}</p>}
            </section>
          </div>
          <MineManagerWorkspace activeProject={activeProject} />
        </>
      )}

      <section className="role-dashboard-card" aria-label="Active role functions">
        <div className="role-dashboard-card-heading">
          <div>
            <span className="intelligence-eyebrow">{activeRole.workDistribution}</span>
            <h2>Authorized role function shortcuts</h2>
          </div>
          <ClipboardCheck size={18} aria-hidden="true" />
        </div>
        <div className="role-manager-actions">
          {activeFunctions.map((fnName) => (
            <button
              type="button"
              key={fnName}
              onClick={() => runActiveRoleAction(fnName)}
            >
              {fnName}
            </button>
          ))}
        </div>
        {managerActionMessage && !isLegacyOperations && (
          <p className="role-manager-action-message" role="status">{managerActionMessage}</p>
        )}
      </section>

    </main>
  );
}

function Kpi({ icon, label, value, detail }) {
  return (
    <article className="role-dashboard-kpi">
      <span>{icon}</span>
      <small>{label}</small>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  );
}

export default RoleDashboard;
