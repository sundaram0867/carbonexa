import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDownToLine, Check, ClipboardCheck, Clock3, Factory, Plus, ShieldCheck, Truck } from 'lucide-react';
import { shiftHandoverService } from '../services/shiftHandoverService';
import useActiveRole from '../hooks/useActiveRole';
import { runRoleFunction } from '../services/roleFunctionRegistry';
import { serializeCsvRows } from '../utils/csvExport.js';
import './ShiftHandover.css';

const today = () => {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
};

const emptyDraft = () => ({
  shiftDate: today(),
  shift: 'Day',
  outgoingSupervisor: '',
  incomingSupervisor: '',
  producedTonnes: '',
  dispatchedTonnes: '',
  equipmentStatus: 'Operational',
  equipmentNotes: '',
  completedWork: '',
  pendingWork: '',
  safetyNotes: '',
});

const formatDate = (date) => {
  if (!date) return 'Date not recorded';
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(parsed);
};

function initialRecordState(project) {
  if (!project?.id) return { projectId: '', records: [], error: '' };
  try {
    return { projectId: project.id, records: shiftHandoverService.list(project.id), error: '' };
  } catch (error) {
    return { projectId: project.id, records: [], error: error.message || 'Could not load this project handover log.' };
  }
}

function ShiftHandover({ project, user }) {
  const { activeRole, canAccess, hasFunction } = useActiveRole(user?.role);
  const canRecordHandover = canAccess('ocr', 'write')
    || hasFunction('loadShiftSummaryFeed')
    || hasFunction('uploadHandwrittenShiftLog');
  const [recordState, setRecordState] = useState(() => initialRecordState(project));
  const [draft, setDraft] = useState(emptyDraft);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [filter, setFilter] = useState('All handovers');
  const records = recordState.projectId === project?.id ? recordState.records : [];
  const pendingCount = records.filter((record) => record.status !== 'Acknowledged').length;
  const weekStart = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return start;
  }, []);
  const thisWeekCount = records.filter((record) => new Date(`${record.shiftDate}T12:00:00`) >= weekStart).length;
  const shownRecords = records.filter((record) => (
    filter === 'All handovers'
    || (filter === 'Awaiting acknowledgment' && record.status !== 'Acknowledged')
    || (filter === 'Acknowledged' && record.status === 'Acknowledged')
  ));

  const submitHandover = (event) => {
    event.preventDefault();
    setFormError('');
    setStatusMessage('');
    if (!canRecordHandover) {
      setFormError('Your active role does not have permission to record shift handovers.');
      return;
    }
    try {
      shiftHandoverService.create(project.id, draft, user?.name);
      if (hasFunction('uploadHandwrittenShiftLog')) {
        runRoleFunction(activeRole.id, 'uploadHandwrittenShiftLog', {
          levelCode: draft.shift,
          file: { name: `shift-handover-${draft.shiftDate}.json`, type: 'application/json', size: 0 },
        });
      } else if (hasFunction('loadShiftSummaryFeed')) {
        runRoleFunction(activeRole.id, 'loadShiftSummaryFeed', { date: draft.shiftDate });
      }
      const nextRecords = shiftHandoverService.list(project.id);
      setRecordState((current) => ({ ...current, projectId: project.id, records: nextRecords }));
      setDraft(emptyDraft());
      setShowForm(false);
      setStatusMessage('Shift handover saved. The incoming shift can review and acknowledge it.');
    } catch (error) {
      setFormError(error.message || 'Could not save this shift handover.');
    }
  };

  const acknowledge = (record) => {
    setFormError('');
    setStatusMessage('');
    try {
      const updated = shiftHandoverService.acknowledge(project.id, record.id, user?.name || record.incomingSupervisor);
      setRecordState((current) => ({
        ...current,
        projectId: project.id,
        records: current.records.map((item) => item.id === updated.id ? updated : item),
      }));
      setStatusMessage(`Handover acknowledged for ${record.shift} shift on ${formatDate(record.shiftDate)}.`);
    } catch (error) {
      setFormError(error.message || 'Could not acknowledge this handover.');
    }
  };

  const exportLog = () => {
    const rows = [
      ['Date', 'Shift', 'Outgoing lead', 'Incoming lead', 'Production (t)', 'Dispatch (t)', 'Equipment status', 'Equipment notes', 'Completed work', 'Pending work', 'Safety notes', 'Acknowledgment status', 'Acknowledged by', 'Acknowledged at'],
      ...records.map((record) => [
        record.shiftDate, record.shift, record.outgoingSupervisor, record.incomingSupervisor,
        record.producedTonnes, record.dispatchedTonnes, record.equipmentStatus, record.equipmentNotes,
        record.completedWork, record.pendingWork, record.safetyNotes, record.status,
        record.acknowledgedBy, record.acknowledgedAt,
      ]),
    ];
    const url = URL.createObjectURL(new Blob([serializeCsvRows(rows)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `carbonexa-shift-handovers-${project?.projectId || 'project'}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <main className="workspace-page shift-handover-page">
      <header className="shift-handover-heading">
        <div>
          <span className="shift-handover-eyebrow"><ClipboardCheck size={14} aria-hidden="true" /> OPERATIONS WORKFLOW</span>
          <h1>Shift handover</h1>
          <p>Pass production, equipment, safety and unfinished work clearly between shifts.</p>
          {project && <span className="shift-handover-project"><Factory size={14} aria-hidden="true" /> {project.name} · {project.projectId}</span>}
        </div>
        {project && <div className="shift-handover-heading-actions">
          <button className="shift-handover-secondary" type="button" onClick={exportLog} disabled={!records.length}><ArrowDownToLine size={15} aria-hidden="true" /> Export log</button>
          <button className="shift-handover-primary" type="button" disabled={!canRecordHandover} onClick={() => { setShowForm((current) => !current); setFormError(''); }}><Plus size={16} aria-hidden="true" /> {showForm ? 'Close form' : 'Record handover'}</button>
        </div>}
      </header>

      {!project ? (
        <section className="shift-handover-empty-project">
          <Factory size={25} aria-hidden="true" />
          <h2>Select an active project</h2>
          <p>Shift handovers are kept with a project. Choose one in the top bar to start its operations log.</p>
        </section>
      ) : (
        <>
          <div className="shift-handover-metrics" aria-label="Handover summary">
            <article><span className="shift-handover-metric-icon is-alert"><AlertTriangle size={17} aria-hidden="true" /></span><div><small>Awaiting acknowledgment</small><strong>{pendingCount}</strong><span>Needs incoming shift review</span></div></article>
            <article><span className="shift-handover-metric-icon is-calendar"><Clock3 size={17} aria-hidden="true" /></span><div><small>Handover this week</small><strong>{thisWeekCount}</strong><span>Current project log</span></div></article>
            <article><span className="shift-handover-metric-icon is-production"><Factory size={17} aria-hidden="true" /></span><div><small>Latest shift production</small><strong>{records[0] ? `${Number(records[0].producedTonnes).toLocaleString()} t` : '—'}</strong><span>{records[0] ? `${formatDate(records[0].shiftDate)} · ${records[0].shift} shift` : 'No handover recorded yet'}</span></div></article>
          </div>

          {recordState.error && <p className="shift-handover-alert" role="alert">{recordState.error}</p>}
          {formError && <p className="shift-handover-alert" role="alert">{formError}</p>}
          {statusMessage && <p className="shift-handover-success" role="status"><Check size={15} aria-hidden="true" /> {statusMessage}</p>}

          {showForm && <section className="shift-handover-form-panel">
            <div className="shift-handover-section-heading"><div><span>NEW RECORD</span><h2>Prepare the next shift</h2><p>Record what the incoming lead needs before taking over.</p></div></div>
            <form className="shift-handover-form" onSubmit={submitHandover}>
              <label>Shift date<input required type="date" value={draft.shiftDate} onChange={(event) => setDraft((current) => ({ ...current, shiftDate: event.target.value }))} /></label>
              <label>Shift<select value={draft.shift} onChange={(event) => setDraft((current) => ({ ...current, shift: event.target.value }))}><option>Day</option><option>Night</option></select></label>
              <label>Outgoing shift lead<input required maxLength={120} value={draft.outgoingSupervisor} onChange={(event) => setDraft((current) => ({ ...current, outgoingSupervisor: event.target.value }))} placeholder="Name" /></label>
              <label>Incoming shift lead<input required maxLength={120} value={draft.incomingSupervisor} onChange={(event) => setDraft((current) => ({ ...current, incomingSupervisor: event.target.value }))} placeholder="Name" /></label>
              <label>Production (tonnes)<input required type="number" min="0" step="any" value={draft.producedTonnes} onChange={(event) => setDraft((current) => ({ ...current, producedTonnes: event.target.value }))} placeholder="Enter 0 if there was no production" /></label>
              <label>Dispatch (tonnes)<input required type="number" min="0" step="any" value={draft.dispatchedTonnes} onChange={(event) => setDraft((current) => ({ ...current, dispatchedTonnes: event.target.value }))} placeholder="Enter 0 if there was no dispatch" /></label>
              <label>Equipment status<select value={draft.equipmentStatus} onChange={(event) => setDraft((current) => ({ ...current, equipmentStatus: event.target.value }))}><option>Operational</option><option>Restricted</option><option>Out of service</option></select></label>
              <label>Equipment notes<input maxLength={1200} value={draft.equipmentNotes} onChange={(event) => setDraft((current) => ({ ...current, equipmentNotes: event.target.value }))} placeholder="Asset ID, fault, or work order" /></label>
              <label className="shift-handover-form-wide">Work completed<textarea rows={3} maxLength={1200} value={draft.completedWork} onChange={(event) => setDraft((current) => ({ ...current, completedWork: event.target.value }))} placeholder="Key work completed during this shift" /></label>
              <label className="shift-handover-form-wide">Pending work for incoming shift<textarea rows={3} maxLength={1200} value={draft.pendingWork} onChange={(event) => setDraft((current) => ({ ...current, pendingWork: event.target.value }))} placeholder="Outstanding jobs, constraints, or follow-up" /></label>
              <label className="shift-handover-form-wide">Safety observations<textarea rows={3} maxLength={1200} value={draft.safetyNotes} onChange={(event) => setDraft((current) => ({ ...current, safetyNotes: event.target.value }))} placeholder="Hazards, controls, incidents, or 'None reported'" /></label>
              <div className="shift-handover-form-footer"><span>Saved in this browser for this project.</span><button className="shift-handover-primary" type="submit"><Check size={15} aria-hidden="true" /> Save handover</button></div>
            </form>
          </section>}

          <section className="shift-handover-log-panel">
            <div className="shift-handover-section-heading shift-handover-log-heading">
              <div><span>PROJECT RECORDS</span><h2>Handover log <small>{records.length}</small></h2><p>Incoming leads can acknowledge a handover after reviewing its notes.</p></div>
              <label>Show<select value={filter} onChange={(event) => setFilter(event.target.value)}><option>All handovers</option><option>Awaiting acknowledgment</option><option>Acknowledged</option></select></label>
            </div>
            {shownRecords.length ? <div className="shift-handover-record-list">
              {shownRecords.map((record) => (
                <article className="shift-handover-record" key={record.id}>
                  <div className="shift-handover-record-top">
                    <div><span className="shift-handover-record-date">{formatDate(record.shiftDate)}</span><h3>{record.shift} shift</h3></div>
                    <span className={`shift-handover-status${record.status === 'Acknowledged' ? ' is-acknowledged' : ''}`}><i aria-hidden="true" />{record.status}</span>
                  </div>
                  <div className="shift-handover-record-people"><span><small>Outgoing</small><strong>{record.outgoingSupervisor}</strong></span><span><small>Incoming</small><strong>{record.incomingSupervisor}</strong></span></div>
                  <div className="shift-handover-record-metrics"><span><Factory size={14} aria-hidden="true" /><small>Production</small><strong>{Number(record.producedTonnes).toLocaleString()} t</strong></span><span><Truck size={14} aria-hidden="true" /><small>Dispatch</small><strong>{Number(record.dispatchedTonnes).toLocaleString()} t</strong></span><span><ShieldCheck size={14} aria-hidden="true" /><small>Equipment</small><strong>{record.equipmentStatus}</strong></span></div>
                  <div className="shift-handover-record-notes">
                    {record.equipmentNotes && <p><strong>Equipment:</strong> {record.equipmentNotes}</p>}
                    {record.completedWork && <p><strong>Completed:</strong> {record.completedWork}</p>}
                    {record.pendingWork && <p><strong>Next shift:</strong> {record.pendingWork}</p>}
                    {record.safetyNotes && <p><strong>Safety:</strong> {record.safetyNotes}</p>}
                    {!record.equipmentNotes && !record.completedWork && !record.pendingWork && !record.safetyNotes && <p className="shift-handover-no-notes">No additional shift notes were recorded.</p>}
                  </div>
                  <footer className="shift-handover-record-footer">
                    <small>{record.status === 'Acknowledged' ? `Acknowledged by ${record.acknowledgedBy || record.incomingSupervisor}${record.acknowledgedAt ? ` · ${new Date(record.acknowledgedAt).toLocaleString()}` : ''}` : `Recorded by ${record.createdBy || 'Operations'} · Awaiting ${record.incomingSupervisor}`}</small>
                    {record.status !== 'Acknowledged' && <button type="button" className="shift-handover-acknowledge" onClick={() => acknowledge(record)}><Check size={14} aria-hidden="true" /> Acknowledge</button>}
                  </footer>
                </article>
              ))}
            </div> : <div className="shift-handover-empty-log"><ClipboardCheck size={24} aria-hidden="true" /><h3>{records.length ? 'No handovers in this view' : 'No handovers for this project yet'}</h3><p>{records.length ? 'Choose another status filter to see the rest of the log.' : 'Create a shift record to start a clear, project-scoped handover trail.'}</p>{!records.length && <button type="button" className="shift-handover-primary" onClick={() => setShowForm(true)}><Plus size={15} aria-hidden="true" /> Record first handover</button>}</div>}
          </section>
          <p className="shift-handover-storage-note">This prototype stores the handover log in this browser. It is not synchronized with other devices or a mine control system.</p>
        </>
      )}
    </main>
  );
}

export default ShiftHandover;
