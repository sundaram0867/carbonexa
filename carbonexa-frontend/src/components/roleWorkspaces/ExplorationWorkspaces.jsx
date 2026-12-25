import { useState } from 'react';
import { Compass, FileUp, Layers, MapPin, Mountain, Ruler, Sparkles } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { runRoleFunction } from '../../services/roleFunctionRegistry';
import {
  CentralHubBanner,
  EditableRecordList,
  RoleFeedback,
  RoleKpiCard,
} from './roleWorkspaceShared';
import { formatTimestamp, usePersistedState, useRoleHubSnapshot } from './roleWorkspaceUtils';

export function GeologistToolsPanel({ activeProject }) {
  const { state } = useRoleHubSnapshot();
  const [layerName, setLayerName] = useState('');
  const [layerNote, setLayerNote] = useState('');
  const [drillholeId, setDrillholeId] = useState('DH-104');
  const [assayFile, setAssayFile] = useState(null);
  const [reserveParams, setReserveParams] = useState({ areaHa: 12, thicknessM: 8.5, density: 2.7, gradePct: 1.4 });
  const [reserveResult, setReserveResult] = useState(null);
  const [benchName, setBenchName] = useState('Bench B-120');
  const [prompts, setPrompts] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [coreLogForm, setCoreLogForm] = useState({ drillholeId: 'DH-104', fromM: 120, toM: 126, lithology: 'Sandstone / Siltstone', alteration: 'Silica-Sericite', rqdPct: 82 });
  const [coreLogs, setCoreLogs] = usePersistedState('carbonexa_geo_core_logs', [
    { id: 'cl-1', drillholeId: 'DH-104', fromM: 112, toM: 120, lithology: 'Massive Sulfide Lens', alteration: 'Chlorite-Silica', rqdPct: 91 },
  ]);
  const [qaQcForm, setQaQcForm] = useState({ batchId: 'BATCH-2026-09', sampleType: 'CRM', expectedGrade: 1.52, returnedGrade: 1.49 });
  const [qaQcSamples, setQaQcSamples] = usePersistedState('carbonexa_geo_qaqc_samples', [
    { id: 'qa-1', batchId: 'BATCH-2026-08', sampleType: 'Blank', expectedGrade: 0.0, returnedGrade: 0.01, status: 'Pass' },
    { id: 'qa-2', batchId: 'BATCH-2026-08', sampleType: 'Duplicate', expectedGrade: 1.40, returnedGrade: 1.38, status: 'Pass' },
  ]);
  const [jorcChecks, setJorcChecks] = usePersistedState('carbonexa_geo_jorc_checks', {
    samplingTechniques: true,
    drillingMethods: true,
    loggingQuality: true,
    assayQaQc: false,
    estimationMethodology: false,
  });

  const handleAddCoreLog = (e) => {
    e.preventDefault();
    setCoreLogs((prev) => [{ id: `cl-${Date.now()}`, ...coreLogForm }, ...prev]);
    setFeedback({ message: `Logged core interval ${coreLogForm.fromM}–${coreLogForm.toM}m for ${coreLogForm.drillholeId}.`, tone: 'ok' });
  };

  const handleAddQaQc = (e) => {
    e.preventDefault();
    const exp = Number(qaQcForm.expectedGrade);
    const ret = Number(qaQcForm.returnedGrade);
    const diff = exp === 0 ? ret : Math.abs(ret - exp) / exp;
    const status = (qaQcForm.sampleType === 'Blank' ? ret <= 0.05 : diff <= 0.1) ? 'Pass' : 'Flag';
    setQaQcSamples((prev) => [{ id: `qa-${Date.now()}`, ...qaQcForm, status }, ...prev]);
    setFeedback({ message: `QA/QC ${qaQcForm.sampleType} recorded for ${qaQcForm.batchId}: ${status}.`, tone: status === 'Pass' ? 'ok' : 'error' });
  };

  const jorcItems = [
    { key: 'samplingTechniques', label: 'Sampling techniques & chain-of-custody verified' },
    { key: 'drillingMethods', label: 'Drilling methods & downhole surveys validated' },
    { key: 'loggingQuality', label: 'Core/chip logging codes & RQD complete' },
    { key: 'assayQaQc', label: 'Assay lab QA/QC (blanks, duplicates, CRMs) signed off' },
    { key: 'estimationMethodology', label: 'Domain wireframes & block model validated' },
  ];
  const jorcComplete = jorcItems.filter((item) => jorcChecks[item.key]).length;
  const jorcPct = Math.round((jorcComplete / jorcItems.length) * 100);

  const handleSaveLayer = (e) => {
    e.preventDefault();
    if (!layerName.trim()) return;
    const res = runRoleFunction('geologist', 'saveOreBodyLayer', {
      name: layerName.trim(),
      geoJsonFeature: {
        type: 'Feature',
        properties: { name: layerName.trim(), note: layerNote.trim(), projectId: activeProject?.id || '' },
        geometry: null,
      },
    });
    if (res.ok) {
      setLayerName('');
      setLayerNote('');
      setFeedback({ message: `Saved ore-body layer "${res.data.name}" and synced to Project Manager hub.`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handleAssayUpload = (e) => {
    e.preventDefault();
    if (!assayFile) return;
    const res = runRoleFunction('geologist', 'uploadAssayOrCorePdf', {
      drillholeId: drillholeId.trim() || 'DH-UNKNOWN',
      file: assayFile,
    });
    if (res.ok) {
      setAssayFile(null);
      setFeedback({ message: `Queued core/assay PDF "${res.data.file.name}" for ${res.data.drillholeId}.`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handleReservePreview = (e) => {
    e.preventDefault();
    const res = runRoleFunction('geologist', 'calculateReservePreview', { params: reserveParams });
    if (res.ok) {
      setReserveResult(res.data);
      setFeedback({ message: `Estimated reserve: ${res.data.estimatedReserveMt} Mt (${res.data.containedMetalTonnes.toLocaleString()} t metal).`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handlePrompts = () => {
    const res = runRoleFunction('geologist', 'getGradeControlPrompts', { bench: benchName.trim() || 'current bench' });
    if (res.ok) {
      setPrompts(res.data);
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Geologist" activeProject={activeProject} />
      <RoleFeedback feedback={feedback} />

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">ORE-BODY MODELING</span><h2>Save ore-body layer &amp; assay PDFs</h2></div>
            <Mountain size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleSaveLayer}>
            <div className="rw-form-row">
              <label>Layer name<input value={layerName} onChange={(e) => setLayerName(e.target.value)} placeholder="e.g. Seam IV North Lens" required /></label>
              <label>Boundary note<input value={layerNote} onChange={(e) => setLayerNote(e.target.value)} placeholder="Fault offset, contact dip…" /></label>
            </div>
            <button type="submit" className="rw-btn rw-btn--primary"><Layers size={14} aria-hidden="true" /> Save ore-body layer</button>
          </form>

          <form className="rw-form" onSubmit={handleAssayUpload}>
            <div className="rw-form-row">
              <label>Drillhole ID<input value={drillholeId} onChange={(e) => setDrillholeId(e.target.value)} required /></label>
              <label>Assay / core PDF<input type="file" accept=".pdf,.csv,.txt,.xlsx" onChange={(e) => setAssayFile(e.target.files?.[0] || null)} /></label>
            </div>
            <button type="submit" className="rw-btn" disabled={!assayFile}><FileUp size={14} aria-hidden="true" /> Queue assay/core PDF</button>
          </form>

          <EditableRecordList
            collectionKey="oreBodyLayers"
            items={state.oreBodyLayers}
            actorRoleId="geologist"
            emptyMessage="No ore-body layers added yet."
            fields={[
              { key: 'name', label: 'Layer name' },
              { key: 'status', label: 'Status', type: 'select', options: [
                { value: 'saved_locally', label: 'Draft' },
                { value: 'ready_for_review', label: 'Ready for review' },
                { value: 'verified', label: 'Verified' },
              ] },
            ]}
            getTitle={(item) => item.name || 'Ore-body layer'}
            getDetail={(item) => item.feature?.properties?.note || ''}
            getBadge={(item) => ({ label: item.status === 'verified' ? 'Verified' : 'Layer', tone: 'ok' })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
          <EditableRecordList
            collectionKey="assayCoreUploads"
            items={state.assayCoreUploads}
            actorRoleId="geologist"
            emptyMessage="No assay/core PDFs logged yet."
            fields={[
              { key: 'drillholeId', label: 'Drillhole ID' },
              { key: 'notes', label: 'Assay / core notes', type: 'textarea' },
            ]}
            getTitle={(item) => `${item.drillholeId} · ${item.file?.name || 'Core PDF'}`}
            getDetail={(item) => item.notes || ''}
            getBadge={() => ({ label: 'PDF', tone: 'neutral' })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">ESTIMATION &amp; GRADE CONTROL</span><h2>Reserve preview calculator</h2></div>
            <Sparkles size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleReservePreview}>
            <div className="rw-form-row">
              <label>Area (ha)<input type="number" step="any" min="0" value={reserveParams.areaHa} onChange={(e) => setReserveParams((p) => ({ ...p, areaHa: e.target.value }))} /></label>
              <label>Thickness (m)<input type="number" step="any" min="0" value={reserveParams.thicknessM} onChange={(e) => setReserveParams((p) => ({ ...p, thicknessM: e.target.value }))} /></label>
              <label>Density (t/m³)<input type="number" step="any" min="0" value={reserveParams.density} onChange={(e) => setReserveParams((p) => ({ ...p, density: e.target.value }))} /></label>
              <label>Grade (%)<input type="number" step="any" min="0" value={reserveParams.gradePct} onChange={(e) => setReserveParams((p) => ({ ...p, gradePct: e.target.value }))} /></label>
            </div>
            <button type="submit" className="rw-btn rw-btn--primary">Calculate reserve preview</button>
          </form>

          {reserveResult && (
            <div className="rw-result-box">
              <div className="rw-result-metrics">
                <div><small>Volume</small><strong>{reserveResult.volumeM3.toLocaleString()} m³</strong></div>
                <div><small>Est. reserve</small><strong>{reserveResult.estimatedReserveMt} Mt</strong></div>
                <div><small>Contained metal</small><strong>{reserveResult.containedMetalTonnes.toLocaleString()} t</strong></div>
              </div>
            </div>
          )}

          <div className="rw-form-row">
            <input aria-label="Bench for grade control" value={benchName} onChange={(e) => setBenchName(e.target.value)} placeholder="Bench name" />
            <button type="button" className="rw-btn" onClick={handlePrompts}><Sparkles size={14} aria-hidden="true" /> Grade control prompts</button>
          </div>
          {prompts.length > 0 && (
            <ul className="rw-prompt-list">{prompts.map((text) => <li key={text}>{text}</li>)}</ul>
          )}
        </section>
      </div>

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">CORE &amp; CHIP LOGGING</span><h2>Digital drill core log</h2></div>
            <Mountain size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleAddCoreLog}>
            <div className="rw-form-row">
              <label>Drillhole ID<input value={coreLogForm.drillholeId} onChange={(e) => setCoreLogForm((p) => ({ ...p, drillholeId: e.target.value }))} required /></label>
              <label>From (m)<input type="number" step="0.1" value={coreLogForm.fromM} onChange={(e) => setCoreLogForm((p) => ({ ...p, fromM: Number(e.target.value) }))} /></label>
              <label>To (m)<input type="number" step="0.1" value={coreLogForm.toM} onChange={(e) => setCoreLogForm((p) => ({ ...p, toM: Number(e.target.value) }))} /></label>
              <label>RQD (%)<input type="number" min="0" max="100" value={coreLogForm.rqdPct} onChange={(e) => setCoreLogForm((p) => ({ ...p, rqdPct: Number(e.target.value) }))} /></label>
            </div>
            <div className="rw-form-row">
              <label>Lithology<input value={coreLogForm.lithology} onChange={(e) => setCoreLogForm((p) => ({ ...p, lithology: e.target.value }))} required /></label>
              <label>Alteration<input value={coreLogForm.alteration} onChange={(e) => setCoreLogForm((p) => ({ ...p, alteration: e.target.value }))} /></label>
            </div>
            <button type="submit" className="rw-btn rw-btn--primary">Log core interval</button>
          </form>
          <ul className="rw-prompt-list">
            {coreLogs.map((log) => (
              <li key={log.id}><strong>{log.drillholeId}</strong> ({log.fromM}–{log.toM}m): {log.lithology} · {log.alteration} · RQD {log.rqdPct}%</li>
            ))}
          </ul>
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">QA/QC &amp; JORC TABLE 1</span><h2>Assay QA/QC &amp; reporting readiness ({jorcPct}%)</h2></div>
            <Sparkles size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleAddQaQc}>
            <div className="rw-form-row">
              <label>Batch ID<input value={qaQcForm.batchId} onChange={(e) => setQaQcForm((p) => ({ ...p, batchId: e.target.value }))} required /></label>
              <label>Type
                <select value={qaQcForm.sampleType} onChange={(e) => setQaQcForm((p) => ({ ...p, sampleType: e.target.value }))}>
                  <option value="CRM">CRM</option>
                  <option value="Blank">Blank</option>
                  <option value="Duplicate">Duplicate</option>
                </select>
              </label>
              <label>Expected (%)<input type="number" step="0.01" value={qaQcForm.expectedGrade} onChange={(e) => setQaQcForm((p) => ({ ...p, expectedGrade: e.target.value }))} /></label>
              <label>Returned (%)<input type="number" step="0.01" value={qaQcForm.returnedGrade} onChange={(e) => setQaQcForm((p) => ({ ...p, returnedGrade: e.target.value }))} /></label>
            </div>
            <button type="submit" className="rw-btn">Record QA/QC check</button>
          </form>
          <ul className="rw-prompt-list">
            {qaQcSamples.slice(0, 4).map((sample) => (
              <li key={sample.id}><strong>{sample.batchId}</strong> · {sample.sampleType}: {sample.returnedGrade}% vs {sample.expectedGrade}% — <strong>{sample.status}</strong></li>
            ))}
          </ul>
          <div className="rw-form" style={{ marginTop: 12 }}>
            {jorcItems.map((item) => (
              <label key={item.key} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                <input
                  type="checkbox"
                  checked={Boolean(jorcChecks[item.key])}
                  onChange={(e) => setJorcChecks((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                />
                {item.label}
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function SurveyorWorkspace({ activeProject }) {
  const { state } = useRoleHubSnapshot();
  const [boundaryFile, setBoundaryFile] = useState(null);
  const [boundaryFormat, setBoundaryFormat] = useState('geojson');
  const [flight, setFlight] = useState({ flightCode: 'FLT-204', pilot: '', altitudeM: 120, gsdCm: 2.5, areaSqKm: 1.8 });
  const [baselineId, setBaselineId] = useState('survey-2026-q3');
  const [currentId, setCurrentId] = useState('survey-2026-q4');
  const [progression, setProgression] = useState(null);
  const [pointA, setPointA] = useState({ x: 100, y: 200, z: 240 });
  const [pointB, setPointB] = useState({ x: 260, y: 315, z: 228 });
  const [measurement, setMeasurement] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [stockpileForm, setStockpileForm] = useState({ name: 'ROM Pad 2', category: 'ROM', volumeM3: 18500, bulkDensityTM3: 1.85 });
  const [stockpiles, setStockpiles] = usePersistedState('carbonexa_survey_stockpiles', [
    { id: 'sp-1', name: 'ROM Pad 1', category: 'ROM', volumeM3: 24200, bulkDensityTM3: 1.85, tonnageT: 44770 },
  ]);
  const [gcpForm, setGcpForm] = useState({ pointId: 'GCP-04', eastingM: 412510.4, northingM: 2514880.2, rlM: 238.4, rmseCm: 1.8, method: 'RTK' });
  const [gcps, setGcps] = usePersistedState('carbonexa_survey_gcps', [
    { id: 'gcp-1', pointId: 'GCP-01', eastingM: 412400.1, northingM: 2514720.5, rlM: 241.2, rmseCm: 1.4, method: 'RTK', status: 'Pass' },
    { id: 'gcp-2', pointId: 'GCP-02', eastingM: 412615.8, northingM: 2514910.0, rlM: 236.8, rmseCm: 2.1, method: 'PPK', status: 'Pass' },
  ]);

  const handleAddStockpile = (e) => {
    e.preventDefault();
    const vol = Number(stockpileForm.volumeM3) || 0;
    const dens = Number(stockpileForm.bulkDensityTM3) || 0;
    const tonnageT = Math.round(vol * dens);
    setStockpiles((prev) => [{ id: `sp-${Date.now()}`, ...stockpileForm, volumeM3: vol, bulkDensityTM3: dens, tonnageT }, ...prev]);
    setFeedback({ message: `Recorded stockpile "${stockpileForm.name}": ${vol.toLocaleString()} m³ (${tonnageT.toLocaleString()} t).`, tone: 'ok' });
  };

  const handleAddGcp = (e) => {
    e.preventDefault();
    const rmse = Number(gcpForm.rmseCm) || 0;
    const status = rmse <= 3.0 ? 'Pass' : 'Review';
    setGcps((prev) => [{ id: `gcp-${Date.now()}`, ...gcpForm, rmseCm: rmse, status }, ...prev]);
    setFeedback({ message: `Logged ${gcpForm.pointId} (${gcpForm.method}) RMSE ${rmse} cm — ${status}.`, tone: status === 'Pass' ? 'ok' : 'error' });
  };

  const handleBoundary = (e) => {
    e.preventDefault();
    if (!boundaryFile) return;
    const res = runRoleFunction('mine_surveyor_drone_operator', 'uploadSurveyBoundary', { file: boundaryFile, format: boundaryFormat });
    if (res.ok) {
      setBoundaryFile(null);
      setFeedback({ message: `Survey boundary "${res.data.file.name}" (${res.data.format.toUpperCase()}) — ${res.data.status}.`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handleFlight = (e) => {
    e.preventDefault();
    const res = runRoleFunction('mine_surveyor_drone_operator', 'saveDroneFlightMetadata', { meta: flight });
    if (res.ok) {
      setFeedback({ message: `Saved drone flight "${res.data.flightCode}" (${res.data.areaSqKm} km²).`, tone: 'ok' });
    } else {
      setFeedback({ message: res.error, tone: 'error' });
    }
  };

  const handleCompare = () => {
    const res = runRoleFunction('mine_surveyor_drone_operator', 'comparePitProgression', { baselineId, currentId });
    if (res.ok) setProgression(res.data);
  };

  const handleMeasure = (e) => {
    e.preventDefault();
    const res = runRoleFunction('mine_surveyor_drone_operator', 'measureCoordinates', { pointA, pointB });
    if (res.ok) setMeasurement(res.data);
  };

  const progressionChart = progression ? [
    { metric: 'Area Δ (m²)', value: progression.areaChangeM2 },
    { metric: 'Volume Δ (m³)', value: progression.volumeChangeM3 },
  ] : [];

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Mine Surveyor / Drone Operator" activeProject={activeProject} />

      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={Layers} label="Boundaries uploaded" value={state.surveyBoundaries.length} detail="GeoJSON / KML / DXF" />
        <RoleKpiCard icon={Compass} label="Drone flights" value={state.droneFlightMetadata.length} detail="Photogrammetry logs" tone="indigo" />
        <RoleKpiCard icon={MapPin} label="Volume delta" value={progression ? `${progression.volumeChangeM3.toLocaleString()} m³` : 'Run compare'} detail="Pit progression check" tone="slate" />
        <RoleKpiCard icon={Ruler} label="Last 3D distance" value={measurement ? `${measurement.distance3dM} m` : '—'} detail={measurement ? `ΔZ ${measurement.elevationDeltaM} m` : 'Point A → B'} tone="amber" />
      </div>

      <RoleFeedback feedback={feedback} />

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">SPATIAL BOUNDARIES</span><h2>Upload &amp; validate survey boundary</h2></div>
            <FileUp size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleBoundary}>
            <div className="rw-form-row">
              <label>Format<select value={boundaryFormat} onChange={(e) => setBoundaryFormat(e.target.value)}><option value="geojson">GeoJSON</option><option value="kml">KML</option><option value="dxf">DXF</option><option value="csv">CSV</option><option value="shp">SHP</option></select></label>
              <label>Boundary file<input type="file" accept=".geojson,.json,.kml,.dxf,.csv,.shp" onChange={(e) => setBoundaryFile(e.target.files?.[0] || null)} /></label>
            </div>
            <button type="submit" className="rw-btn rw-btn--primary" disabled={!boundaryFile}>Validate &amp; upload boundary</button>
          </form>

          <form className="rw-form" onSubmit={handleFlight}>
            <div className="rw-form-row">
              <label>Flight code<input value={flight.flightCode} onChange={(e) => setFlight((f) => ({ ...f, flightCode: e.target.value }))} required /></label>
              <label>Pilot<input value={flight.pilot} onChange={(e) => setFlight((f) => ({ ...f, pilot: e.target.value }))} placeholder="Operator name" /></label>
              <label>Altitude (m)<input type="number" value={flight.altitudeM} onChange={(e) => setFlight((f) => ({ ...f, altitudeM: e.target.value }))} /></label>
              <label>GSD (cm/px)<input type="number" step="0.1" value={flight.gsdCm} onChange={(e) => setFlight((f) => ({ ...f, gsdCm: e.target.value }))} /></label>
            </div>
            <button type="submit" className="rw-btn">Save drone flight metadata</button>
          </form>
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">VOLUMETRICS &amp; QA</span><h2>Pit progression &amp; coordinates</h2></div>
            <Ruler size={18} aria-hidden="true" />
          </div>
          <div className="rw-form-row">
            <input aria-label="Baseline survey ID" value={baselineId} onChange={(e) => setBaselineId(e.target.value)} />
            <input aria-label="Current survey ID" value={currentId} onChange={(e) => setCurrentId(e.target.value)} />
          </div>
          <button type="button" className="rw-btn rw-btn--primary" onClick={handleCompare}>Compare pit progression</button>
          {progression && (
            <div className="rw-chart-wrap" style={{ height: 150 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={progressionChart}>
                  <CartesianGrid stroke="#e5eeec" strokeDasharray="3 3" />
                  <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#146c6c" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <form className="rw-form" onSubmit={handleMeasure}>
            <div className="rw-form-row--3 rw-form-row">
              <label>A Easting (x)<input type="number" step="any" value={pointA.x} onChange={(e) => setPointA((p) => ({ ...p, x: e.target.value }))} /></label>
              <label>A Northing (y)<input type="number" step="any" value={pointA.y} onChange={(e) => setPointA((p) => ({ ...p, y: e.target.value }))} /></label>
              <label>A RL (z)<input type="number" step="any" value={pointA.z} onChange={(e) => setPointA((p) => ({ ...p, z: e.target.value }))} /></label>
              <label>B Easting (x)<input type="number" step="any" value={pointB.x} onChange={(e) => setPointB((p) => ({ ...p, x: e.target.value }))} /></label>
              <label>B Northing (y)<input type="number" step="any" value={pointB.y} onChange={(e) => setPointB((p) => ({ ...p, y: e.target.value }))} /></label>
              <label>B RL (z)<input type="number" step="any" value={pointB.z} onChange={(e) => setPointB((p) => ({ ...p, z: e.target.value }))} /></label>
            </div>
            <button type="submit" className="rw-btn">Measure 2D / 3D distance</button>
          </form>
          {measurement && (
            <div className="rw-result-box">
              <div className="rw-result-metrics">
                <div><small>2D horizontal</small><strong>{measurement.distance2dM} m</strong></div>
                <div><small>3D slope</small><strong>{measurement.distance3dM} m</strong></div>
                <div><small>Elevation Δ</small><strong>{measurement.elevationDeltaM} m</strong></div>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">EOM STOCKPILE RECONCILIATION</span><h2>Stockpile volume calculator</h2></div>
            <Layers size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleAddStockpile}>
            <div className="rw-form-row">
              <label>Stockpile name<input value={stockpileForm.name} onChange={(e) => setStockpileForm((p) => ({ ...p, name: e.target.value }))} required /></label>
              <label>Category
                <select value={stockpileForm.category} onChange={(e) => setStockpileForm((p) => ({ ...p, category: e.target.value }))}>
                  <option value="ROM">ROM</option>
                  <option value="Product">Product</option>
                  <option value="Waste">Waste</option>
                </select>
              </label>
              <label>Volume (m³)<input type="number" min="0" value={stockpileForm.volumeM3} onChange={(e) => setStockpileForm((p) => ({ ...p, volumeM3: e.target.value }))} /></label>
              <label>Bulk density (t/m³)<input type="number" step="0.01" min="0" value={stockpileForm.bulkDensityTM3} onChange={(e) => setStockpileForm((p) => ({ ...p, bulkDensityTM3: e.target.value }))} /></label>
            </div>
            <button type="submit" className="rw-btn rw-btn--primary">Calculate &amp; log stockpile</button>
          </form>
          <ul className="rw-prompt-list">
            {stockpiles.map((sp) => (
              <li key={sp.id}><strong>{sp.name}</strong> ({sp.category}): {sp.volumeM3.toLocaleString()} m³ × {sp.bulkDensityTM3} t/m³ = <strong>{sp.tonnageT.toLocaleString()} t</strong></li>
            ))}
          </ul>
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">SURVEY-GRADE QA</span><h2>GCP accuracy log (RTK / PPK)</h2></div>
            <MapPin size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={handleAddGcp}>
            <div className="rw-form-row">
              <label>Point ID<input value={gcpForm.pointId} onChange={(e) => setGcpForm((p) => ({ ...p, pointId: e.target.value }))} required /></label>
              <label>Method
                <select value={gcpForm.method} onChange={(e) => setGcpForm((p) => ({ ...p, method: e.target.value }))}>
                  <option value="RTK">RTK</option>
                  <option value="PPK">PPK</option>
                </select>
              </label>
              <label>RMSE (cm)<input type="number" step="0.1" min="0" value={gcpForm.rmseCm} onChange={(e) => setGcpForm((p) => ({ ...p, rmseCm: e.target.value }))} /></label>
              <label>RL (m)<input type="number" step="0.1" value={gcpForm.rlM} onChange={(e) => setGcpForm((p) => ({ ...p, rlM: e.target.value }))} /></label>
            </div>
            <div className="rw-form-row">
              <label>Easting (m)<input type="number" step="0.1" value={gcpForm.eastingM} onChange={(e) => setGcpForm((p) => ({ ...p, eastingM: e.target.value }))} /></label>
              <label>Northing (m)<input type="number" step="0.1" value={gcpForm.northingM} onChange={(e) => setGcpForm((p) => ({ ...p, northingM: e.target.value }))} /></label>
            </div>
            <button type="submit" className="rw-btn">Log GCP accuracy</button>
          </form>
          <ul className="rw-prompt-list">
            {gcps.map((g) => (
              <li key={g.id}><strong>{g.pointId}</strong> ({g.method}) · E {g.eastingM} m / N {g.northingM} m / RL {g.rlM} m · RMSE {g.rmseCm} cm — <strong>{g.status}</strong></li>
            ))}
          </ul>
        </section>
      </div>

      <section className="role-dashboard-card rw-card">
        <div className="role-dashboard-card-heading">
          <div><span className="intelligence-eyebrow">SURVEY REGISTER (EDITABLE)</span><h2>Manage survey boundaries &amp; drone flights</h2></div>
        </div>
        <div className="rw-grid-2">
          <EditableRecordList
            collectionKey="surveyBoundaries"
            items={state.surveyBoundaries}
            actorRoleId="mine_surveyor_drone_operator"
            emptyMessage="No survey boundaries uploaded yet."
            fields={[
              { key: 'crs', label: 'CRS' },
              { key: 'notes', label: 'Survey notes', type: 'textarea' },
            ]}
            getTitle={(item) => `${item.file?.name || 'Boundary'} (${String(item.format || '').toUpperCase()})`}
            getSubtitle={(item) => `CRS: ${item.crs || 'WGS84'} · ${formatTimestamp(item.createdAt)}`}
            getDetail={(item) => item.notes || ''}
            getBadge={(item) => ({ label: item.valid ? 'Valid' : 'Review', tone: item.valid ? 'ok' : 'warn' })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
          <EditableRecordList
            collectionKey="droneFlightMetadata"
            items={state.droneFlightMetadata}
            actorRoleId="mine_surveyor_drone_operator"
            emptyMessage="No drone flights logged yet."
            fields={[
              { key: 'flightCode', label: 'Flight code' },
              { key: 'pilot', label: 'Pilot' },
              { key: 'altitudeM', label: 'Altitude (m)', type: 'number' },
              { key: 'gsdCm', label: 'GSD (cm/px)', type: 'number', step: '0.1' },
            ]}
            getTitle={(item) => `${item.flightCode} · ${item.pilot || 'Unassigned'}`}
            getSubtitle={(item) => `Alt ${item.altitudeM} m · GSD ${item.gsdCm} cm/px · ${formatTimestamp(item.createdAt)}`}
            getBadge={() => ({ label: 'Flight', tone: 'neutral' })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
        </div>
      </section>
    </div>
  );
}
