import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Factory,
  FileCheck2,
  HardHat,
  Layers,
  Leaf,
  Mountain,
  Send,
  ShieldAlert,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { runRoleFunction } from '../../services/roleFunctionRegistry';
import useActiveRole, { ROLE_WORK_MAP_GROUPS, WORK_MAP_ROLE_LABELS } from '../../hooks/useActiveRole';
import {
  CentralizedAuditFeed,
  CentralDataRegister,
  RoleFeedback,
  RoleKpiCard,
  RoleRecordList,
} from './roleWorkspaceShared';
import {
  downloadTextFile,
  formatTimestamp,
  useRoleHubSnapshot,
} from './roleWorkspaceUtils';

const buildDepartmentCards = (state) => [
  {
    roleId: 'geologist',
    label: 'Geology & Reserves',
    icon: Mountain,
    count: state.oreBodyLayers.length + state.assayCoreUploads.length,
    detail: `${state.oreBodyLayers.length} layers · ${state.assayCoreUploads.length} core PDFs`,
    status: state.oreBodyLayers.length + state.assayCoreUploads.length > 0 ? 'Active' : 'Standby',
    tone: 'ok',
  },
  {
    roleId: 'mine_surveyor_drone_operator',
    label: 'Survey & Drone',
    icon: Layers,
    count: state.surveyBoundaries.length + state.droneFlightMetadata.length,
    detail: `${state.surveyBoundaries.length} boundaries · ${state.droneFlightMetadata.length} flights`,
    status: state.surveyBoundaries.length > 0 ? 'Updated' : 'Standby',
    tone: 'ok',
  },
  {
    roleId: 'mining_engineer',
    label: 'Mine Design',
    icon: Factory,
    count: state.pitBenchGeometry.length + state.simulations.filter((s) => s.kind === 'extraction').length,
    detail: `${state.pitBenchGeometry.length} bench updates`,
    status: 'Synced',
    tone: 'ok',
  },
  {
    roleId: 'drill_and_blast_engineer',
    label: 'Drill & Blast',
    icon: AlertTriangle,
    count: state.blastDesignSheets.length + state.blastSafetyChecklists.length,
    detail: `${state.blastSafetyChecklists.length} checklists · ${state.blastDesignSheets.length} sheets`,
    status: state.blastSafetyChecklists.some((c) => !c.clearanceConfirmed) ? 'Check' : 'Ready',
    tone: state.blastSafetyChecklists.some((c) => !c.clearanceConfirmed) ? 'warn' : 'ok',
  },
  {
    roleId: 'geotechnical_engineer',
    label: 'Geotechnical',
    icon: ShieldAlert,
    count: state.geotechInspections.length + state.acknowledgedSlopeAlerts.length,
    detail: `${state.acknowledgedSlopeAlerts.length} alerts acked · ${state.geotechInspections.length} inspections`,
    status: state.simulations.some((s) => s.kind === 'slope_stability' && s.stabilityBand === 'critical') ? 'Alert' : 'Monitored',
    tone: state.simulations.some((s) => s.kind === 'slope_stability' && s.stabilityBand === 'critical') ? 'danger' : 'ok',
  },
  {
    roleId: 'metallurgist',
    label: 'Metallurgy & Plant',
    icon: BarChart3,
    count: state.labAssayBatches.length + state.simulations.filter((s) => s.kind === 'recovery_rate').length,
    detail: `${state.labAssayBatches.length} assay batches queued`,
    status: 'Synced',
    tone: 'ok',
  },
  {
    roleId: 'mechanical_electrical_engineer',
    label: 'Maintenance (M&E)',
    icon: Wrench,
    count: state.equipmentDowntime.length + state.maintenanceManuals.length,
    detail: `${state.equipmentDowntime.reduce((sum, item) => sum + (Number(item.minutes) || 0), 0)} min downtime`,
    status: state.equipmentDowntime.length > 0 ? 'Logged' : 'Clear',
    tone: state.equipmentDowntime.length > 0 ? 'warn' : 'ok',
  },
  {
    roleId: 'health_safety_manager',
    label: 'Health & Safety',
    icon: HardHat,
    count: state.incidentLogs.length + state.safetyAuditDocs.length + state.safetyReportDrafts.length,
    detail: `${state.incidentLogs.length} incidents · ${state.safetyReportDrafts.length} drafts`,
    status: state.incidentLogs.some((i) => i.severity === 'critical' || i.severity === 'high') ? 'Review' : 'Active',
    tone: state.incidentLogs.some((i) => i.severity === 'critical' || i.severity === 'high') ? 'danger' : 'ok',
  },
  {
    roleId: 'environmental_manager',
    label: 'Environment',
    icon: Leaf,
    count: state.simulations.filter((s) => s.kind === 'emissions_impact').length,
    detail: `Waste: ${state.reclamationLayers.showWaste ? 'ON' : 'OFF'} · Rehab: ${state.reclamationLayers.showRehab ? 'ON' : 'OFF'}`,
    status: 'Compliant',
    tone: 'ok',
  },
  {
    roleId: 'underground_miner_supervisor',
    label: 'Field Shift Logs',
    icon: ClipboardCheck,
    count: state.handwrittenShiftLogs.length,
    detail: `${state.handwrittenShiftLogs.length} scanned logs queued`,
    status: state.handwrittenShiftLogs.length > 0 ? 'Received' : 'Standby',
    tone: 'neutral',
  },
];

