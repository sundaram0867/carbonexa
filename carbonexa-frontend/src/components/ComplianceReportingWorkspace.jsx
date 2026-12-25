import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarDays, ClipboardCheck, Link2, Plus, Search } from 'lucide-react';
import { useProjectResource } from '../hooks/useProjectResource';
import { complianceService } from '../services/complianceService';
import { safetyService } from '../services/safetyService';
import { taskService, milestoneService } from '../services/taskService';
import { documentService } from '../services/documentService';
import {
  calendarStatus,
  deadlineEvents,
  documentExpiryStatus,
  environmentalStatus,
  evidenceIds,
  filterEvidenceDocuments,
  filterRequirements,
  formatDate,
  isoToday,
  measurementValues,
  missingEvidenceRequirements as findMissingEvidenceRequirements,
  nonempty,
  obligationStatus,
  recordId,
  recordLabel,
  safeDocumentUrl,
  thresholdSummary,
} from '../utils/complianceReporting.js';
import './ComplianceReportingWorkspace.css';

const requirementTypes = [
  'Environmental clearance',
  'Forest clearance',
  'Air monitoring',
  'Water monitoring',
  'Compliance condition',
];
const safetyTypes = ['Safety inspection', 'Safety audit', 'Incident', 'Risk assessment', 'Corrective action'];
const taskStatuses = ['Not started', 'In progress', 'Blocked', 'Completed'];

