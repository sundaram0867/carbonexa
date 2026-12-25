import { useState } from 'react';
import { BookOpen, FileUp, Flame, Map, MapPin, ShieldAlert, Truck } from 'lucide-react';
import { runRoleFunction } from '../../services/roleFunctionRegistry';
import {
  CentralHubBanner,
  EditableRecordList,
  RoleFeedback,
  RoleKpiCard,
  RoleRecordList,
} from './roleWorkspaceShared';
import { formatTimestamp, useRoleHubSnapshot } from './roleWorkspaceUtils';

export function HeavyEquipmentOperatorWorkspace({ activeProject }) {
  const [operatorId, setOperatorId] = useState('OP-108');
  const [routes, setRoutes] = useState(() => {
    const res = runRoleFunction('heavy_equipment_operator', 'loadAssignedHaulRoutes', { operatorId: 'OP-108' });
    return res.ok ? res.data : [];
  });
  const [feedback, setFeedback] = useState(null);

  const loadRoutes = (e) => {
    e?.preventDefault?.();
    const res = runRoleFunction('heavy_equipment_operator', 'loadAssignedHaulRoutes', { operatorId });
    if (res.ok) {
      setRoutes(res.data);
      setFeedback({ message: `Loaded ${res.data.length} assigned haul route(s) for ${operatorId}.`, tone: 'ok' });
    }
  };

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Heavy Equipment Operator" activeProject={activeProject} />

      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={Truck} label="Assigned routes" value={routes.length} detail={`Operator ${operatorId}`} />
        <RoleKpiCard icon={MapPin} label="Total distance" value={`${routes.reduce((s, r) => s + r.distanceKm, 0).toFixed(1)} km`} detail="Loop summary" tone="indigo" />
        <RoleKpiCard icon={ShieldAlert} label="Access mode" value="Read-Only" detail="Field cab view" tone="slate" />
        <RoleKpiCard icon={Map} label="Safety status" value="Active" detail="Follow spotter radio" tone="teal" />
      </div>

      <RoleFeedback feedback={feedback} />

      <section className="role-dashboard-card rw-card">
        <div className="role-dashboard-card-heading">
          <div><span className="intelligence-eyebrow">FIELD DISPATCH</span><h2>Assigned haul routes</h2></div>
          <Truck size={18} aria-hidden="true" />
        </div>
        <form className="rw-form" onSubmit={loadRoutes}>
          <div className="rw-form-row">
            <label>Operator ID<input value={operatorId} onChange={(e) => setOperatorId(e.target.value)} /></label>
            <div style={{ display: 'flex', alignItems: 'end' }}>
              <button type="submit" className="rw-btn rw-btn--primary">Load assigned haul routes</button>
            </div>
          </div>
        </form>
        <RoleRecordList
          items={routes}
          emptyMessage="No haul routes assigned yet."
          renderItem={(route) => (
            <>
              <div>
                <strong>{route.name}</strong>
                <span>Route ID: {route.id} · Distance: {route.distanceKm} km</span>
              </div>
              <em className="rw-badge rw-badge--ok">Active</em>
            </>
          )}
        />
      </section>
    </div>
  );
}