function DepartmentHubGrid({ state }) {
  const cards = useMemo(() => buildDepartmentCards(state), [state]);
  return (
    <section className="role-dashboard-card rw-card" aria-label="Centralized department hub">
      <div className="role-dashboard-card-heading">
        <div>
          <span className="intelligence-eyebrow">CENTRALIZED PROJECT CONTROL</span>
          <h2>Live department roll-up</h2>
        </div>
        <Layers size={18} aria-hidden="true" />
      </div>
      <p className="rw-card-subtitle">
        Consolidated view of submissions from every department. Review, approve, and comment in the central data register below without switching your session role.
      </p>
      <div className="rw-dept-grid">
        {cards.map(({ roleId, label, icon: Icon, count, detail, status, tone }) => (
          <article key={roleId} className="rw-dept-card">
            <div className="rw-dept-card-top">
              <strong><Icon size={14} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} aria-hidden="true" />{label}</strong>
              <em className={`rw-badge rw-badge--${tone}`}>{status}</em>
            </div>
            <div className="rw-dept-card-meta">
              <b>{count}</b>
            </div>
            <small>{detail}</small>
          </article>
        ))}
      </div>
    </section>
  );
}

export function GeneralManagerWorkspace({ activeProject }) {
  const { activeRole } = useActiveRole('general_manager');
  const { state, auditLog } = useRoleHubSnapshot();
  const [period, setPeriod] = useState('current_month');
  const [kpis, setKpis] = useState(() => {
    const res = runRoleFunction(activeRole.id, 'fetchExecutiveKpis', { period: 'current_month' });
    return res.ok ? res.data : null;
  });
  const [reportId, setReportId] = useState(() => state.submittedReports[0]?.reportId || 'RPT-2026-Q4');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [exportFormat, setExportFormat] = useState('pdf');
  const [feedback, setFeedback] = useState(null);

  const refreshKpis = (nextPeriod = period) => {
    setPeriod(nextPeriod);
    const res = runRoleFunction(activeRole.id, 'fetchExecutiveKpis', { period: nextPeriod });
    if (res.ok) {
      setKpis(res.data);
      setFeedback({ message: `Executive KPIs loaded for ${nextPeriod.replace('_', ' ')}.`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handleApprove = (e) => {
    e.preventDefault();
    const res = runRoleFunction(activeRole.id, 'approveRegulatoryReport', {
      reportId: reportId.trim() || 'RPT-LATEST',
      notes: approvalNotes.trim(),
      approvedBy: 'General Manager',
    });
    if (res.ok) {
      setApprovalNotes('');
      setFeedback({ message: `Report "${res.data.reportId}" approved and logged.`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handleExport = () => {
    const res = runRoleFunction(activeRole.id, 'exportApprovedReport', {
      reportId: reportId.trim() || 'RPT-LATEST',
      format: exportFormat,
    });
    if (res.ok) {
      downloadTextFile(
        res.data.filename,
        typeof res.data.content === 'string' ? res.data.content : JSON.stringify(res.data, null, 2),
        exportFormat === 'json' ? 'application/json' : 'text/plain;charset=utf-8',
      );
      setFeedback({ message: `Exported ${res.data.filename}.`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const chartData = [
    { label: 'Production', actual: kpis?.productionTonnes || 98420, target: kpis?.targetTonnes || 102000 },
    { label: 'Pending Rev.', actual: state.submittedReports.length * 10000, target: 40000 },
    { label: 'Approved', actual: state.approvedReports.length * 15000, target: 60000 },
  ];

  return (
    <div className="rw-stack">
      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={TrendingUp} label="Production vs target" value={kpis ? `${Math.round(kpis.productionTonnes).toLocaleString()} t` : '—'} detail={`Target ${kpis ? kpis.targetTonnes.toLocaleString() : '—'} t`} />
        <RoleKpiCard icon={Factory} label="Fleet utilization" value={kpis ? `${kpis.fleetUtilizationPct}%` : '—'} detail="Site-wide average" tone="indigo" />
        <RoleKpiCard icon={Leaf} label="Scope 1 emissions" value={kpis ? `${kpis.scope1TonnesCo2e.toLocaleString()} t` : '—'} detail="CO₂e estimate" tone="slate" />
        <RoleKpiCard icon={ShieldAlert} label="Open incidents & actions" value={(kpis?.openSafetyActions || 0) + state.incidentLogs.length} detail={`${state.incidentLogs.length} newly logged`} tone={state.incidentLogs.length ? 'amber' : 'teal'} />
      </div>

      <RoleFeedback feedback={feedback} />

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div>
              <span className="intelligence-eyebrow">EXECUTIVE OUTLOOK</span>
              <h2>Portfolio performance</h2>
            </div>
            <select
              aria-label="KPI period"
              value={period}
              onChange={(e) => refreshKpis(e.target.value)}
              style={{ maxWidth: 160 }}
            >
              <option value="current_month">Current month</option>
              <option value="last_quarter">Last quarter</option>
              <option value="ytd">Year to date</option>
            </select>
          </div>
          <div className="rw-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid stroke="#e5eeec" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="actual" fill="#146c6c" radius={[6, 6, 0, 0]} />
                <Bar dataKey="target" fill="#da9c46" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="rw-result-metrics">
            <div><small>Cost / tonne</small><strong>${kpis?.costPerTonneUsd ?? '—'}</strong></div>
            <div><small>Pending reviews</small><strong>{state.submittedReports.length}</strong></div>
            <div><small>Approved reports</small><strong>{state.approvedReports.length}</strong></div>
          </div>
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div>
              <span className="intelligence-eyebrow">GOVERNANCE &amp; SIGN-OFF</span>
              <h2>Approve &amp; export regulatory reports</h2>
            </div>
            <FileCheck2 size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleApprove}>
            <div className="rw-form-row">
              <label>
                Report ID
                <input value={reportId} onChange={(e) => setReportId(e.target.value)} placeholder="e.g. RPT-2026-Q4" required />
              </label>
              <label>
                Export format
                <select value={exportFormat} onChange={(e) => setExportFormat(e.target.value)}>
                  <option value="pdf">PDF summary</option>
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                </select>
              </label>
            </div>
            <label>
              Executive approval notes
              <textarea value={approvalNotes} onChange={(e) => setApprovalNotes(e.target.value)} placeholder="Record sign-off conditions or observations…" />
            </label>
            <div className="rw-actions">
              <button type="submit" className="rw-btn rw-btn--primary">
                <CheckCircle2 size={15} aria-hidden="true" /> Approve report
              </button>
              <button type="button" className="rw-btn" onClick={handleExport}>
                <Download size={15} aria-hidden="true" /> Export approved
              </button>
            </div>
          </form>
          <RoleRecordList
            items={state.approvedReports.slice(0, 4)}
            emptyMessage="No reports approved yet in this session."
            renderItem={(item) => (
              <>
                <div>
                  <strong>{item.reportId}</strong>
                  <span>{item.approvedBy} · {formatTimestamp(item.approvedAt || item.createdAt)}</span>
                  {item.notes && <small>{item.notes}</small>}
                </div>
                <em className="rw-badge rw-badge--ok">approved</em>
              </>
            )}
          />
        </section>
      </div>

      <DepartmentHubGrid state={state} />
      <CentralDataRegister
        state={state}
        actorRoleId="general_manager"
        title="Project Director / Project Manager live data register"
      />
      <CentralizedAuditFeed auditLog={auditLog} title="All-site executive audit feed" />

      <div className="role-dashboard-link-card">
        <div>
          <strong>Executive &amp; operations reporting</strong>
          <p>{activeProject ? `Active project: ${activeProject.name}. ` : ''}Open consolidated formal reports and archival compliance packs.</p>
        </div>
        <Link to="/reports/operations">Open Reports <ArrowRight size={15} /></Link>
      </div>
    </div>
  );
}

export function MineManagerWorkspace({ activeProject }) {
  const { activeRole } = useActiveRole('mine_manager');
  const { state, auditLog } = useRoleHubSnapshot();
  const [shiftDate, setShiftDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shiftFeed, setShiftFeed] = useState(() => {
    const res = runRoleFunction(activeRole.id, 'loadShiftSummaryFeed', { date: new Date().toISOString().slice(0, 10) });
    return res.ok ? res.data : null;
  });
  const [userId, setUserId] = useState('');
  const [targetRole, setTargetRole] = useState('heavy_equipment_operator');
  const [shift, setShift] = useState('day');
  const [reportId, setReportId] = useState('OPS-SHIFT-01');
  const [reportTitle, setReportTitle] = useState('Daily Operations Consolidation');
  const [feedback, setFeedback] = useState(null);

  const loadFeed = (nextDate) => {
    setShiftDate(nextDate);
    const res = runRoleFunction(activeRole.id, 'loadShiftSummaryFeed', { date: nextDate });
    if (res.ok) {
      setShiftFeed(res.data);
      setFeedback({ message: `Shift feed refreshed for ${nextDate}.`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handleAssign = (e) => {
    e.preventDefault();
    if (!userId.trim()) return;
    const res = runRoleFunction(activeRole.id, 'updateTeamRoleAssignment', {
      userId: userId.trim(),
      roleId: targetRole,
      shift,
    });
    if (res.ok) {
      setUserId('');
      setFeedback({ message: `Assigned ${res.data.userId} to ${WORK_MAP_ROLE_LABELS[targetRole]?.shortLabel || targetRole} (${shift} shift).`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handleSubmitReview = (e) => {
    e.preventDefault();
    const res = runRoleFunction(activeRole.id, 'submitReportForReview', {
      reportId: reportId.trim() || `RPT-${Date.now()}`,
      title: reportTitle.trim() || 'Operations Review Report',
    });
    if (res.ok) {
      setFeedback({ message: `Submitted "${res.data.title}" to General Manager approval queue.`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const totalDowntimeMin = state.equipmentDowntime.reduce((sum, item) => sum + (Number(item.minutes) || 0), 0);

  return (
    <div className="rw-stack">
      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={Users} label="Team assignments" value={state.teamRoleAssignments.length} detail="Updated this session" />
        <RoleKpiCard icon={Send} label="Pending GM review" value={state.submittedReports.length} detail="Reports escalated" tone="indigo" />
        <RoleKpiCard icon={ShieldAlert} label="Open safety incidents" value={state.incidentLogs.length} detail="From H&S workspace" tone={state.incidentLogs.length ? 'rose' : 'teal'} />
        <RoleKpiCard icon={Wrench} label="Equipment downtime" value={`${totalDowntimeMin} min`} detail={`${state.equipmentDowntime.length} logged events`} tone={totalDowntimeMin > 0 ? 'amber' : 'slate'} />
      </div>

      <RoleFeedback feedback={feedback} />

      <DepartmentHubGrid state={state} />

      <div className="rw-grid-3">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div>
              <span className="intelligence-eyebrow">SHIFT COORDINATION</span>
              <h2>Shift summary feed</h2>
            </div>
            <ClipboardCheck size={18} aria-hidden="true" />
          </div>
          <label className="rw-form">
            <span>Shift date</span>
            <input type="date" value={shiftDate} onChange={(e) => loadFeed(e.target.value)} />
          </label>
          <RoleRecordList
            items={shiftFeed?.shifts || []}
            emptyMessage="No shift records for this date."
            renderItem={(item) => (
              <>
                <div>
                  <strong>{item.shift} Shift · {item.supervisor}</strong>
                  <span>{item.productionTonnes.toLocaleString()} t · {item.haulCycles} haul cycles</span>
                </div>
                <em className={`rw-badge rw-badge--${item.safetyAlerts > 0 ? 'warn' : 'ok'}`}>
                  {item.safetyAlerts} alerts
                </em>
              </>
            )}
          />
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div>
              <span className="intelligence-eyebrow">WORKFORCE</span>
              <h2>Assign team roles</h2>
            </div>
            <Users size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleAssign}>
            <label>
              Employee / ID
              <input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="e.g. EMP-204" required />
            </label>
            <div className="rw-form-row">
              <label>
                Role
                <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)}>
                  {ROLE_WORK_MAP_GROUPS.map((group) => (
                    <optgroup key={group.category} label={group.category}>
                      {group.roleIds.map((id) => (
                        <option key={id} value={id}>{WORK_MAP_ROLE_LABELS[id]?.shortLabel || id}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label>
                Shift
                <select value={shift} onChange={(e) => setShift(e.target.value)}>
                  <option value="day">Day</option>
                  <option value="night">Night</option>
                </select>
              </label>
            </div>
            <button type="submit" className="rw-btn rw-btn--primary">Save assignment</button>
          </form>
          <RoleRecordList
            items={state.teamRoleAssignments.slice(0, 4)}
            emptyMessage="No team assignments added yet."
            renderItem={(item) => (
              <>
                <div>
                  <strong>{item.userId}</strong>
                  <span>{WORK_MAP_ROLE_LABELS[item.roleId]?.shortLabel || item.roleId} · {item.shift}</span>
                </div>
                <em className="rw-badge rw-badge--ok">active</em>
              </>
            )}
          />
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div>
              <span className="intelligence-eyebrow">ESCALATION</span>
              <h2>Submit report for GM review</h2>
            </div>
            <Send size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleSubmitReview}>
            <label>
              Report ID
              <input value={reportId} onChange={(e) => setReportId(e.target.value)} required />
            </label>
            <label>
              Report title
              <input value={reportTitle} onChange={(e) => setReportTitle(e.target.value)} required />
            </label>
            <button type="submit" className="rw-btn rw-btn--primary">
              <Send size={14} aria-hidden="true" /> Escalate to GM
            </button>
          </form>
          <RoleRecordList
            items={state.submittedReports.slice(0, 4)}
            emptyMessage="No reports queued for review."
            renderItem={(item) => (
              <>
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.reportId} · {formatTimestamp(item.createdAt)}</span>
                </div>
                <em className="rw-badge rw-badge--warn">pending</em>
              </>
            )}
          />
        </section>
      </div>

      <CentralDataRegister
        state={state}
        actorRoleId="mine_manager"
        title="Mine Manager live cross-department data register"
      />
      <CentralizedAuditFeed auditLog={auditLog} title="Project Manager live cross-role audit log" />

      <div className="role-dashboard-link-card">
        <div>
          <strong>Shift handover log</strong>
          <p>{activeProject ? `Coordinating ${activeProject.name}. ` : ''}Pass production, equipment, safety, and open work between shifts.</p>
        </div>
        <Link to="/shift-handover">Open Shift Handover <ArrowRight size={15} /></Link>
      </div>
    </div>
  );
}