function ComplianceReportingWorkspace({ project, projects = [], projectsLoading }) {
  const requirementState = useProjectResource(complianceService, project?.id || '');
  const safetyState = useProjectResource(safetyService, project?.id || '');
  const taskState = useProjectResource(taskService, project?.id || '');
  const milestoneState = useProjectResource(milestoneService, project?.id || '');
  const documentState = useProjectResource(documentService, project?.id || '');
  const [activeSection, setActiveSection] = useState('requirements');
  const [search, setSearch] = useState('');
  const [requirementFilter, setRequirementFilter] = useState('All statuses');
  const [selectedRequirementKey, setSelectedRequirementKey] = useState('');
  const [requirementDraft, setRequirementDraft] = useState({ recordType: requirementTypes[0], reference: '', validUntil: '', status: 'Current', responsiblePerson: '', notes: '' });
  const [showRequirementForm, setShowRequirementForm] = useState(false);
  const [requirementMessage, setRequirementMessage] = useState('');
  const [requirementError, setRequirementError] = useState('');
  const [evidenceDocumentId, setEvidenceDocumentId] = useState('');
  const [selectedAuditId, setSelectedAuditId] = useState('');
  const [auditDraft, setAuditDraft] = useState({ recordType: 'Safety inspection', date: isoToday(), riskLevel: 'Medium', status: 'Open', responsiblePerson: '', action: '' });
  const [showAuditForm, setShowAuditForm] = useState(false);
  const [auditError, setAuditError] = useState('');
  const [auditMessage, setAuditMessage] = useState('');
  const [actionDraft, setActionDraft] = useState({ title: '', assignee: '', priority: 'Medium', deadline: '' });
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [calendarMode, setCalendarMode] = useState('list');
  const [calendarFilter, setCalendarFilter] = useState('All dates');
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedCalendarEventId, setSelectedCalendarEventId] = useState('');
  const [evidenceFilter, setEvidenceFilter] = useState('All evidence');
  const [evidenceRequirementKey, setEvidenceRequirementKey] = useState('');
  const [evidenceDocumentChoice, setEvidenceDocumentChoice] = useState('');
  const [evidenceError, setEvidenceError] = useState('');
  const [evidenceMessage, setEvidenceMessage] = useState('');

  const requirements = useMemo(() => requirementState.records.map((record, index) => ({
    key: recordId(record, `environment-${index}`), record,
  })), [requirementState.records]);
  const selectedRequirement = requirements.find((item) => item.key === selectedRequirementKey)
    || requirements[0] || null;
  const filteredRequirements = useMemo(() => filterRequirements(requirements, search, requirementFilter), [requirementFilter, requirements, search]);
  const auditRecords = useMemo(() => safetyState.records.map((record, index) => ({
    key: recordId(record, `safety-${index}`), record,
  })), [safetyState.records]);
  const selectedAudit = auditRecords.find((item) => item.key === selectedAuditId) || null;
  const correctiveTasks = useMemo(() => taskState.records.map((record, index) => ({
    key: recordId(record, `task-${index}`), record,
  })).filter(({ record }) => record.sourceFindingId || record.findingId || record.actionType === 'Corrective action'), [taskState.records]);
  const environmentalRecords = useMemo(() => requirementState.records
    .map((record, index) => ({ key: recordId(record, `environment-${index}`), record, measurements: measurementValues(record) }))
    .filter(({ record, measurements }) => measurements.length || /environment|air|water|noise|monitor|emission|waste|energy/i.test(String(record.recordType || ''))), [requirementState.records]);
  const esgRecords = useMemo(() => environmentalRecords.flatMap((item) => item.measurements
    .filter(({ key }) => /co2|emissions|energy|water|waste/i.test(key))
    .map((measurement) => ({ ...measurement, record: item.record, id: `${item.key}:${measurement.key}` }))), [environmentalRecords]);
  const events = useMemo(() => deadlineEvents({
    requirements,
    tasks: taskState.records,
    milestones: milestoneState.records,
    safetyRecords: safetyState.records,
  }), [milestoneState.records, requirements, safetyState.records, taskState.records]);
  const visibleEvents = useMemo(() => events.filter((event) => {
    const state = calendarStatus(event);
    if (calendarFilter === 'Upcoming' && (event.date < isoToday() || event.isHistoricalRecord)) return false;
    if (calendarFilter === 'Overdue' && state !== 'Overdue') return false;
    return true;
  }), [calendarFilter, events]);
  const selectedCalendarEvent = visibleEvents.find((event) => event.id === selectedCalendarEventId) || null;
  const allDocuments = documentState.records;
  const selectedEvidenceRequirement = requirements.find((item) => item.key === evidenceRequirementKey)
    || selectedRequirement;
  const missingEvidence = findMissingEvidenceRequirements(requirements, allDocuments);
  const linkedDocuments = selectedRequirement
    ? allDocuments.filter((document) => evidenceIds(selectedRequirement.record).includes(String(document.id)))
    : [];
  const unavailableResources = [
    requirementState.error && 'compliance records',
    safetyState.error && 'inspection records',
    taskState.error && 'corrective actions',
    milestoneState.error && 'milestones',
    documentState.error && 'project documents',
  ].filter(Boolean);
  const isLoading = requirementState.loading || safetyState.loading || taskState.loading || milestoneState.loading || documentState.loading;
  const requirementStatusOptions = [...new Set([
    'Current', 'Due soon', 'Overdue', 'Submitted', 'Status not recorded',
    ...requirements.map((item) => obligationStatus(item.record)),
  ])];
  const activeProjects = projects.filter((item) => !item.archived);

  const updateRequirement = async (item, changes, successMessage) => {
    if (!item?.record.id) {
      setRequirementError('This requirement has no record ID and cannot be updated through the existing service.');
      return false;
    }
    setRequirementError('');
    setRequirementMessage('');
    try {
      await requirementState.update(item.record.id, { ...item.record, ...changes });
      setRequirementMessage(successMessage);
      return true;
    } catch (error) {
      setRequirementError(error.message || 'The requirement could not be updated.');
      return false;
    }
  };

  const createRequirement = async (event) => {
    event.preventDefault();
    setRequirementError('');
    setRequirementMessage('');
    try {
      const created = await requirementState.create({ ...requirementDraft });
      setSelectedRequirementKey(String(created.id));
      setRequirementDraft({ recordType: requirementTypes[0], reference: '', validUntil: '', status: 'Current', responsiblePerson: '', notes: '' });
      setShowRequirementForm(false);
      setRequirementMessage('Compliance record added to this project.');
    } catch (error) {
      setRequirementError(error.message || 'The compliance record could not be added.');
    }
  };

  const linkRequirementEvidence = async (documentId, targetRequirement = selectedRequirement) => {
    if (!targetRequirement || !documentId) return;
    if (!targetRequirement.record.id) {
      setRequirementError('This requirement has no record ID and cannot be updated through the existing service.');
      setEvidenceError('This requirement has no record ID and cannot be updated through the existing service.');
      return;
    }
    const ids = evidenceIds(targetRequirement.record);
    const nextIds = [...new Set([...ids, String(documentId)])];
    setRequirementError('');
    setEvidenceError('');
    setRequirementMessage('');
    setEvidenceMessage('');
    try {
      await requirementState.update(targetRequirement.record.id, { ...targetRequirement.record, evidenceDocumentIds: nextIds });
      setRequirementMessage('Project document linked to this requirement.');
      setEvidenceMessage('Project document linked to this requirement.');
      setEvidenceDocumentId('');
      setEvidenceDocumentChoice('');
    } catch (error) {
      const message = error.message || 'Evidence could not be linked to this requirement.';
      setRequirementError(message);
      setEvidenceError(message);
    }
  };

  const unlinkRequirementEvidence = async (documentId) => {
    if (!selectedRequirement) return;
    await updateRequirement(selectedRequirement, {
      evidenceDocumentIds: evidenceIds(selectedRequirement.record).filter((id) => id !== String(documentId)),
    }, 'Evidence link removed.');
  };

  const createAuditRecord = async (event) => {
    event.preventDefault();
    setAuditError('');
    setAuditMessage('');
    try {
      const created = await safetyState.create({ ...auditDraft });
      setSelectedAuditId(String(created.id));
      setAuditDraft({ recordType: 'Safety inspection', date: isoToday(), riskLevel: 'Medium', status: 'Open', responsiblePerson: '', action: '' });
      setShowAuditForm(false);
      setAuditMessage('Inspection or audit record added.');
    } catch (error) {
      setAuditError(error.message || 'The inspection record could not be added.');
    }
  };

  const linkAuditEvidence = async (event) => {
    event.preventDefault();
    if (!selectedAudit?.record.id || !evidenceDocumentChoice) return;
    setEvidenceError('');
    setEvidenceMessage('');
    try {
      const ids = evidenceIds(selectedAudit.record);
      await safetyState.update(selectedAudit.record.id, {
        ...selectedAudit.record,
        evidenceDocumentIds: [...new Set([...ids, evidenceDocumentChoice])],
      });
      setEvidenceDocumentChoice('');
      setEvidenceMessage('Evidence linked to this inspection record.');
    } catch (error) {
      setEvidenceError(error.message || 'Evidence could not be linked to this inspection record.');
    }
  };

  const createCorrectiveAction = async (event) => {
    event.preventDefault();
    if (!selectedAudit?.record.id) return;
    setActionError('');
    setActionMessage('');
    try {
      await taskState.create({
        ...actionDraft,
        completionPercent: 0,
        status: 'Not started',
        sourceFindingId: selectedAudit.key,
        actionType: 'Corrective action',
      });
      setActionDraft({ title: '', assignee: '', priority: 'Medium', deadline: '' });
      setActionMessage('Corrective action added and linked to the selected finding.');
    } catch (error) {
      setActionError(error.message || 'The corrective action could not be added.');
    }
  };

  const updateActionStatus = async (item, status) => {
    if (!item.record.id) return;
    setActionError('');
    setActionMessage('');
    try {
      await taskState.update(item.record.id, {
        ...item.record,
        status,
        completionPercent: status === 'Completed' ? 100 : status === 'Not started' ? 0 : Number(item.record.completionPercent) || 0,
      });
      setActionMessage('Corrective action status updated.');
    } catch (error) {
      setActionError(error.message || 'The corrective action status could not be updated.');
    }
  };

  const filteredEvidence = useMemo(() => filterEvidenceDocuments(allDocuments, requirements, evidenceFilter), [allDocuments, evidenceFilter, requirements]);

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const blanks = Array.from({ length: new Date(year, month, 1).getDay() }, (_, index) => ({ key: `blank-${index}`, blank: true }));
    const dates = Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) => {
      const day = index + 1;
      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { key: date, date, day, events: visibleEvents.filter((event) => event.date === date) };
    });
    return [...blanks, ...dates];
  }, [calendarMonth, visibleEvents]);

  const removeAuditEvidence = async (documentId) => {
    if (!selectedAudit?.record.id) return;
    setEvidenceError('');
    setEvidenceMessage('');
    try {
      await safetyState.update(selectedAudit.record.id, {
        ...selectedAudit.record,
        evidenceDocumentIds: evidenceIds(selectedAudit.record).filter((id) => id !== String(documentId)),
      });
      setEvidenceMessage('Evidence link removed from the inspection record.');
    } catch (error) {
      setEvidenceError(error.message || 'The evidence link could not be removed.');
    }
  };

  if (projectsLoading) {
    return <section className="compliance-workspace compliance-project-loading" role="status" aria-busy="true"><span className="compliance-loading-mark"><ClipboardCheck size={18} /></span><span><strong>Loading project workspace</strong><small>Checking project access before showing compliance records.</small></span></section>;
  }

  if (!project) {
    return (
      <section className="compliance-workspace compliance-no-project" aria-labelledby="compliance-project-empty-title">
        <div className="compliance-empty-intro">
          <span className="compliance-empty-icon"><ClipboardCheck size={22} aria-hidden="true" /></span>
          <div>
            <span className="compliance-empty-eyebrow">PROJECT SETUP</span>
            <h2 id="compliance-project-empty-title">{activeProjects.length ? 'Choose a project to open compliance' : 'Create a project to start compliance tracking'}</h2>
            <p>{activeProjects.length
              ? 'There are active projects available, but none is selected in the workspace header. Select one to load its obligations, inspection records and evidence.'
              : projects.length
                ? 'Your projects are archived. Restore a project or create a new one to start tracking compliance obligations and evidence.'
                : 'No project is active yet. Compliance records are organized by project, so create one first and this workspace will show its obligations, deadlines, inspections and evidence.'}</p>
            <div className="compliance-empty-actions">
              {!activeProjects.length && <Link className="compliance-empty-primary" to="/projects?action=create"><Plus size={15} /> Create a project</Link>}
              <Link className="compliance-empty-secondary" to="/projects">{activeProjects.length ? 'Choose a project' : projects.length ? 'Restore a project' : 'Open project directory'} <ArrowRight size={14} /></Link>
            </div>
          </div>
        </div>
        <div className="compliance-empty-preview" aria-label="Compliance workspace sections">
          <article><span><ClipboardCheck size={17} /></span><div><strong>Requirements</strong><small>Permits, conditions and renewal dates</small></div></article>
          <article><span><CalendarDays size={17} /></span><div><strong>Inspections &amp; actions</strong><small>Audit findings and corrective follow-up</small></div></article>
          <article><span><Link2 size={17} /></span><div><strong>Evidence &amp; monitoring</strong><small>Documents, environmental records and deadlines</small></div></article>
        </div>
        <p className="compliance-empty-footnote">No compliance data is missing; a project must be selected before project records can be displayed.</p>
      </section>
    );
  }

  const navItems = [
    ['requirements', 'Requirements'], ['calendar', 'Calendar'], ['environment', 'Environmental'],
    ['audits', 'Audits & actions'], ['evidence', 'Evidence'],
  ];
  const selectedRequirementDocuments = linkedDocuments;
  const linkedEvidenceStatus = selectedRequirement
    ? (evidenceIds(selectedRequirement.record).length
      ? `${selectedRequirement.record.evidenceRequired && selectedRequirementDocuments.length < evidenceIds(selectedRequirement.record).length ? 'Missing required evidence · ' : ''}${selectedRequirementDocuments.length} of ${evidenceIds(selectedRequirement.record).length} referenced document${evidenceIds(selectedRequirement.record).length === 1 ? '' : 's'} available`
      : selectedRequirement.record.evidenceRequired ? 'Missing required evidence' : 'No linked evidence recorded')
    : 'No requirement selected';
  const selectedAuditEvidence = selectedAudit
    ? allDocuments.filter((document) => evidenceIds(selectedAudit.record).includes(String(document.id)))
    : [];

  return (
    <section className="compliance-workspace" aria-labelledby="compliance-workspace-title">
      <header className="compliance-workspace-header">
        <div>
          <span className="compliance-workspace-eyebrow">OBLIGATIONS &amp; EVIDENCE</span>
          <h2 id="compliance-workspace-title">{project.name}</h2>
          <p>{project.projectId} · Review obligations, deadlines, monitoring records and audit follow-up.</p>
        </div>
        <nav className="compliance-shortcuts" aria-label="Related CARBONEXA sections">
          <Link to="/documents"><Link2 size={14} /> Documents</Link>
          <Link to="/intelligence"><AlertTriangle size={14} /> Intelligence</Link>
          <Link to="/notifications"><CalendarDays size={14} /> Notifications</Link>
        </nav>
      </header>

      {isLoading && <p className="compliance-loading" role="status" aria-busy="true">Loading project compliance records…</p>}
      {!!unavailableResources.length && (
        <p className="compliance-resource-warning" role="alert">
          Could not load {unavailableResources.join(', ')}. {[
            requirementState.error, safetyState.error, taskState.error, milestoneState.error, documentState.error,
          ].filter(Boolean).join(' ')}
        </p>
      )}

      <nav className="compliance-section-nav" aria-label="Compliance workspace sections">
        {navItems.map(([id, label]) => (
          <button key={id} type="button" className={activeSection === id ? 'is-active' : ''} aria-pressed={activeSection === id} onClick={() => setActiveSection(id)}>{label}</button>
        ))}
      </nav>

      {activeSection === 'requirements' && (
        <section className="compliance-section" aria-labelledby="compliance-register-title">
          <div className="compliance-section-heading">
            <div><h3 id="compliance-register-title">Compliance requirements register</h3><p>Project environmental obligations and conditions from the saved compliance records.</p></div>
            <button type="button" className="compliance-primary-button" onClick={() => setShowRequirementForm((shown) => !shown)}><Plus size={14} /> {showRequirementForm ? 'Close form' : 'Add requirement'}</button>
          </div>
          {showRequirementForm && (
            <form className="compliance-form" onSubmit={createRequirement}>
              <label>Requirement category<select value={requirementDraft.recordType} onChange={(event) => setRequirementDraft((current) => ({ ...current, recordType: event.target.value }))}>{requirementTypes.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Reference<input value={requirementDraft.reference} maxLength={160} onChange={(event) => setRequirementDraft((current) => ({ ...current, reference: event.target.value }))} placeholder="Permit / obligation reference" /></label>
              <label>Due date<input type="date" value={requirementDraft.validUntil} onChange={(event) => setRequirementDraft((current) => ({ ...current, validUntil: event.target.value }))} /></label>
              <label>Status<select value={requirementDraft.status} onChange={(event) => setRequirementDraft((current) => ({ ...current, status: event.target.value }))}>{['Current', 'Due soon', 'Overdue', 'Submitted'].map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Responsible person<input value={requirementDraft.responsiblePerson} maxLength={120} onChange={(event) => setRequirementDraft((current) => ({ ...current, responsiblePerson: event.target.value }))} placeholder="Name, if assigned" /></label>
              <label className="compliance-form-wide">Description / notes<textarea value={requirementDraft.notes} maxLength={1000} rows={2} onChange={(event) => setRequirementDraft((current) => ({ ...current, notes: event.target.value }))} /></label>
              <button type="submit" className="compliance-primary-button"><Plus size={14} /> Save requirement</button>
            </form>
          )}
          {requirementError && <p className="compliance-feedback is-error" role="alert">{requirementError}</p>}
          {requirementMessage && <p className="compliance-feedback" role="status">{requirementMessage}</p>}
          <div className="compliance-register-tools">
            <label className="compliance-search" htmlFor="compliance-requirement-search"><Search size={15} /><input id="compliance-requirement-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, reference, notes or assignee" /></label>
            <label>Status<select value={requirementFilter} onChange={(event) => setRequirementFilter(event.target.value)}><option>All statuses</option>{requirementStatusOptions.map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <div className="compliance-register-layout">
            <div className="compliance-table-wrap">
              <table className="compliance-table">
                <thead><tr><th>Requirement</th><th>Category</th><th>Due date</th><th>Status</th><th>Responsible</th><th>Evidence</th></tr></thead>
                <tbody>
                  {filteredRequirements.map((item) => {
                    const person = item.record.responsiblePerson || item.record.assignee || item.record.responsible;
                    const linkedIds = evidenceIds(item.record);
                    const linkedCount = linkedIds.length;
                    const availableLinkedCount = allDocuments.filter((document) => linkedIds.includes(String(document.id))).length;
                    const status = obligationStatus(item.record);
                    return <tr key={item.key} className={selectedRequirement?.key === item.key ? 'is-selected' : ''}>
                      <td><button type="button" className="compliance-row-select" onClick={() => setSelectedRequirementKey(item.key)}>{recordLabel(item.record)}</button><small>{item.record.reference || 'No reference recorded'}</small></td>
                      <td>{item.record.recordType || 'Not recorded'}</td>
                      <td>{formatDate(item.record.validUntil || item.record.dueDate || item.record.deadline)}</td>
                      <td><span className={`compliance-status is-${status.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>{status}</span></td>
                      <td>{person || 'Not assigned'}</td>
                      <td>{item.record.evidenceRequired && availableLinkedCount < linkedCount ? `Missing · ${availableLinkedCount}/${linkedCount} available` : linkedCount ? `${availableLinkedCount} of ${linkedCount} available` : item.record.evidenceRequired ? 'Missing' : 'Unlinked'}</td>
                    </tr>;
                  })}
                  {!filteredRequirements.length && <tr><td colSpan="6"><p className="compliance-empty">{requirements.length ? 'No requirements match this search and status filter.' : 'No compliance requirements are recorded for this project yet.'}</p></td></tr>}
                </tbody>
              </table>
            </div>
            <aside className="compliance-detail-panel">
              <div className="compliance-detail-heading"><div><span>Requirement details</span><h4>{selectedRequirement ? recordLabel(selectedRequirement.record) : 'Select a requirement'}</h4></div></div>
              {selectedRequirement ? <>
                <dl className="compliance-detail-list">
                  <div><dt>Category</dt><dd>{selectedRequirement.record.recordType || 'Not recorded'}</dd></div>
                  <div><dt>Description / notes</dt><dd>{selectedRequirement.record.notes || 'Not recorded'}</dd></div>
                  <div><dt>Reference</dt><dd>{selectedRequirement.record.reference || 'Not recorded'}</dd></div>
                  <div><dt>Due date</dt><dd>{formatDate(selectedRequirement.record.validUntil || selectedRequirement.record.dueDate || selectedRequirement.record.deadline)}</dd></div>
                  <div><dt>Responsible</dt><dd>{selectedRequirement.record.responsiblePerson || selectedRequirement.record.assignee || selectedRequirement.record.responsible || 'Not recorded'}</dd></div>
                  <div><dt>Evidence</dt><dd>{linkedEvidenceStatus}</dd></div>
                </dl>
                {nonempty(selectedRequirement.record.id) && <label className="compliance-status-editor">Update status<select value={selectedRequirement.record.status || ''} onChange={(event) => updateRequirement(selectedRequirement, { status: event.target.value }, 'Requirement status updated.')}><option value="">Not recorded</option>{['Current', 'Due soon', 'Overdue', 'Submitted'].map((item) => <option key={item}>{item}</option>)}</select></label>}
                <div className="compliance-linked-evidence">
                  <strong>Linked project documents</strong>
                  {selectedRequirementDocuments.length ? selectedRequirementDocuments.map((document) => <div className="compliance-document-link" key={document.id}><DocumentLink document={document} /><button type="button" aria-label={`Unlink ${document.name || document.title}`} onClick={() => unlinkRequirementEvidence(document.id)}>Unlink</button></div>) : <p>No document is linked to this record. Use the evidence selector or review project files below.</p>}
                  {allDocuments.length > 0 && <form className="compliance-link-form" onSubmit={(event) => { event.preventDefault(); linkRequirementEvidence(evidenceDocumentId); }}><select aria-label="Select a project document to link" value={evidenceDocumentId} onChange={(event) => setEvidenceDocumentId(event.target.value)}><option value="">Select project document</option>{allDocuments.map((document) => <option key={document.id} value={String(document.id)}>{document.name || document.title || `Document ${document.id}`}</option>)}</select><button type="submit" disabled={!evidenceDocumentId}><Link2 size={13} /> Link</button></form>}
                  {!allDocuments.length && <Link className="compliance-inline-link" to="/documents">Open Documents</Link>}
                </div>
              </> : <p className="compliance-empty">Choose a row to review the available requirement fields.</p>}
            </aside>
          </div>
        </section>
      )}

      {activeSection === 'calendar' && (
        <section className="compliance-section" aria-labelledby="compliance-calendar-title">
          <div className="compliance-section-heading"><div><h3 id="compliance-calendar-title">Compliance calendar</h3><p>Dates come from saved compliance records, tasks, milestones and inspection records.</p></div><div className="compliance-calendar-tools"><label>Show<select value={calendarFilter} onChange={(event) => setCalendarFilter(event.target.value)}><option>All dates</option><option>Upcoming</option><option>Overdue</option></select></label><div className="compliance-view-toggle" role="group" aria-label="Calendar display"><button type="button" aria-pressed={calendarMode === 'list'} className={calendarMode === 'list' ? 'is-active' : ''} onClick={() => setCalendarMode('list')}>List</button><button type="button" aria-pressed={calendarMode === 'calendar'} className={calendarMode === 'calendar' ? 'is-active' : ''} onClick={() => setCalendarMode('calendar')}>Calendar</button></div></div></div>
          {calendarMode === 'list' ? (
            <div className="compliance-calendar-list">
              {visibleEvents.map((event) => <button type="button" key={event.id} className={selectedCalendarEventId === event.id ? 'is-selected' : ''} onClick={() => setSelectedCalendarEventId(event.id)}><time dateTime={event.date}>{formatDate(event.date)}</time><span><strong>{event.title}</strong><small>{event.type}{event.description ? ` · ${event.description}` : ''}</small></span><StatusPill status={calendarStatus(event)} /></button>)}
              {!visibleEvents.length && <p className="compliance-empty">No dated compliance or project records match this view.</p>}
            </div>
          ) : (
            <div className="compliance-month-view">
              <div className="compliance-month-heading"><button type="button" aria-label="Previous month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ArrowLeft size={15} /></button><h4>{new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(calendarMonth)}</h4><button type="button" aria-label="Next month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ArrowRight size={15} /></button></div>
              <div className="compliance-month-grid" role="grid" aria-label="Compliance calendar month">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <strong className="compliance-weekday" key={day} role="columnheader">{day}</strong>)}
                {calendarDays.map((day) => day.blank
                  ? <div className="compliance-day is-blank" key={day.key} role="gridcell" aria-hidden="true" />
                  : <div className="compliance-day" key={day.key} role="gridcell" aria-label={`${formatDate(day.date)}, ${day.events.length} item${day.events.length === 1 ? '' : 's'}`}><time dateTime={day.date}>{day.day}</time>{day.events.slice(0, 2).map((event) => <button type="button" key={event.id} className={`compliance-calendar-event is-${calendarStatus(event).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} title={`${event.type}: ${event.title}`} onClick={() => setSelectedCalendarEventId(event.id)}>{event.title}</button>)}{day.events.length > 2 && <small>+{day.events.length - 2} more</small>}</div>)}
              </div>
            </div>
          )}
          {selectedCalendarEvent && <div className="compliance-calendar-selection"><strong>{selectedCalendarEvent.title}</strong><span>{selectedCalendarEvent.type} · {formatDate(selectedCalendarEvent.date)} · {calendarStatus(selectedCalendarEvent)}</span>{selectedCalendarEvent.description && <p>{selectedCalendarEvent.description}</p>}</div>}
        </section>
      )}

      {activeSection === 'environment' && (
        <section className="compliance-section" aria-labelledby="compliance-environment-title">
          <div className="compliance-section-heading"><div><h3 id="compliance-environment-title">Environmental monitoring</h3><p>Project environmental records only; no demonstration telemetry is shown here.</p></div><Link to="/analysis" className="compliance-secondary-link">Open Analysis</Link></div>
          <p className="compliance-data-note">Measured values, units and thresholds appear only when present on a saved project record. Threshold deviations are flagged only when a record includes an explicit compliance state or maximum/minimum direction. The current project form stores record type, reference, validity date, status and notes; it does not define air, water, noise or ESG measurement fields.</p>
          <div className="compliance-table-wrap">
            <table className="compliance-table compliance-environment-table">
              <thead><tr><th>Record</th><th>Monitoring date</th><th>Measurement</th><th>Threshold</th><th>Status</th><th>Observation</th></tr></thead>
              <tbody>{environmentalRecords.map(({ key, record, measurements }) => <tr key={key}><td>{record.recordType || 'Environmental record'}<small>{record.reference || 'No reference recorded'}</small></td><td>{formatDate(record.recordedAt || record.date)}</td><td>{measurements.length ? measurements.map(({ label, value, unit }) => `${label}: ${value}${unit ? ` ${unit}` : ''}`).join(' · ') : 'No measured value recorded'}</td><td>{thresholdSummary(record, measurements)}</td><td><StatusPill status={environmentalStatus(record, measurements)} /></td><td>{record.notes || 'No observation recorded'}</td></tr>)}{!environmentalRecords.length && <tr><td colSpan="6"><p className="compliance-empty">No environmental monitoring records are saved for this project.</p></td></tr>}</tbody>
            </table>
          </div>
          <section className="compliance-esg-summary" aria-labelledby="compliance-esg-title"><div><h4 id="compliance-esg-title">ESG measurements</h4><p>Emissions, energy, water and waste values are sourced only from saved project records.</p></div>{esgRecords.length ? <ul>{esgRecords.map((item) => <li key={item.id}><strong>{item.label}</strong><span>{item.value}{item.unit ? ` ${item.unit}` : ''}</span><small>{item.record.recordType || 'Environmental record'} · {formatDate(item.record.recordedAt || item.record.date)}</small></li>)}</ul> : <p className="compliance-empty">No project emissions, energy, water-consumption or waste measurements are recorded.</p>}</section>
        </section>
      )}

      {activeSection === 'audits' && (
        <section className="compliance-section" aria-labelledby="compliance-audits-title">
          <div className="compliance-section-heading"><div><h3 id="compliance-audits-title">Audits, inspections &amp; corrective actions</h3><p>Inspection and audit records are read from the project safety resource; follow-up tasks are saved in project tasks.</p></div><button type="button" className="compliance-primary-button" onClick={() => setShowAuditForm((shown) => !shown)}><Plus size={14} /> {showAuditForm ? 'Close form' : 'Record inspection'}</button></div>
          {showAuditForm && <form className="compliance-form" onSubmit={createAuditRecord}><label>Record type<select value={auditDraft.recordType} onChange={(event) => setAuditDraft((current) => ({ ...current, recordType: event.target.value }))}>{safetyTypes.filter((type) => /inspection|audit/i.test(type)).map((type) => <option key={type}>{type}</option>)}</select></label><label>Inspection date<input type="date" value={auditDraft.date} onChange={(event) => setAuditDraft((current) => ({ ...current, date: event.target.value }))} /></label><label>Risk level<select value={auditDraft.riskLevel} onChange={(event) => setAuditDraft((current) => ({ ...current, riskLevel: event.target.value }))}>{['Low', 'Medium', 'High', 'Critical'].map((item) => <option key={item}>{item}</option>)}</select></label><label>Status<select value={auditDraft.status} onChange={(event) => setAuditDraft((current) => ({ ...current, status: event.target.value }))}>{['Open', 'In progress', 'Resolved'].map((item) => <option key={item}>{item}</option>)}</select></label><label>Responsible person<input value={auditDraft.responsiblePerson} maxLength={120} onChange={(event) => setAuditDraft((current) => ({ ...current, responsiblePerson: event.target.value }))} placeholder="Name, if assigned" /></label><label className="compliance-form-wide">Finding / observation<textarea required value={auditDraft.action} maxLength={1200} rows={3} onChange={(event) => setAuditDraft((current) => ({ ...current, action: event.target.value }))} /></label><button type="submit" className="compliance-primary-button"><Plus size={14} /> Save record</button></form>}
          {auditError && <p className="compliance-feedback is-error" role="alert">{auditError}</p>}{auditMessage && <p className="compliance-feedback" role="status">{auditMessage}</p>}
          <div className="compliance-audit-layout">
            <div className="compliance-table-wrap"><table className="compliance-table"><thead><tr><th>Record</th><th>Date</th><th>Risk</th><th>Status</th><th>Finding / action</th></tr></thead><tbody>{auditRecords.map((item) => <tr key={item.key} className={selectedAudit?.key === item.key ? 'is-selected' : ''}><td><button type="button" className="compliance-row-select" onClick={() => setSelectedAuditId(item.key)}>{recordLabel(item.record)}</button>{item.record.complianceStatus && <small>{item.record.complianceStatus}</small>}</td><td>{formatDate(item.record.date)}</td><td>{item.record.riskLevel || 'Not recorded'}</td><td><StatusPill status={item.record.status || 'Not recorded'} /></td><td>{item.record.action || 'No finding recorded'}</td></tr>)}{!auditRecords.length && <tr><td colSpan="5"><p className="compliance-empty">No project inspection, audit or finding records are saved yet.</p></td></tr>}</tbody></table></div>
            <aside className="compliance-detail-panel"><div className="compliance-detail-heading"><div><span>Finding details</span><h4>{selectedAudit ? recordLabel(selectedAudit.record) : 'Select an audit or inspection'}</h4></div></div>{selectedAudit ? <><dl className="compliance-detail-list"><div><dt>Date</dt><dd>{formatDate(selectedAudit.record.date)}</dd></div><div><dt>Risk level</dt><dd>{selectedAudit.record.riskLevel || 'Not recorded'}</dd></div><div><dt>Status</dt><dd>{selectedAudit.record.status || 'Not recorded'}</dd></div><div><dt>Compliance result</dt><dd>{selectedAudit.record.complianceStatus || selectedAudit.record.findingType || 'Not classified'}</dd></div><div><dt>Finding / action</dt><dd>{selectedAudit.record.action || 'Not recorded'}</dd></div><div><dt>Responsible</dt><dd>{selectedAudit.record.responsiblePerson || selectedAudit.record.assignee || 'Not recorded'}</dd></div><div><dt>Record history</dt><dd>{selectedAudit.record.createdAt || selectedAudit.record.updatedAt ? `Created ${formatDate(selectedAudit.record.createdAt)} · Updated ${formatDate(selectedAudit.record.updatedAt)}` : 'No timestamp history available'}</dd></div></dl>
              <div className="compliance-linked-evidence"><strong>Supporting documents</strong>{selectedAuditEvidence.length ? selectedAuditEvidence.map((document) => <div className="compliance-document-link" key={document.id}><DocumentLink document={document} /><button type="button" onClick={() => removeAuditEvidence(document.id)}>Unlink</button></div>) : <p>No document is linked to this finding.</p>}{allDocuments.length > 0 && <form className="compliance-link-form" onSubmit={linkAuditEvidence}><select aria-label="Select evidence for this finding" value={evidenceDocumentChoice} onChange={(event) => setEvidenceDocumentChoice(event.target.value)}><option value="">Select project document</option>{allDocuments.map((document) => <option key={document.id} value={String(document.id)}>{document.name || document.title || `Document ${document.id}`}</option>)}</select><button type="submit" disabled={!evidenceDocumentChoice}><Link2 size={13} /> Link</button></form>}</div>
              <form className="compliance-action-form" onSubmit={createCorrectiveAction}><h5>Create corrective action</h5><label>Action<input required value={actionDraft.title} maxLength={180} onChange={(event) => setActionDraft((current) => ({ ...current, title: event.target.value }))} /></label><div><label>Responsible person<input value={actionDraft.assignee} maxLength={120} onChange={(event) => setActionDraft((current) => ({ ...current, assignee: event.target.value }))} /></label><label>Priority<select value={actionDraft.priority} onChange={(event) => setActionDraft((current) => ({ ...current, priority: event.target.value }))}>{['Low', 'Medium', 'High', 'Critical'].map((item) => <option key={item}>{item}</option>)}</select></label></div><label>Target date<input type="date" value={actionDraft.deadline} onChange={(event) => setActionDraft((current) => ({ ...current, deadline: event.target.value }))} /></label><button type="submit" className="compliance-primary-button"><Plus size={14} /> Add linked action</button></form>
            </> : <p className="compliance-empty">Select a record to review findings and add a linked corrective task.</p>}</aside>
          </div>
          {actionError && <p className="compliance-feedback is-error" role="alert">{actionError}</p>}{actionMessage && <p className="compliance-feedback" role="status">{actionMessage}</p>}
          <section className="compliance-actions-list"><div className="compliance-section-heading"><div><h4>Corrective action tracker</h4><p>Tasks created from a selected finding are linked by its saved record ID.</p></div></div>{correctiveTasks.length ? <div className="compliance-table-wrap"><table className="compliance-table"><thead><tr><th>Action</th><th>Finding</th><th>Responsible</th><th>Target date</th><th>Priority</th><th>Status</th></tr></thead><tbody>{correctiveTasks.map((item) => { const findingId = String(item.record.sourceFindingId || item.record.findingId || ''); const finding = auditRecords.find((record) => record.key === findingId); return <tr key={item.key}><td>{item.record.title || 'Corrective action'}</td><td>{finding ? <button type="button" className="compliance-row-select" onClick={() => { setActiveSection('audits'); setSelectedAuditId(finding.key); }}>{recordLabel(finding.record)}</button> : 'Finding record unavailable'}</td><td>{item.record.assignee || 'Not assigned'}</td><td>{formatDate(item.record.deadline)}</td><td>{item.record.priority || 'Not recorded'}</td><td><select aria-label={`Update status for ${item.record.title || 'corrective action'}`} value={item.record.status || 'Not started'} onChange={(event) => updateActionStatus(item, event.target.value)}>{taskStatuses.map((status) => <option key={status}>{status}</option>)}</select></td></tr>; })}</tbody></table></div> : <p className="compliance-empty">No corrective action tasks are linked to project findings yet.</p>}</section>
        </section>
      )}

      {activeSection === 'evidence' && (
        <section className="compliance-section" aria-labelledby="compliance-evidence-title">
          <div className="compliance-section-heading"><div><h3 id="compliance-evidence-title">Evidence &amp; documentation tracker</h3><p>Project documents remain managed in Documents; this view tracks references against compliance obligations.</p></div><Link to="/documents" className="compliance-secondary-link">Open Documents</Link></div>
          <section className="compliance-missing-evidence" aria-labelledby="compliance-missing-evidence-title"><div><h4 id="compliance-missing-evidence-title">Required evidence gaps</h4><p>Only requirements explicitly marked as needing evidence are listed here.</p></div>{missingEvidence.length ? <ul>{missingEvidence.map((item) => { const ids = evidenceIds(item.record); const available = allDocuments.filter((document) => ids.includes(String(document.id))).length; return <li key={item.key}><span><strong>{recordLabel(item.record)}</strong><small>{item.record.reference || 'No reference recorded'} · {ids.length ? `${available} of ${ids.length} referenced files available` : 'No evidence document linked'} · Due {formatDate(item.record.validUntil || item.record.dueDate || item.record.deadline)}</small></span><button type="button" onClick={() => { setEvidenceRequirementKey(item.key); setEvidenceDocumentChoice(''); setEvidenceDocumentId(''); }}>Review and link</button></li>; })}</ul> : <p className="compliance-empty">No saved requirement currently reports missing required evidence.</p>}</section>
          <div className="compliance-register-tools"><label>Evidence status<select value={evidenceFilter} onChange={(event) => setEvidenceFilter(event.target.value)}>{['All evidence', 'Linked', 'Unlinked', 'Expired'].map((item) => <option key={item}>{item}</option>)}</select></label><label>Requirement<select value={evidenceRequirementKey || selectedEvidenceRequirement?.key || ''} onChange={(event) => { setEvidenceRequirementKey(event.target.value); setEvidenceDocumentChoice(''); setEvidenceDocumentId(''); }}><option value="">Select requirement</option>{requirements.map((item) => <option key={item.key} value={item.key}>{recordLabel(item.record)}</option>)}</select></label></div>
          {evidenceError && <p className="compliance-feedback is-error" role="alert">{evidenceError}</p>}{evidenceMessage && <p className="compliance-feedback" role="status">{evidenceMessage}</p>}
          <div className="compliance-evidence-grid"><div className="compliance-table-wrap"><table className="compliance-table"><thead><tr><th>Document</th><th>Category</th><th>Expiry</th><th>Link status</th><th>Open</th></tr></thead><tbody>{filteredEvidence.map((document) => { const linked = requirements.filter((item) => evidenceIds(item.record).includes(String(document.id))); const url = document.previewUrl || document.downloadUrl; return <tr key={document.id}><td>{document.name || document.title || 'Untitled document'}<small>{document.reference || document.description || ''}</small></td><td>{document.category || 'Not recorded'}</td><td>{formatDate(document.expiresAt || document.expiryDate || document.validUntil)}</td><td>{documentExpiryStatus(document)}{linked.length ? <small>Linked to {linked.map((item) => recordLabel(item.record)).join(', ')}</small> : <small>Not linked to a requirement</small>}</td><td>{safeDocumentUrl(url) ? <a className="compliance-inline-link" href={url} target="_blank" rel="noreferrer">Open</a> : <Link className="compliance-inline-link" to="/documents">Documents</Link>}</td></tr>; })}{!filteredEvidence.length && <tr><td colSpan="5"><p className="compliance-empty">{allDocuments.length ? 'No documents match this evidence filter.' : 'No project documents are available in the existing project document resource.'}</p></td></tr>}</tbody></table></div>
            <aside className="compliance-detail-panel"><div className="compliance-detail-heading"><div><span>Link evidence</span><h4>{selectedEvidenceRequirement ? recordLabel(selectedEvidenceRequirement.record) : 'No requirement selected'}</h4></div></div>{selectedEvidenceRequirement ? <><p>Linking adds the selected project document ID to the existing compliance record. It does not copy or upload the file.</p>{allDocuments.length ? <form className="compliance-action-form" onSubmit={(event) => { event.preventDefault(); linkRequirementEvidence(evidenceDocumentChoice || evidenceDocumentId, selectedEvidenceRequirement); }}><label>Project document<select value={evidenceDocumentChoice || evidenceDocumentId} onChange={(event) => { setEvidenceDocumentChoice(event.target.value); setEvidenceDocumentId(event.target.value); }}><option value="">Select a document</option>{allDocuments.map((document) => <option key={document.id} value={String(document.id)}>{document.name || document.title || `Document ${document.id}`}</option>)}</select></label><button className="compliance-primary-button" type="submit" disabled={!(evidenceDocumentChoice || evidenceDocumentId)}><Link2 size={13} /> Link document</button></form> : <p className="compliance-empty">Add the evidence in the project’s existing Documents module first. <Link to="/documents">Open Documents</Link></p>}</> : <p className="compliance-empty">Add a compliance record in Requirements before linking evidence.</p>}</aside></div>
          <p className="compliance-data-note">A document is marked “missing” only if the saved requirement explicitly sets <code>evidenceRequired</code>. Otherwise, an unlinked document or an unlinked requirement is shown without assuming evidence is required.</p>
        </section>
      )}
    </section>
  );
}

function DocumentLink({ document }) {
  const url = document.previewUrl || document.downloadUrl;
  const label = document.name || document.title || `Document ${document.id}`;
  return safeDocumentUrl(url)
    ? <a className="compliance-inline-link" href={url} target="_blank" rel="noreferrer">{label}</a>
    : <Link className="compliance-inline-link" to="/documents">{label}</Link>;
}

function StatusPill({ status }) {
  const normalized = String(status || 'Not recorded');
  return <span className={`compliance-status is-${normalized.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>{normalized}</span>;
}

export default ComplianceReportingWorkspace;