export function BlasterDrillerWorkspace({ activeProject }) {
  const [planId, setPlanId] = useState('BP-CURRENT');
  const [shiftId, setShiftId] = useState('DAY-SHIFT-A');
  const [plan, setPlan] = useState(() => {
    const res = runRoleFunction('blaster_driller', 'getAssignedBlastPlan', { planId: 'BP-CURRENT' });
    return res.ok ? res.data : null;
  });
  const [zones, setZones] = useState(() => {
    const res = runRoleFunction('blaster_driller', 'loadExclusionZones', { shiftId: 'DAY-SHIFT-A' });
    return res.ok ? res.data : [];
  });
  const [feedback, setFeedback] = useState(null);

  const refreshPlan = (e) => {
    e?.preventDefault?.();
    const res = runRoleFunction('blaster_driller', 'getAssignedBlastPlan', { planId });
    if (res.ok) {
      setPlan(res.data);
      setFeedback({ message: `Loaded blast plan ${res.data.planId}.`, tone: 'ok' });
    }
  };

  const refreshZones = (e) => {
    e?.preventDefault?.();
    const res = runRoleFunction('blaster_driller', 'loadExclusionZones', { shiftId });
    if (res.ok) {
      setZones(res.data);
      setFeedback({ message: `Refreshed exclusion zones for ${shiftId}.`, tone: 'ok' });
    }
  };

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Blaster / Driller" activeProject={activeProject} />

      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={Flame} label="Blast plan" value={plan?.planId || '—'} detail={plan?.bench || 'Bench unassigned'} tone="amber" />
        <RoleKpiCard icon={ShieldAlert} label="Exclusion zones" value={zones.length} detail={`Shift ${shiftId}`} tone="rose" />
        <RoleKpiCard icon={MapPin} label="Firing window" value={plan?.scheduledWindow ? plan.scheduledWindow.split(' ')[0] : '—'} detail="Local site time" tone="indigo" />
        <RoleKpiCard icon={Map} label="Access mode" value="Read-Only" detail="Field execution view" tone="slate" />
      </div>

      <RoleFeedback feedback={feedback} />

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">ASSIGNED WORK</span><h2>Assigned blast plan</h2></div>
            <Flame size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={refreshPlan}>
            <div className="rw-form-row">
              <label>Plan ID<input value={planId} onChange={(e) => setPlanId(e.target.value)} /></label>
              <div style={{ display: 'flex', alignItems: 'end' }}>
                <button type="submit" className="rw-btn rw-btn--primary">Load plan</button>
              </div>
            </div>
          </form>
          {plan && (
            <div className="rw-result-box">
              <div className="rw-result-metrics">
                <div><small>Name</small><strong>{plan.name}</strong></div>
                <div><small>Bench</small><strong>{plan.bench}</strong></div>
                <div><small>Window</small><strong>{plan.scheduledWindow}</strong></div>
              </div>
            </div>
          )}
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">SAFETY PERIMETERS</span><h2>Exclusion zones</h2></div>
            <ShieldAlert size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={refreshZones}>
            <div className="rw-form-row">
              <label>Shift ID<input value={shiftId} onChange={(e) => setShiftId(e.target.value)} /></label>
              <div style={{ display: 'flex', alignItems: 'end' }}>
                <button type="submit" className="rw-btn rw-btn--warn">Load exclusion zones</button>
              </div>
            </div>
          </form>
          <RoleRecordList
            items={zones}
            emptyMessage="No exclusion zones loaded."
            renderItem={(z) => (
              <>
                <div><strong>{z.name}</strong><span>Perimeter radius: {z.radiusM} m</span></div>
                <em className="rw-badge rw-badge--danger">Keep clear</em>
              </>
            )}
          />
        </section>
      </div>
    </div>
  );
}

