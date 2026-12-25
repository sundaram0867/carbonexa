import { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Download,
  FileText,
  FileUp,
  HardHat,
  Layers,
  Leaf,
  ShieldAlert,
  Wind,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { runRoleFunction } from '../../services/roleFunctionRegistry';
import {
  CentralHubBanner,
  EditableRecordList,
  RoleFeedback,
  RoleKpiCard,
  RoleRecordList,
} from './roleWorkspaceShared';
import {
  downloadTextFile,
  formatTimestamp,
  usePersistedState,
  useRoleHubSnapshot,
} from './roleWorkspaceUtils';

export function HealthSafetyWorkspace({ activeProject }) {
  const { state } = useRoleHubSnapshot();
  const [incident, setIncident] = useState({ title: '', severity: 'medium', location: 'Primary Crusher Ramp', description: '' });
  const [auditPeriod, setAuditPeriod] = useState('Q4-2026');
  const [auditFile, setAuditFile] = useState(null);
  const [hazardSeverity, setHazardSeverity] = useState('');
  const [zones, setZones] = useState(() => {
    const res = runRoleFunction('health_safety_manager', 'filterHazardZones', { severity: '' });
    return res.ok ? res.data.zones : [];
  });
  const [feedback, setFeedback] = useState(null);

  const submitIncident = (e) => {
    e.preventDefault();
    if (!incident.title.trim()) return;
    const res = runRoleFunction('health_safety_manager', 'submitIncidentLog', { incident });
    if (res.ok) {
      setIncident({ title: '', severity: 'medium', location: 'Primary Crusher Ramp', description: '' });
      setFeedback({ message: `Incident "${res.data.title}" (${res.data.severity}) logged and escalated to Project Manager hub.`, tone: 'ok' });
    }
  };

  const uploadAudit = (e) => {
    e.preventDefault();
    if (!auditFile) return;
    const res = runRoleFunction('health_safety_manager', 'uploadSafetyAuditDoc', { auditPeriod, file: auditFile });
    if (res.ok) {
      setAuditFile(null);
      setFeedback({ message: `Queued safety audit doc "${res.data.file.name}" (${res.data.auditPeriod}).`, tone: 'ok' });
    }
  };

  const buildDraft = () => {
    const res = runRoleFunction('health_safety_manager', 'buildSafetyReportDraft', {
      filters: { period: auditPeriod, severity: hazardSeverity || 'all', openIncidents: state.incidentLogs.length },
    });
    if (res.ok) {
      setFeedback({ message: `Safety compliance report draft ${res.data.id} saved and synced to Project Manager.`, tone: 'ok' });
    }
  };

  const filterZones = (severity) => {
    setHazardSeverity(severity);
    const res = runRoleFunction('health_safety_manager', 'filterHazardZones', { severity });
    if (res.ok) setZones(res.data.zones);
  };

  const highCount = state.incidentLogs.filter((i) => i.severity === 'high' || i.severity === 'critical').length;

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Health & Safety Manager" activeProject={activeProject} />

      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={ShieldAlert} label="Open incidents" value={state.incidentLogs.length} detail={`${highCount} high / critical`} tone={highCount > 0 ? 'rose' : 'teal'} />
        <RoleKpiCard icon={FileText} label="Report drafts" value={state.safetyReportDrafts.length} detail="Ready for review" tone="indigo" />
        <RoleKpiCard icon={FileUp} label="Audits queued" value={state.safetyAuditDocs.length} detail="Statutory docs" tone="slate" />
        <RoleKpiCard icon={AlertTriangle} label="Filtered hazard zones" value={zones.length} detail={hazardSeverity || 'All severities'} tone="amber" />
      </div>

      <RoleFeedback feedback={feedback} />

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">INCIDENT REPORTING</span><h2>Submit incident log</h2></div>
            <HardHat size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={submitIncident}>
            <label>Incident title<input value={incident.title} onChange={(e) => setIncident((i) => ({ ...i, title: e.target.value }))} placeholder="e.g. Loose rockfall near haul ramp" required /></label>
            <div className="rw-form-row">
              <label>Severity<select value={incident.severity} onChange={(e) => setIncident((i) => ({ ...i, severity: e.target.value }))}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label>
              <label>Location<input value={incident.location} onChange={(e) => setIncident((i) => ({ ...i, location: e.target.value }))} /></label>
            </div>
            <label>Description &amp; immediate action<textarea value={incident.description} onChange={(e) => setIncident((i) => ({ ...i, description: e.target.value }))} placeholder="Describe hazard, barricade status, and personnel safety…" /></label>
            <div className="rw-actions">
              <button type="submit" className="rw-btn rw-btn--danger">Submit incident log</button>
              <button type="button" className="rw-btn rw-btn--primary" onClick={buildDraft}>Build safety report draft</button>
            </div>
          </form>
          <EditableRecordList
            collectionKey="incidentLogs"
            items={state.incidentLogs}
            actorRoleId="health_safety_manager"
            emptyMessage="No safety incidents logged in this session."
            fields={[
              { key: 'title', label: 'Incident title' },
              { key: 'severity', label: 'Severity', type: 'select', options: [
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
                { value: 'critical', label: 'Critical' },
              ] },
              { key: 'location', label: 'Location' },
              { key: 'description', label: 'Description', type: 'textarea' },
            ]}
            getTitle={(item) => item.title}
            getSubtitle={(item) => `${item.location} · ${formatTimestamp(item.createdAt)}`}
            getDetail={(item) => item.description || ''}
            getBadge={(item) => ({
              label: item.severity,
              tone: item.severity === 'critical' || item.severity === 'high' ? 'danger' : item.severity === 'medium' ? 'warn' : 'ok',
            })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">HAZARD ZONES &amp; AUDITS</span><h2>Filter zones &amp; upload audit docs</h2></div>
            <ShieldAlert size={18} aria-hidden="true" />
          </div>
          <div className="rw-actions">
            {[['', 'All'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']].map(([val, label]) => (
              <button key={label} type="button" className={`rw-btn${hazardSeverity === val ? ' rw-btn--primary' : ''}`} onClick={() => filterZones(val)}>
                {label}
              </button>
            ))}
          </div>
          <RoleRecordList
            items={zones}
            emptyMessage="No hazard zones match this severity filter."
            renderItem={(zone) => (
              <>
                <div><strong>{zone.name}</strong><span>{zone.id}</span></div>
                <em className={`rw-badge rw-badge--${zone.severity === 'high' ? 'danger' : zone.severity === 'medium' ? 'warn' : 'ok'}`}>{zone.severity}</em>
              </>
            )}
          />
          <form className="rw-form" onSubmit={uploadAudit}>
            <div className="rw-form-row">
              <label>Audit period<input value={auditPeriod} onChange={(e) => setAuditPeriod(e.target.value)} /></label>
              <label>Audit file<input type="file" accept=".pdf,.doc,.docx,.xlsx" onChange={(e) => setAuditFile(e.target.files?.[0] || null)} /></label>
            </div>
            <button type="submit" className="rw-btn" disabled={!auditFile}><FileUp size={14} aria-hidden="true" /> Upload safety audit doc</button>
          </form>
        </section>
      </div>
    </div>
  );
}

export function EnvironmentalWorkspace({ activeProject }) {
  const { state } = useRoleHubSnapshot();
  const [dustSuppressionPct, setDustSuppressionPct] = useState(60);
  const [emissions, setEmissions] = useState(() => {
    const res = runRoleFunction('environmental_manager', 'simulateEmissionsImpact', { dustSuppressionPct: 60 });
    return res.ok ? res.data : null;
  });
  const [daysAhead, setDaysAhead] = useState(180);
  const [permits, setPermits] = useState(() => {
    const res = runRoleFunction('environmental_manager', 'getPermitExpiryAlerts', { daysAhead: 180 });
    return res.ok ? res.data : [];
  });
  const [period, setPeriod] = useState('Q4-2026');
  const [envReading, setEnvReading] = useState({ station: 'AQMS-North', pm10UgM3: 68, pm25UgM3: 28, noiseDb: 64, waterPh: 7.2, tssMgL: 34 });
  const [envReadings, setEnvReadings] = usePersistedState('carbonexa_env_readings', [
    { id: 'env-1', station: 'AQMS-East', pm10UgM3: 54, pm25UgM3: 21, noiseDb: 59, waterPh: 7.4, tssMgL: 28, status: 'Compliant' },
  ]);

  const handleAddEnvReading = (e) => {
    e.preventDefault();
    const ok = Number(envReading.pm10UgM3) <= 100 && Number(envReading.noiseDb) <= 75 && Number(envReading.waterPh) >= 6.5 && Number(envReading.waterPh) <= 8.5;
    const status = ok ? 'Compliant' : 'Exceedance';
    setEnvReadings((prev) => [{ id: `env-${Date.now()}`, ...envReading, status }, ...prev]);
    setFeedback({ message: `Recorded ${envReading.station} reading: ${status}.`, tone: ok ? 'ok' : 'error' });
  };
  const [feedback, setFeedback] = useState(null);

  const toggleLayer = (key) => {
    const nextPayload = {
      showWaste: key === 'waste' ? !state.reclamationLayers.showWaste : state.reclamationLayers.showWaste,
      showRehab: key === 'rehab' ? !state.reclamationLayers.showRehab : state.reclamationLayers.showRehab,
    };
    const res = runRoleFunction('environmental_manager', 'toggleReclamationLayers', nextPayload);
    if (res.ok) setFeedback({ message: `Updated layers (Waste: ${res.data.showWaste ? 'ON' : 'OFF'}, Rehab: ${res.data.showRehab ? 'ON' : 'OFF'}).`, tone: 'ok' });
  };

  const runEmissions = (val = dustSuppressionPct) => {
    setDustSuppressionPct(val);
    const res = runRoleFunction('environmental_manager', 'simulateEmissionsImpact', { dustSuppressionPct: val });
    if (res.ok) setEmissions(res.data);
  };

  const loadPermits = (days) => {
    setDaysAhead(days);
    const res = runRoleFunction('environmental_manager', 'getPermitExpiryAlerts', { daysAhead: days });
    if (res.ok) setPermits(res.data);
  };

  const exportEnv = () => {
    const res = runRoleFunction('environmental_manager', 'exportEnvComplianceReport', { period, format: 'csv' });
    if (res.ok) {
      downloadTextFile(res.data.filename, res.data.content, 'text/csv;charset=utf-8');
      setFeedback({ message: `Exported ${res.data.filename}.`, tone: 'ok' });
    }
  };

  const chartData = emissions ? [
    { metric: 'Baseline PM10', value: emissions.baselinePm10UgM3 },
    { metric: 'Projected PM10', value: emissions.projectedPm10UgM3 },
  ] : [];

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Environmental Manager" activeProject={activeProject} />

      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={Wind} label="Projected PM10" value={emissions ? `${emissions.projectedPm10UgM3} µg/m³` : '—'} detail={emissions ? `${emissions.estimatedReductionPct}% reduction` : 'Move slider'} />
        <RoleKpiCard icon={CalendarClock} label="Expiring permits" value={permits.length} detail={`Within ${daysAhead} days`} tone={permits.some((p) => p.expiresInDays < 60) ? 'amber' : 'indigo'} />
        <RoleKpiCard icon={Layers} label="Waste rock layer" value={state.reclamationLayers.showWaste ? 'ON' : 'OFF'} detail="GIS overlay" tone="slate" />
        <RoleKpiCard icon={Leaf} label="Rehab layer" value={state.reclamationLayers.showRehab ? 'ON' : 'OFF'} detail="Reclamation tracking" tone="teal" />
      </div>

      <RoleFeedback feedback={feedback} />

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">DUST &amp; EMISSIONS</span><h2>Emissions impact simulator</h2></div>
            <Wind size={18} aria-hidden="true" />
          </div>
          <div className="rw-range-wrap">
            <label htmlFor="dust-slider">Dust suppression level: <strong>{dustSuppressionPct}%</strong></label>
            <input id="dust-slider" type="range" min="0" max="100" value={dustSuppressionPct} onChange={(e) => runEmissions(Number(e.target.value))} />
          </div>
          <div className="rw-chart-wrap" style={{ height: 180 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid stroke="#e5eeec" strokeDasharray="3 3" />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#168a78" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="rw-toggle-grid">
            <button type="button" className={`rw-toggle-tile${state.reclamationLayers.showWaste ? ' is-active' : ''}`} onClick={() => toggleLayer('waste')}>
              <span><strong>Waste rock dumps</strong><small>Reclamation overlay</small></span>
              <em className={`rw-badge rw-badge--${state.reclamationLayers.showWaste ? 'ok' : 'neutral'}`}>{state.reclamationLayers.showWaste ? 'ON' : 'OFF'}</em>
            </button>
            <button type="button" className={`rw-toggle-tile${state.reclamationLayers.showRehab ? ' is-active' : ''}`} onClick={() => toggleLayer('rehab')}>
              <span><strong>Rehabilitation zones</strong><small>Vegetated cover</small></span>
              <em className={`rw-badge rw-badge--${state.reclamationLayers.showRehab ? 'ok' : 'neutral'}`}>{state.reclamationLayers.showRehab ? 'ON' : 'OFF'}</em>
            </button>
          </div>
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">PERMITS &amp; REPORTING</span><h2>Permit expiry alerts &amp; export</h2></div>
            <CalendarClock size={18} aria-hidden="true" />
          </div>
          <div className="rw-form-row">
            <label className="rw-form">
              <span>Lookahead window</span>
              <select value={daysAhead} onChange={(e) => loadPermits(Number(e.target.value))}>
                <option value={60}>Next 60 days</option>
                <option value={120}>Next 120 days</option>
                <option value={180}>Next 180 days</option>
                <option value={365}>Next 365 days</option>
              </select>
            </label>
            <label className="rw-form">
              <span>Export period</span>
              <input value={period} onChange={(e) => setPeriod(e.target.value)} />
            </label>
          </div>
          <RoleRecordList
            items={permits}
            emptyMessage="No permits expire within this window."
            renderItem={(p) => (
              <>
                <div><strong>{p.permit}</strong><span>Expires in {p.expiresInDays} days</span></div>
                <em className={`rw-badge rw-badge--${p.expiresInDays < 60 ? 'danger' : p.expiresInDays < 150 ? 'warn' : 'ok'}`}>{p.status.replace('_', ' ')}</em>
              </>
            )}
          />
          <button type="button" className="rw-btn rw-btn--primary" onClick={exportEnv}>
            <Download size={14} aria-hidden="true" /> Export environmental CSV
          </button>
        </section>
      </div>

      <section className="role-dashboard-card rw-card">
        <div className="role-dashboard-card-heading">
          <div><span className="intelligence-eyebrow">STATUTORY MONITORING LOG</span><h2>Air, noise &amp; water quality readings</h2></div>
          <Wind size={18} aria-hidden="true" />
        </div>
        <form className="rw-form" onSubmit={handleAddEnvReading}>
          <div className="rw-form-row">
            <label>Station<input value={envReading.station} onChange={(e) => setEnvReading((p) => ({ ...p, station: e.target.value }))} required /></label>
            <label>PM10 (µg/m³)<input type="number" min="0" value={envReading.pm10UgM3} onChange={(e) => setEnvReading((p) => ({ ...p, pm10UgM3: e.target.value }))} /></label>
            <label>PM2.5 (µg/m³)<input type="number" min="0" value={envReading.pm25UgM3} onChange={(e) => setEnvReading((p) => ({ ...p, pm25UgM3: e.target.value }))} /></label>
            <label>Noise (dB)<input type="number" min="0" value={envReading.noiseDb} onChange={(e) => setEnvReading((p) => ({ ...p, noiseDb: e.target.value }))} /></label>
            <label>Water pH<input type="number" step="0.1" min="0" max="14" value={envReading.waterPh} onChange={(e) => setEnvReading((p) => ({ ...p, waterPh: e.target.value }))} /></label>
            <label>TSS (mg/L)<input type="number" min="0" value={envReading.tssMgL} onChange={(e) => setEnvReading((p) => ({ ...p, tssMgL: e.target.value }))} /></label>
          </div>
          <button type="submit" className="rw-btn rw-btn--primary">Log environmental reading</button>
        </form>
        <ul className="rw-prompt-list">
          {envReadings.map((r) => (
            <li key={r.id}><strong>{r.station}</strong>: PM10 {r.pm10UgM3} µg/m³ · PM2.5 {r.pm25UgM3} µg/m³ · {r.noiseDb} dB · pH {r.waterPh} · TSS {r.tssMgL} mg/L — <strong>{r.status}</strong></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
