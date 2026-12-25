import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Download,
  Factory,
  FileUp,
  Flame,
  Gauge,
  Layers,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { runRoleFunction } from '../../services/roleFunctionRegistry';
import {
  CentralHubBanner,
  EditableRecordList,
  RoleFeedback,
  RoleKpiCard,
} from './roleWorkspaceShared';
import {
  downloadTextFile,
  formatTimestamp,
  useRoleHubSnapshot,
} from './roleWorkspaceUtils';

export function MiningEngineerToolsPanel({ activeProject }) {
  const { state } = useRoleHubSnapshot();
  const [simInputs, setSimInputs] = useState({ tonnes: 50000, fleetCount: 6, shiftCapacityTonnes: 3200, stripRatio: 2.4 });
  const [simResult, setSimResult] = useState(null);
  const [bench, setBench] = useState({ benchId: 'B-120', elevationM: 240, benchHeightM: 12, faceAngleDeg: 68, bermWidthM: 8 });
  const [scheduleId, setScheduleId] = useState('SCHED-2026-W1');
  const [feedback, setFeedback] = useState(null);
  const [telemetry, setTelemetry] = useState({ assetId: 'CRUSHER-01', powerKw: 420, voltageV: 415, hydraulicBar: 185, bearingTempC: 68 });
  const [telemetryLogs, setTelemetryLogs] = useState([
    { id: 'tel-1', assetId: 'SAG-MILL-02', powerKw: 1850, voltageV: 6600, hydraulicBar: 140, bearingTempC: 62, status: 'Normal' },
  ]);

  const handleAddTelemetry = (e) => {
    e.preventDefault();
    const status = Number(telemetry.bearingTempC) <= 85 && Number(telemetry.hydraulicBar) <= 220 ? 'Normal' : 'Alert';
    setTelemetryLogs((prev) => [{ id: `tel-${Date.now()}`, ...telemetry, status }, ...prev]);
    setFeedback({ message: `Logged telemetry for ${telemetry.assetId}: ${telemetry.powerKw} kW, ${telemetry.bearingTempC} °C — ${status}.`, tone: status === 'Normal' ? 'ok' : 'error' });
  };

  const handleSim = (e) => {
    e.preventDefault();
    const res = runRoleFunction('mining_engineer', 'runExtractionSimulation', { inputs: simInputs });
    if (res.ok) {
      setSimResult(res.data);
      setFeedback({ message: `Extraction plan needs ~${res.data.estimatedShifts} shifts (${res.data.fleetCount} trucks).`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handleBench = (e) => {
    e.preventDefault();
    const res = runRoleFunction('mining_engineer', 'updatePitBenchGeometry', { benchData: bench });
    if (res.ok) {
      setFeedback({ message: `Updated bench ${res.data.benchId} (${res.data.benchHeightM} m high, ${res.data.faceAngleDeg}° face).`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handleExport = () => {
    const res = runRoleFunction('mining_engineer', 'exportScheduleDraft', { scheduleId });
    if (res.ok) {
      downloadTextFile(res.data.filename, res.data.content, 'text/csv;charset=utf-8');
      setFeedback({ message: `Downloaded ${res.data.filename}.`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Mining Engineer" activeProject={activeProject} />
      <RoleFeedback feedback={feedback} />

      <section className="role-dashboard-card rw-card">
        <div className="role-dashboard-card-heading">
          <div><span className="intelligence-eyebrow">ELECTRICAL &amp; MECHANICAL TELEMETRY</span><h2>Equipment health readings (kW / V / bar / °C)</h2></div>
          <Activity size={18} aria-hidden="true" />
        </div>
        <form className="rw-form" onSubmit={handleAddTelemetry}>
          <div className="rw-form-row">
            <label>Asset ID<input value={telemetry.assetId} onChange={(e) => setTelemetry((p) => ({ ...p, assetId: e.target.value }))} required /></label>
            <label>Power (kW)<input type="number" min="0" value={telemetry.powerKw} onChange={(e) => setTelemetry((p) => ({ ...p, powerKw: e.target.value }))} /></label>
            <label>Voltage (V)<input type="number" min="0" value={telemetry.voltageV} onChange={(e) => setTelemetry((p) => ({ ...p, voltageV: e.target.value }))} /></label>
            <label>Hydraulic (bar)<input type="number" min="0" value={telemetry.hydraulicBar} onChange={(e) => setTelemetry((p) => ({ ...p, hydraulicBar: e.target.value }))} /></label>
            <label>Bearing temp (°C)<input type="number" value={telemetry.bearingTempC} onChange={(e) => setTelemetry((p) => ({ ...p, bearingTempC: e.target.value }))} /></label>
          </div>
          <button type="submit" className="rw-btn rw-btn--primary">Log telemetry reading</button>
        </form>
        <ul className="rw-prompt-list">
          {telemetryLogs.map((t) => (
            <li key={t.id}><strong>{t.assetId}</strong>: {t.powerKw} kW · {t.voltageV} V · {t.hydraulicBar} bar · {t.bearingTempC} °C — <strong>{t.status}</strong></li>
          ))}
        </ul>
      </section>

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">EXTRACTION SEQUENCING</span><h2>Extraction simulation &amp; export</h2></div>
            <Factory size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleSim}>
            <div className="rw-form-row">
              <label>Target tonnes<input type="number" min="0" value={simInputs.tonnes} onChange={(e) => setSimInputs((s) => ({ ...s, tonnes: e.target.value }))} /></label>
              <label>Fleet count<input type="number" min="1" value={simInputs.fleetCount} onChange={(e) => setSimInputs((s) => ({ ...s, fleetCount: e.target.value }))} /></label>
              <label>Shift capacity (t)<input type="number" min="100" value={simInputs.shiftCapacityTonnes} onChange={(e) => setSimInputs((s) => ({ ...s, shiftCapacityTonnes: e.target.value }))} /></label>
              <label>Strip ratio<input type="number" step="0.1" min="0" value={simInputs.stripRatio} onChange={(e) => setSimInputs((s) => ({ ...s, stripRatio: e.target.value }))} /></label>
            </div>
            <div className="rw-actions">
              <button type="submit" className="rw-btn rw-btn--primary">Run extraction simulation</button>
              <input aria-label="Schedule draft ID" value={scheduleId} onChange={(e) => setScheduleId(e.target.value)} style={{ maxWidth: 160 }} />
              <button type="button" className="rw-btn" onClick={handleExport}><Download size={14} aria-hidden="true" /> Export CSV</button>
            </div>
          </form>
          {simResult && (
            <div className="rw-result-box">
              <div className="rw-result-metrics">
                <div><small>Projected tonnes</small><strong>{simResult.projectedTonnes.toLocaleString()}</strong></div>
                <div><small>Est. shifts</small><strong>{simResult.estimatedShifts}</strong></div>
                <div><small>Strip ratio</small><strong>{simResult.stripRatio}:1</strong></div>
              </div>
            </div>
          )}
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">PIT DESIGN</span><h2>Update pit bench geometry</h2></div>
            <Layers size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleBench}>
            <div className="rw-form-row">
              <label>Bench ID<input value={bench.benchId} onChange={(e) => setBench((b) => ({ ...b, benchId: e.target.value }))} required /></label>
              <label>Elevation (m)<input type="number" value={bench.elevationM} onChange={(e) => setBench((b) => ({ ...b, elevationM: e.target.value }))} /></label>
              <label>Bench height (m)<input type="number" value={bench.benchHeightM} onChange={(e) => setBench((b) => ({ ...b, benchHeightM: e.target.value }))} /></label>
              <label>Face angle (°)<input type="number" value={bench.faceAngleDeg} onChange={(e) => setBench((b) => ({ ...b, faceAngleDeg: e.target.value }))} /></label>
            </div>
            <label>Berm width (m)<input type="number" value={bench.bermWidthM} onChange={(e) => setBench((b) => ({ ...b, bermWidthM: e.target.value }))} /></label>
            <button type="submit" className="rw-btn rw-btn--primary">Save bench geometry</button>
          </form>
          <EditableRecordList
            collectionKey="pitBenchGeometry"
            items={state.pitBenchGeometry}
            actorRoleId="mining_engineer"
            emptyMessage="No bench geometry edits saved yet."
            fields={[
              { key: 'benchId', label: 'Bench ID' },
              { key: 'elevationM', label: 'Elevation (m)', type: 'number' },
              { key: 'benchHeightM', label: 'Height (m)', type: 'number' },
              { key: 'faceAngleDeg', label: 'Face angle (°)', type: 'number' },
              { key: 'bermWidthM', label: 'Berm width (m)', type: 'number' },
            ]}
            getTitle={(item) => `${item.benchId} · RL ${item.elevationM} m`}
            getSubtitle={(item) => `Height ${item.benchHeightM} m · Face ${item.faceAngleDeg}° · Berm ${item.bermWidthM} m`}
            getBadge={() => ({ label: 'saved', tone: 'ok' })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
        </section>
      </div>
    </div>
  );
}

export function DrillBlastWorkspace({ activeProject }) {
  const { state } = useRoleHubSnapshot();
  const patterns = ['BP-101', 'BP-102', 'BP-103', 'BP-104'];
  const [blastInputs, setBlastInputs] = useState({ burden: 4.5, spacing: 5.2, chargeKg: 120 });
  const [impact, setImpact] = useState(null);
  const [designPattern, setDesignPattern] = useState('BP-101');
  const [designFile, setDesignFile] = useState(null);
  const [checklist, setChecklist] = useState({ patternId: 'BP-101', exclusionVerified: false, clearanceConfirmed: false, notes: '' });
  const [feedback, setFeedback] = useState(null);
  const [telemetry, setTelemetry] = useState({ assetId: 'CRUSHER-01', powerKw: 420, voltageV: 415, hydraulicBar: 185, bearingTempC: 68 });
  const [telemetryLogs, setTelemetryLogs] = useState([
    { id: 'tel-1', assetId: 'SAG-MILL-02', powerKw: 1850, voltageV: 6600, hydraulicBar: 140, bearingTempC: 62, status: 'Normal' },
  ]);

  const handleAddTelemetry = (e) => {
    e.preventDefault();
    const status = Number(telemetry.bearingTempC) <= 85 && Number(telemetry.hydraulicBar) <= 220 ? 'Normal' : 'Alert';
    setTelemetryLogs((prev) => [{ id: `tel-${Date.now()}`, ...telemetry, status }, ...prev]);
    setFeedback({ message: `Logged telemetry for ${telemetry.assetId}: ${telemetry.powerKw} kW, ${telemetry.bearingTempC} °C — ${status}.`, tone: status === 'Normal' ? 'ok' : 'error' });
  };

  const toggleOverlay = (patternId) => {
    const res = runRoleFunction('drill_and_blast_engineer', 'toggleBlastPatternOverlay', { patternId });
    if (res.ok) setFeedback({ message: `${patternId} overlay turned ${res.data.visible ? 'ON' : 'OFF'}.`, tone: 'ok' });
  };

  const runImpact = (e) => {
    e.preventDefault();
    const res = runRoleFunction('drill_and_blast_engineer', 'simulateBlastImpact', blastInputs);
    if (res.ok) setImpact(res.data);
  };

  const uploadSheet = (e) => {
    e.preventDefault();
    if (!designFile) return;
    const res = runRoleFunction('drill_and_blast_engineer', 'uploadBlastDesignSheet', { patternId: designPattern, file: designFile });
    if (res.ok) {
      setDesignFile(null);
      setFeedback({ message: `Queued blast sheet "${res.data.file.name}" for ${res.data.patternId}.`, tone: 'ok' });
    }
  };

  const submitChecklist = (e) => {
    e.preventDefault();
    const res = runRoleFunction('drill_and_blast_engineer', 'submitBlastSafetyChecklist', { checklist });
    if (res.ok) {
      setChecklist((c) => ({ ...c, notes: '' }));
      setFeedback({ message: `Blast checklist for ${res.data.patternId} sent to Project Manager hub.`, tone: 'ok' });
    }
  };

  const activeOverlays = Object.values(state.blastPatternOverlays).filter(Boolean).length;

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Drill & Blast Engineer" activeProject={activeProject} />

      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={Layers} label="Active overlays" value={`${activeOverlays} / ${patterns.length}`} detail="Blast patterns toggled" />
        <RoleKpiCard icon={Flame} label="Peak vibration est." value={impact ? `${impact.estimatedVibrationMmS} mm/s` : '—'} detail={impact ? `PF ${impact.estimatedPowderFactorKgM3} kg/m³` : 'Run simulation'} tone="amber" />
        <RoleKpiCard icon={FileUp} label="Design sheets" value={state.blastDesignSheets.length} detail="Queued locally" tone="indigo" />
        <RoleKpiCard icon={AlertTriangle} label="Safety checklists" value={state.blastSafetyChecklists.length} detail="Synced to PM hub" tone="rose" />
      </div>

      <RoleFeedback feedback={feedback} />

      <section className="role-dashboard-card rw-card">
        <div className="role-dashboard-card-heading">
          <div><span className="intelligence-eyebrow">PATTERN OVERLAYS</span><h2>Toggle blast pattern overlays</h2></div>
          <Layers size={18} aria-hidden="true" />
        </div>
        <div className="rw-toggle-grid">
          {patterns.map((id) => {
            const on = Boolean(state.blastPatternOverlays[id]);
            return (
              <button type="button" key={id} className={`rw-toggle-tile${on ? ' is-active' : ''}`} onClick={() => toggleOverlay(id)}>
                <span><strong>{id}</strong><small>{on ? 'Visible on map' : 'Hidden'}</small></span>
                <em className={`rw-badge rw-badge--${on ? 'ok' : 'neutral'}`}>{on ? 'ON' : 'OFF'}</em>
              </button>
            );
          })}
        </div>
      </section>

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">VIBRATION &amp; CHARGE MODEL</span><h2>Simulate blast impact</h2></div>
            <Flame size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={runImpact}>
            <div className="rw-form-row--3 rw-form-row">
              <label>Burden (m)<input type="number" step="0.1" value={blastInputs.burden} onChange={(e) => setBlastInputs((b) => ({ ...b, burden: e.target.value }))} /></label>
              <label>Spacing (m)<input type="number" step="0.1" value={blastInputs.spacing} onChange={(e) => setBlastInputs((b) => ({ ...b, spacing: e.target.value }))} /></label>
              <label>Charge (kg)<input type="number" step="1" value={blastInputs.chargeKg} onChange={(e) => setBlastInputs((b) => ({ ...b, chargeKg: e.target.value }))} /></label>
            </div>
            <button type="submit" className="rw-btn rw-btn--primary">Simulate blast impact</button>
          </form>
          {impact && (
            <div className="rw-result-box">
              <div className="rw-result-metrics">
                <div><small>Powder factor</small><strong>{impact.estimatedPowderFactorKgM3} kg/m³</strong></div>
                <div><small>Est. vibration</small><strong>{impact.estimatedVibrationMmS} mm/s</strong></div>
              </div>
            </div>
          )}

          <form className="rw-form" onSubmit={uploadSheet}>
            <div className="rw-form-row">
              <label>Pattern ID<select value={designPattern} onChange={(e) => setDesignPattern(e.target.value)}>{patterns.map((p) => <option key={p}>{p}</option>)}</select></label>
              <label>Design sheet<input type="file" accept=".pdf,.xlsx,.csv,.dxf" onChange={(e) => setDesignFile(e.target.files?.[0] || null)} /></label>
            </div>
            <button type="submit" className="rw-btn" disabled={!designFile}><FileUp size={14} aria-hidden="true" /> Upload blast design sheet</button>
          </form>
          <EditableRecordList
            collectionKey="blastDesignSheets"
            items={state.blastDesignSheets}
            actorRoleId="drill_and_blast_engineer"
            emptyMessage="No blast design sheets uploaded yet."
            fields={[
              { key: 'patternId', label: 'Pattern ID', type: 'select', options: patterns.map((p) => ({ value: p, label: p })) },
              { key: 'notes', label: 'Design notes', type: 'textarea' },
            ]}
            getTitle={(item) => `${item.patternId} · ${item.file?.name || 'Sheet'}`}
            getDetail={(item) => item.notes || ''}
            getBadge={() => ({ label: 'Sheet', tone: 'neutral' })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">PRE-BLAST CLEARANCE (EDITABLE)</span><h2>Safety checklist</h2></div>
            <AlertTriangle size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={submitChecklist}>
            <label>Pattern ID<select value={checklist.patternId} onChange={(e) => setChecklist((c) => ({ ...c, patternId: e.target.value }))}>{patterns.map((p) => <option key={p}>{p}</option>)}</select></label>
            <label className="rw-check-row"><input type="checkbox" checked={checklist.exclusionVerified} onChange={(e) => setChecklist((c) => ({ ...c, exclusionVerified: e.target.checked }))} /> Exclusion perimeter physically verified</label>
            <label className="rw-check-row"><input type="checkbox" checked={checklist.clearanceConfirmed} onChange={(e) => setChecklist((c) => ({ ...c, clearanceConfirmed: e.target.checked }))} /> Supervisor clearance confirmed</label>
            <label>Notes<textarea value={checklist.notes} onChange={(e) => setChecklist((c) => ({ ...c, notes: e.target.value }))} placeholder="Sentry posts, radio channel, wind notes…" /></label>
            <button type="submit" className="rw-btn rw-btn--primary">Submit safety checklist</button>
          </form>
          <EditableRecordList
            collectionKey="blastSafetyChecklists"
            items={state.blastSafetyChecklists}
            actorRoleId="drill_and_blast_engineer"
            emptyMessage="No pre-blast checklists submitted yet."
            fields={[
              { key: 'patternId', label: 'Pattern ID', type: 'select', options: patterns.map((p) => ({ value: p, label: p })) },
              { key: 'exclusionVerified', label: 'Exclusion perimeter verified', type: 'checkbox' },
              { key: 'clearanceConfirmed', label: 'Supervisor clearance confirmed', type: 'checkbox' },
              { key: 'notes', label: 'Notes', type: 'textarea' },
            ]}
            getTitle={(item) => `Pattern ${item.patternId}`}
            getSubtitle={(item) => formatTimestamp(item.createdAt)}
            getDetail={(item) => item.notes || ''}
            getBadge={(item) => ({
              label: item.exclusionVerified && item.clearanceConfirmed ? 'Cleared' : 'Pending',
              tone: item.exclusionVerified && item.clearanceConfirmed ? 'ok' : 'warn',
            })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
        </section>
      </div>
    </div>
  );
}

export function GeotechnicalWorkspace({ activeProject }) {
  const { state } = useRoleHubSnapshot();
  const [inputs, setInputs] = useState({ cohesion: 24, slopeAngle: 45, porePressure: 0.2 });
  const [stability, setStability] = useState(null);
  const [sector, setSector] = useState('North Wall');
  const [inspectionFile, setInspectionFile] = useState(null);
  const [alertId, setAlertId] = useState('SLOPE-ALERT-N12');
  const [alertNote, setAlertNote] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [telemetry, setTelemetry] = useState({ assetId: 'CRUSHER-01', powerKw: 420, voltageV: 415, hydraulicBar: 185, bearingTempC: 68 });
  const [telemetryLogs, setTelemetryLogs] = useState([
    { id: 'tel-1', assetId: 'SAG-MILL-02', powerKw: 1850, voltageV: 6600, hydraulicBar: 140, bearingTempC: 62, status: 'Normal' },
  ]);

  const handleAddTelemetry = (e) => {
    e.preventDefault();
    const status = Number(telemetry.bearingTempC) <= 85 && Number(telemetry.hydraulicBar) <= 220 ? 'Normal' : 'Alert';
    setTelemetryLogs((prev) => [{ id: `tel-${Date.now()}`, ...telemetry, status }, ...prev]);
    setFeedback({ message: `Logged telemetry for ${telemetry.assetId}: ${telemetry.powerKw} kW, ${telemetry.bearingTempC} °C — ${status}.`, tone: status === 'Normal' ? 'ok' : 'error' });
  };

  const toggleZone = (level) => {
    const next = !state.riskZoneOverlays[level];
    const res = runRoleFunction('geotechnical_engineer', 'applyRiskZoneOverlay', { zoneLevel: level, visible: next });
    if (res.ok) setFeedback({ message: `${level.toUpperCase()} risk zone overlay ${next ? 'enabled' : 'disabled'}.`, tone: 'ok' });
  };

  const runStability = (e) => {
    e.preventDefault();
    const res = runRoleFunction('geotechnical_engineer', 'simulateSlopeStability', { factorInputs: inputs });
    if (res.ok) setStability(res.data);
  };

  const uploadInspection = (e) => {
    e.preventDefault();
    if (!inspectionFile) return;
    const res = runRoleFunction('geotechnical_engineer', 'uploadGeotechInspection', { sector, file: inspectionFile });
    if (res.ok) {
      setInspectionFile(null);
      setFeedback({ message: `Uploaded inspection "${res.data.file.name}" for ${res.data.sector}.`, tone: 'ok' });
    }
  };

  const acknowledgeAlert = (e) => {
    e.preventDefault();
    const res = runRoleFunction('geotechnical_engineer', 'acknowledgeSlopeAlert', { alertId, note: alertNote });
    if (res.ok) {
      setAlertNote('');
      setFeedback({ message: `Alert ${res.data.alertId} acknowledged and reported to Project Manager.`, tone: 'ok' });
    }
  };

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Geotechnical Engineer" activeProject={activeProject} />

      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={ShieldAlert} label="Factor of Safety" value={stability ? stability.factorOfSafety : '—'} detail={stability ? stability.stabilityBand.toUpperCase() : 'Run model'} tone={stability?.stabilityBand === 'critical' ? 'rose' : stability?.stabilityBand === 'monitor' ? 'amber' : 'teal'} />
        <RoleKpiCard icon={Layers} label="Risk overlays" value={Object.values(state.riskZoneOverlays).filter(Boolean).length} detail="High / Med / Low active" tone="indigo" />
        <RoleKpiCard icon={FileUp} label="Inspections logged" value={state.geotechInspections.length} detail="Wall & berm reports" tone="slate" />
        <RoleKpiCard icon={AlertTriangle} label="Alerts acked" value={state.acknowledgedSlopeAlerts.length} detail="Synced to PM hub" tone="amber" />
      </div>

      <RoleFeedback feedback={feedback} />

      <section className="role-dashboard-card rw-card">
        <div className="role-dashboard-card-heading">
          <div><span className="intelligence-eyebrow">HAZARD OVERLAYS</span><h2>Apply risk zone overlays</h2></div>
          <Layers size={18} aria-hidden="true" />
        </div>
        <div className="rw-toggle-grid">
          {['high', 'medium', 'low'].map((lvl) => {
            const on = Boolean(state.riskZoneOverlays[lvl]);
            return (
              <button key={lvl} type="button" className={`rw-toggle-tile${on ? ' is-active' : ''}`} onClick={() => toggleZone(lvl)}>
                <span><strong>{lvl.toUpperCase()} risk zone</strong><small>{on ? 'Displayed on pit map' : 'Hidden'}</small></span>
                <em className={`rw-badge rw-badge--${lvl === 'high' ? 'danger' : lvl === 'medium' ? 'warn' : 'ok'}`}>{on ? 'ON' : 'OFF'}</em>
              </button>
            );
          })}
        </div>
      </section>

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">GROUND STABILITY</span><h2>Slope stability simulator</h2></div>
            <Activity size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={runStability}>
            <div className="rw-form-row--3 rw-form-row">
              <label>Cohesion (kPa)<input type="number" step="0.5" value={inputs.cohesion} onChange={(e) => setInputs((s) => ({ ...s, cohesion: e.target.value }))} /></label>
              <label>Slope angle (°)<input type="number" step="1" value={inputs.slopeAngle} onChange={(e) => setInputs((s) => ({ ...s, slopeAngle: e.target.value }))} /></label>
              <label>Pore pressure<input type="number" step="0.05" min="0" max="1" value={inputs.porePressure} onChange={(e) => setInputs((s) => ({ ...s, porePressure: e.target.value }))} /></label>
            </div>
            <button type="submit" className="rw-btn rw-btn--primary">Simulate Factor of Safety</button>
          </form>
          {stability && (
            <div className="rw-result-box">
              <div className="rw-result-metrics">
                <div><small>Factor of Safety</small><strong>{stability.factorOfSafety}</strong></div>
                <div><small>Status</small><strong><em className={`rw-badge rw-badge--${stability.stabilityBand === 'stable' ? 'ok' : stability.stabilityBand === 'monitor' ? 'warn' : 'danger'}`}>{stability.stabilityBand}</em></strong></div>
              </div>
            </div>
          )}
          <form className="rw-form" onSubmit={uploadInspection}>
            <div className="rw-form-row">
              <label>Pit sector<input value={sector} onChange={(e) => setSector(e.target.value)} /></label>
              <label>Inspection report<input type="file" accept=".pdf,.csv,.jpg,.png" onChange={(e) => setInspectionFile(e.target.files?.[0] || null)} /></label>
            </div>
            <button type="submit" className="rw-btn" disabled={!inspectionFile}>Upload inspection</button>
          </form>
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">RADAR / PRISM ALERTS</span><h2>Acknowledge slope alerts</h2></div>
            <ShieldAlert size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={acknowledgeAlert}>
            <label>Alert ID<input value={alertId} onChange={(e) => setAlertId(e.target.value)} required /></label>
            <label>Engineer assessment note<textarea value={alertNote} onChange={(e) => setAlertNote(e.target.value)} placeholder="Mitigation steps, exclusion status, re-scan interval…" /></label>
            <button type="submit" className="rw-btn rw-btn--warn">Acknowledge alert</button>
          </form>
          <EditableRecordList
            collectionKey="acknowledgedSlopeAlerts"
            items={state.acknowledgedSlopeAlerts}
            actorRoleId="geotechnical_engineer"
            emptyMessage="No slope alerts acknowledged yet."
            fields={[
              { key: 'alertId', label: 'Alert ID' },
              { key: 'note', label: 'Engineer assessment note', type: 'textarea' },
            ]}
            getTitle={(item) => item.alertId}
            getSubtitle={(item) => formatTimestamp(item.acknowledgedAt || item.createdAt)}
            getDetail={(item) => item.note || ''}
            getBadge={() => ({ label: 'acked', tone: 'ok' })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
        </section>
      </div>
    </div>
  );
}

export function MetallurgistWorkspace({ activeProject }) {
  const { state } = useRoleHubSnapshot();
  const [feedGrade, setFeedGrade] = useState(2.2);
  const [reagentRatio, setReagentRatio] = useState(1.0);
  const [recovery, setRecovery] = useState(null);
  const [range, setRange] = useState('24h');
  const [seriesData, setSeriesData] = useState(() => {
    const res = runRoleFunction('metallurgist', 'getPlantThroughputSeries', { range: '24h' });
    return res.ok ? res.data : null;
  });
  const [batchId, setBatchId] = useState('LAB-402');
  const [batchFiles, setBatchFiles] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [telemetry, setTelemetry] = useState({ assetId: 'CRUSHER-01', powerKw: 420, voltageV: 415, hydraulicBar: 185, bearingTempC: 68 });
  const [telemetryLogs, setTelemetryLogs] = useState([
    { id: 'tel-1', assetId: 'SAG-MILL-02', powerKw: 1850, voltageV: 6600, hydraulicBar: 140, bearingTempC: 62, status: 'Normal' },
  ]);

  const handleAddTelemetry = (e) => {
    e.preventDefault();
    const status = Number(telemetry.bearingTempC) <= 85 && Number(telemetry.hydraulicBar) <= 220 ? 'Normal' : 'Alert';
    setTelemetryLogs((prev) => [{ id: `tel-${Date.now()}`, ...telemetry, status }, ...prev]);
    setFeedback({ message: `Logged telemetry for ${telemetry.assetId}: ${telemetry.powerKw} kW, ${telemetry.bearingTempC} °C — ${status}.`, tone: status === 'Normal' ? 'ok' : 'error' });
  };

  const runRecovery = (e) => {
    e.preventDefault();
    const res = runRoleFunction('metallurgist', 'simulateRecoveryRate', { feedGrade, reagentRatio });
    if (res.ok) setRecovery(res.data);
  };

  const changeRange = (nextRange) => {
    setRange(nextRange);
    const res = runRoleFunction('metallurgist', 'getPlantThroughputSeries', { range: nextRange });
    if (res.ok) setSeriesData(res.data);
  };

  const uploadBatch = (e) => {
    e.preventDefault();
    if (!batchFiles.length) return;
    const res = runRoleFunction('metallurgist', 'uploadLabAssayBatch', { batchId, files: batchFiles });
    if (res.ok) {
      setBatchFiles([]);
      setFeedback({ message: `Queued lab batch ${res.data.batchId} (${res.data.fileCount} files).`, tone: 'ok' });
    }
  };

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Metallurgist / Mineral Processing" activeProject={activeProject} />

      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={Gauge} label="Recovery estimate" value={recovery ? `${recovery.recoveryPct}%` : '—'} detail={`Feed grade ${feedGrade}%`} />
        <RoleKpiCard icon={Activity} label="Peak throughput" value={`${Math.max(...(seriesData?.series || [{ tonnes: 0 }]).map((d) => d.tonnes))} tph`} detail={`Range: ${range}`} tone="indigo" />
        <RoleKpiCard icon={FileUp} label="Lab batches" value={state.labAssayBatches.length} detail="Queued locally" tone="slate" />
        <RoleKpiCard icon={Sparkles} label="Reagent ratio" value={`${reagentRatio} kg/t`} detail="Active simulation input" tone="amber" />
      </div>

      <RoleFeedback feedback={feedback} />

      <section className="role-dashboard-card rw-card">
        <div className="role-dashboard-card-heading">
          <div><span className="intelligence-eyebrow">ELECTRICAL &amp; MECHANICAL TELEMETRY</span><h2>Equipment health readings (kW / V / bar / °C)</h2></div>
          <Activity size={18} aria-hidden="true" />
        </div>
        <form className="rw-form" onSubmit={handleAddTelemetry}>
          <div className="rw-form-row">
            <label>Asset ID<input value={telemetry.assetId} onChange={(e) => setTelemetry((p) => ({ ...p, assetId: e.target.value }))} required /></label>
            <label>Power (kW)<input type="number" min="0" value={telemetry.powerKw} onChange={(e) => setTelemetry((p) => ({ ...p, powerKw: e.target.value }))} /></label>
            <label>Voltage (V)<input type="number" min="0" value={telemetry.voltageV} onChange={(e) => setTelemetry((p) => ({ ...p, voltageV: e.target.value }))} /></label>
            <label>Hydraulic (bar)<input type="number" min="0" value={telemetry.hydraulicBar} onChange={(e) => setTelemetry((p) => ({ ...p, hydraulicBar: e.target.value }))} /></label>
            <label>Bearing temp (°C)<input type="number" value={telemetry.bearingTempC} onChange={(e) => setTelemetry((p) => ({ ...p, bearingTempC: e.target.value }))} /></label>
          </div>
          <button type="submit" className="rw-btn rw-btn--primary">Log telemetry reading</button>
        </form>
        <ul className="rw-prompt-list">
          {telemetryLogs.map((t) => (
            <li key={t.id}><strong>{t.assetId}</strong>: {t.powerKw} kW · {t.voltageV} V · {t.hydraulicBar} bar · {t.bearingTempC} °C — <strong>{t.status}</strong></li>
          ))}
        </ul>
      </section>

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">PLANT PERFORMANCE</span><h2>Throughput series</h2></div>
            <select aria-label="Throughput range" value={range} onChange={(e) => changeRange(e.target.value)} style={{ maxWidth: 110 }}>
              <option value="12h">12h</option>
              <option value="24h">24h</option>
              <option value="7d">7d</option>
            </select>
          </div>
          <div className="rw-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={seriesData?.series || []}>
                <CartesianGrid stroke="#e5eeec" strokeDasharray="3 3" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="tonnes" stroke="#146c6c" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">RECOVERY OPTIMIZATION</span><h2>Recovery simulator &amp; lab batches</h2></div>
            <Gauge size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={runRecovery}>
            <div className="rw-form-row">
              <label>Feed grade (%)<input type="number" step="0.1" value={feedGrade} onChange={(e) => setFeedGrade(e.target.value)} /></label>
              <label>Reagent ratio (kg/t)<input type="number" step="0.1" value={reagentRatio} onChange={(e) => setReagentRatio(e.target.value)} /></label>
            </div>
            <button type="submit" className="rw-btn rw-btn--primary">Simulate recovery rate</button>
          </form>
          {recovery && (
            <div className="rw-result-box">
              <div className="rw-result-metrics">
                <div><small>Predicted recovery</small><strong>{recovery.recoveryPct}%</strong></div>
                <div><small>Feed grade</small><strong>{recovery.feedGrade}%</strong></div>
              </div>
            </div>
          )}
          <form className="rw-form" onSubmit={uploadBatch}>
            <div className="rw-form-row">
              <label>Batch ID<input value={batchId} onChange={(e) => setBatchId(e.target.value)} /></label>
              <label>Lab assay files<input type="file" multiple accept=".csv,.xlsx,.pdf" onChange={(e) => setBatchFiles(Array.from(e.target.files || []))} /></label>
            </div>
            <button type="submit" className="rw-btn" disabled={!batchFiles.length}>Upload lab assay batch ({batchFiles.length})</button>
          </form>
          <EditableRecordList
            collectionKey="labAssayBatches"
            items={state.labAssayBatches}
            actorRoleId="metallurgist"
            emptyMessage="No lab assay batches queued yet."
            fields={[
              { key: 'batchId', label: 'Batch ID' },
              { key: 'notes', label: 'Notes', type: 'textarea' },
            ]}
            getTitle={(item) => `Batch ${item.batchId}`}
            getSubtitle={(item) => `${item.fileCount || 0} file(s) · ${formatTimestamp(item.createdAt)}`}
            getDetail={(item) => item.notes || ''}
            getBadge={() => ({ label: 'queued', tone: 'neutral' })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
        </section>
      </div>
    </div>
  );
}

export function MechanicalElectricalWorkspace({ activeProject }) {
  const { state } = useRoleHubSnapshot();
  const [assetId, setAssetId] = useState('CRUSHER-01');
  const [reason, setReason] = useState('Bearing vibration spike');
  const [minutes, setMinutes] = useState(45);
  const [manualFile, setManualFile] = useState(null);
  const [question, setQuestion] = useState('High bearing temperature alarm');
  const [ragAnswer, setRagAnswer] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [telemetry, setTelemetry] = useState({ assetId: 'CRUSHER-01', powerKw: 420, voltageV: 415, hydraulicBar: 185, bearingTempC: 68 });
  const [telemetryLogs, setTelemetryLogs] = useState([
    { id: 'tel-1', assetId: 'SAG-MILL-02', powerKw: 1850, voltageV: 6600, hydraulicBar: 140, bearingTempC: 62, status: 'Normal' },
  ]);

  const handleAddTelemetry = (e) => {
    e.preventDefault();
    const status = Number(telemetry.bearingTempC) <= 85 && Number(telemetry.hydraulicBar) <= 220 ? 'Normal' : 'Alert';
    setTelemetryLogs((prev) => [{ id: `tel-${Date.now()}`, ...telemetry, status }, ...prev]);
    setFeedback({ message: `Logged telemetry for ${telemetry.assetId}: ${telemetry.powerKw} kW, ${telemetry.bearingTempC} °C — ${status}.`, tone: status === 'Normal' ? 'ok' : 'error' });
  };

  const totalMinutes = state.equipmentDowntime.reduce((sum, item) => sum + (Number(item.minutes) || 0), 0);

  const logDowntime = (e) => {
    e.preventDefault();
    const res = runRoleFunction('mechanical_electrical_engineer', 'logEquipmentDowntime', { assetId, reason, minutes });
    if (res.ok) {
      setFeedback({ message: `Logged ${res.data.minutes} min downtime on ${res.data.assetId} (visible to Project Manager).`, tone: 'ok' });
    }
  };

  const uploadManual = (e) => {
    e.preventDefault();
    if (!manualFile) return;
    const res = runRoleFunction('mechanical_electrical_engineer', 'uploadMaintenanceManual', { assetId, file: manualFile });
    if (res.ok) {
      setManualFile(null);
      setFeedback({ message: `Indexed maintenance manual "${res.data.file.name}" for ${res.data.assetId}.`, tone: 'ok' });
    }
  };

  const queryRag = (e) => {
    e.preventDefault();
    const res = runRoleFunction('mechanical_electrical_engineer', 'queryTroubleshootingRag', { assetId, question });
    if (res.ok) setRagAnswer(res.data);
  };

  const chartData = state.equipmentDowntime.slice(0, 6).map((item) => ({
    asset: item.assetId,
    minutes: Number(item.minutes) || 0,
  }));

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Mechanical & Electrical Engineer" activeProject={activeProject} />

      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={Wrench} label="Downtime events" value={state.equipmentDowntime.length} detail="Escalated to PM hub" tone={state.equipmentDowntime.length ? 'amber' : 'teal'} />
        <RoleKpiCard icon={Activity} label="Total downtime" value={`${totalMinutes} min`} detail="Cumulative session" tone="rose" />
        <RoleKpiCard icon={FileUp} label="Manuals indexed" value={state.maintenanceManuals.length} detail="Asset documentation" tone="indigo" />
        <RoleKpiCard icon={Sparkles} label="Focused asset" value={assetId} detail="Active maintenance target" tone="slate" />
      </div>

      <RoleFeedback feedback={feedback} />

      <section className="role-dashboard-card rw-card">
        <div className="role-dashboard-card-heading">
          <div><span className="intelligence-eyebrow">ELECTRICAL &amp; MECHANICAL TELEMETRY</span><h2>Equipment health readings (kW / V / bar / °C)</h2></div>
          <Activity size={18} aria-hidden="true" />
        </div>
        <form className="rw-form" onSubmit={handleAddTelemetry}>
          <div className="rw-form-row">
            <label>Asset ID<input value={telemetry.assetId} onChange={(e) => setTelemetry((p) => ({ ...p, assetId: e.target.value }))} required /></label>
            <label>Power (kW)<input type="number" min="0" value={telemetry.powerKw} onChange={(e) => setTelemetry((p) => ({ ...p, powerKw: e.target.value }))} /></label>
            <label>Voltage (V)<input type="number" min="0" value={telemetry.voltageV} onChange={(e) => setTelemetry((p) => ({ ...p, voltageV: e.target.value }))} /></label>
            <label>Hydraulic (bar)<input type="number" min="0" value={telemetry.hydraulicBar} onChange={(e) => setTelemetry((p) => ({ ...p, hydraulicBar: e.target.value }))} /></label>
            <label>Bearing temp (°C)<input type="number" value={telemetry.bearingTempC} onChange={(e) => setTelemetry((p) => ({ ...p, bearingTempC: e.target.value }))} /></label>
          </div>
          <button type="submit" className="rw-btn rw-btn--primary">Log telemetry reading</button>
        </form>
        <ul className="rw-prompt-list">
          {telemetryLogs.map((t) => (
            <li key={t.id}><strong>{t.assetId}</strong>: {t.powerKw} kW · {t.voltageV} V · {t.hydraulicBar} bar · {t.bearingTempC} °C — <strong>{t.status}</strong></li>
          ))}
        </ul>
      </section>

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">RELIABILITY &amp; DOWNTIME</span><h2>Log equipment downtime</h2></div>
            <Wrench size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={logDowntime}>
            <div className="rw-form-row">
              <label>Asset ID<input value={assetId} onChange={(e) => setAssetId(e.target.value)} required /></label>
              <label>Minutes down<input type="number" min="1" value={minutes} onChange={(e) => setMinutes(e.target.value)} required /></label>
            </div>
            <label>Failure / inspection reason<input value={reason} onChange={(e) => setReason(e.target.value)} required /></label>
            <button type="submit" className="rw-btn rw-btn--primary">Log downtime event</button>
          </form>
          {chartData.length > 0 && (
            <div className="rw-chart-wrap" style={{ height: 150 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid stroke="#e5eeec" strokeDasharray="3 3" />
                  <XAxis dataKey="asset" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="minutes" fill="#bd7830" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <EditableRecordList
            collectionKey="equipmentDowntime"
            items={state.equipmentDowntime}
            actorRoleId="mechanical_electrical_engineer"
            emptyMessage="No downtime logged yet."
            fields={[
              { key: 'assetId', label: 'Asset ID' },
              { key: 'minutes', label: 'Minutes down', type: 'number', min: 1 },
              { key: 'reason', label: 'Reason' },
            ]}
            getTitle={(item) => `${item.assetId} · ${item.minutes} min`}
            getSubtitle={(item) => item.reason}
            getBadge={() => ({ label: 'logged', tone: 'warn' })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">DIAGNOSTICS &amp; MANUALS</span><h2>Manuals &amp; troubleshooting RAG</h2></div>
            <Sparkles size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={uploadManual}>
            <label>Maintenance manual (PDF/DOCX)<input type="file" accept=".pdf,.doc,.docx" onChange={(e) => setManualFile(e.target.files?.[0] || null)} /></label>
            <button type="submit" className="rw-btn" disabled={!manualFile}><FileUp size={14} aria-hidden="true" /> Index manual for {assetId}</button>
          </form>
          <form className="rw-form" onSubmit={queryRag}>
            <label>Troubleshooting question<input value={question} onChange={(e) => setQuestion(e.target.value)} /></label>
            <button type="submit" className="rw-btn rw-btn--primary">Query troubleshooting guidance</button>
          </form>
          {ragAnswer && (
            <ul className="rw-prompt-list">{ragAnswer.suggestions.map((line) => <li key={line}>{line}</li>)}</ul>
          )}
        </section>
      </div>
    </div>
  );
}