export function UndergroundSupervisorWorkspace({ activeProject }) {
  const { state } = useRoleHubSnapshot();
  const [levelCode, setLevelCode] = useState('L-240');
  const [levelMap, setLevelMap] = useState(() => {
    const res = runRoleFunction('underground_miner_supervisor', 'loadLevelMap', { levelCode: 'L-240' });
    return res.ok ? res.data : null;
  });
  const [shiftLogFile, setShiftLogFile] = useState(null);
  const [topic, setTopic] = useState('gas testing and ventilation');
  const [sopAnswer, setSopAnswer] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const loadLevel = (code) => {
    setLevelCode(code);
    const res = runRoleFunction('underground_miner_supervisor', 'loadLevelMap', { levelCode: code });
    if (res.ok) setLevelMap(res.data);
  };

  const uploadLog = (e) => {
    e.preventDefault();
    if (!shiftLogFile) return;
    const res = runRoleFunction('underground_miner_supervisor', 'uploadHandwrittenShiftLog', {
      levelCode,
      imageFile: shiftLogFile,
    });
    if (res.ok) {
      setShiftLogFile(null);
      setFeedback({ message: `Uploaded shift log "${res.data.file.name}" (${levelCode}) to Project Manager hub.`, tone: 'ok' });
    }
  };

  const lookupSop = (e) => {
    e.preventDefault();
    const res = runRoleFunction('underground_miner_supervisor', 'querySopRag', { topic });
    if (res.ok) setSopAnswer(res.data);
  };

  return (
    <div className="rw-stack">
      <CentralHubBanner activeRoleLabel="Underground Miner / Supervisor" activeProject={activeProject} />

      <div className="role-dashboard-kpis">
        <RoleKpiCard icon={Map} label="Active level" value={levelCode} detail={`${levelMap?.zones?.length || 0} active zones`} />
        <RoleKpiCard icon={FileUp} label="Shift logs uploaded" value={state.handwrittenShiftLogs.length} detail="OCR queued locally" tone="indigo" />
        <RoleKpiCard icon={BookOpen} label="SOP lookup" value="Ready" detail="Site reference pack" tone="slate" />
        <RoleKpiCard icon={ShieldAlert} label="Status" value="Monitored" detail="Synced to PM hub" tone="teal" />
      </div>

      <RoleFeedback feedback={feedback} />

      <div className="rw-grid-2">
        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">UNDERGROUND NAVIGATION</span><h2>Level map &amp; handwritten logs</h2></div>
            <Map size={18} aria-hidden="true" />
          </div>
          <div className="rw-actions">
            {['L-180', 'L-240', 'L-300'].map((code) => (
              <button key={code} type="button" className={`rw-btn${levelCode === code ? ' rw-btn--primary' : ''}`} onClick={() => loadLevel(code)}>
                {code}
              </button>
            ))}
          </div>
          {levelMap && (
            <div className="rw-result-box">
              <div className="rw-zone-chips">
                {levelMap.zones.map((z) => <span key={z} className="rw-zone-chip">{z}</span>)}
              </div>
            </div>
          )}
          <form className="rw-form" onSubmit={uploadLog}>
            <label>Handwritten shift log photo / PDF<input type="file" accept="image/*,.pdf" onChange={(e) => setShiftLogFile(e.target.files?.[0] || null)} /></label>
            <button type="submit" className="rw-btn rw-btn--primary" disabled={!shiftLogFile}><FileUp size={14} aria-hidden="true" /> Upload shift log for {levelCode}</button>
          </form>
          <EditableRecordList
            collectionKey="handwrittenShiftLogs"
            items={state.handwrittenShiftLogs}
            actorRoleId="underground_miner_supervisor"
            emptyMessage="No shift log photos uploaded yet."
            fields={[
              { key: 'levelCode', label: 'Level code', type: 'select', options: [
                { value: 'L-180', label: 'L-180' },
                { value: 'L-240', label: 'L-240' },
                { value: 'L-300', label: 'L-300' },
              ] },
              { key: 'notes', label: 'Shift log notes', type: 'textarea' },
            ]}
            getTitle={(item) => `${item.levelCode} · ${item.file?.name || 'Shift log'}`}
            getSubtitle={(item) => formatTimestamp(item.createdAt)}
            getDetail={(item) => item.notes || ''}
            getBadge={() => ({ label: 'queued', tone: 'ok' })}
            onMutated={(msg) => setFeedback({ message: msg, tone: 'ok' })}
          />
        </section>

        <section className="role-dashboard-card rw-card">
          <div className="role-dashboard-card-heading">
            <div><span className="intelligence-eyebrow">SAFETY PROCEDURES</span><h2>Underground SOP assistant</h2></div>
            <BookOpen size={18} aria-hidden="true" />
          </div>
          <form className="rw-form" onSubmit={lookupSop}>
            <label>SOP topic<input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. ground support inspection" /></label>
            <button type="submit" className="rw-btn rw-btn--primary">Query SOP guidance</button>
          </form>
          <div className="rw-actions">
            {['escape routes', 'roof bolting', 'gas testing'].map((preset) => (
              <button key={preset} type="button" className="rw-btn" onClick={() => {
                setTopic(preset);
                const res = runRoleFunction('underground_miner_supervisor', 'querySopRag', { topic: preset });
                if (res.ok) setSopAnswer(res.data);
              }}>
                {preset}
              </button>
            ))}
          </div>
          {sopAnswer && (
            <ul className="rw-prompt-list">{sopAnswer.guidance.map((line) => <li key={line}>{line}</li>)}</ul>
          )}
        </section>
      </div>
    </div>
  );
}
