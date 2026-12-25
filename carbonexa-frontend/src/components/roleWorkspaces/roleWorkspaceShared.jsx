import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Database,
  Pencil,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { WORK_MAP_ROLE_LABELS } from '../../hooks/useActiveRole';
import { deleteRoleRecord, updateRoleRecord } from '../../services/roleFunctionRegistry';
import { formatTimestamp } from './roleWorkspaceUtils';

export function RoleKpiCard({ icon: Icon, label, value, detail, tone = 'teal' }) {
  return (
    <article className={`role-dashboard-kpi rw-kpi rw-kpi--${tone}`}>
      <span><Icon size={17} aria-hidden="true" /></span>
      <small>{label}</small>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  );
}

export function RoleFeedback({ feedback }) {
  if (!feedback?.message) return null;
  const isError = feedback.tone === 'error';
  return (
    <p className={`rw-feedback${isError ? ' is-error' : ''}`} role={isError ? 'alert' : 'status'}>
      {isError ? <AlertCircle size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
      <span>{feedback.message}</span>
    </p>
  );
}

export function RoleRecordList({ items, emptyMessage, renderItem }) {
  if (!items || items.length === 0) {
    return <p className="rw-empty">{emptyMessage}</p>;
  }
  return (
    <ul className="rw-record-list">
      {items.map((item, idx) => (
        <li key={item.id || `${idx}`}>
          {renderItem(item)}
        </li>
      ))}
    </ul>
  );
}

export function CentralizedAuditFeed({ auditLog, limit = 12, title = 'Centralized cross-role activity feed' }) {
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const uniqueRoles = [...new Set(auditLog.map((entry) => entry.roleId))];
  const filtered = auditLog.filter((entry) => (
    (roleFilter === 'all' || entry.roleId === roleFilter)
    && (statusFilter === 'all' || entry.status === statusFilter)
  )).slice(0, limit);

  return (
    <section className="role-dashboard-card rw-card" aria-label={title}>
      <div className="role-dashboard-card-heading">
        <div>
          <span className="intelligence-eyebrow">CENTRALIZED AUDIT STREAM</span>
          <h2>{title}</h2>
        </div>
        <Clock3 size={18} aria-hidden="true" />
      </div>

      <div className="rw-filter-row">
        <label>
          <span>Department / role</span>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="all">All roles ({auditLog.length})</option>
            {uniqueRoles.map((id) => (
              <option key={id} value={id}>{WORK_MAP_ROLE_LABELS[id]?.shortLabel || id}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Status</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="success">Authorized</option>
            <option value="unauthorized">Blocked</option>
            <option value="error">Errors</option>
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="rw-empty">No matching actions recorded yet. Actions triggered by any role appear here in real time.</p>
      ) : (
        <ul className="rw-audit-list">
          {filtered.map((entry) => (
            <li key={entry.id} className={`rw-audit-item is-${entry.status}`}>
              <div>
                <strong>{entry.fnName}</strong>
                <span>{WORK_MAP_ROLE_LABELS[entry.roleId]?.shortLabel || entry.roleId} · {formatTimestamp(entry.createdAt)}</span>
                <small>{entry.summary}</small>
              </div>
              <em className={`rw-badge rw-badge--${entry.status === 'success' ? 'ok' : entry.status === 'unauthorized' ? 'warn' : 'danger'}`}>
                {entry.status}
              </em>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CentralHubBanner({ activeRoleLabel, activeProject }) {
  return (
    <div className="rw-hub-banner" role="note">
      <ShieldCheck size={16} aria-hidden="true" />
      <span>
        <strong>{activeRoleLabel}</strong> synced to the centralized Project Manager &amp; Mine Manager hub
        {activeProject ? ` · ${activeProject.name}` : ' · All site records'}. Add, edit, or remove entries here — managers see every update live.
      </span>
    </div>
  );
}

const managerStatusTone = (status) => {
  if (status === 'approved') return 'ok';
  if (status === 'reviewed') return 'neutral';
  if (status === 'needs_revision') return 'danger';
  return 'warn';
};

export function EditableRecordList({
  collectionKey,
  items,
  actorRoleId,
  emptyMessage,
  fields,
  getTitle,
  getSubtitle,
  getDetail,
  getBadge,
  onMutated,
}) {
  const [editingId, setEditingId] = useState('');
  const [draft, setDraft] = useState({});

  const startEdit = (item) => {
    const initial = {};
    fields.forEach((field) => {
      initial[field.key] = field.getValue ? field.getValue(item) : (item[field.key] ?? '');
    });
    setDraft(initial);
    setEditingId(item.id);
  };

  const cancelEdit = () => {
    setEditingId('');
    setDraft({});
  };

  const saveEdit = (item) => {
    const patch = {};
    fields.forEach((field) => {
      const raw = draft[field.key];
      patch[field.key] = field.type === 'number'
        ? Number(raw)
        : field.type === 'checkbox'
          ? Boolean(raw)
          : raw;
    });
    const updated = updateRoleRecord(collectionKey, item.id, patch, actorRoleId);
    setEditingId('');
    setDraft({});
    if (updated && onMutated) onMutated('Record updated and synced to Project Manager & Mine Manager.', updated);
  };

  const removeItem = (item) => {
    const ok = deleteRoleRecord(collectionKey, item.id, actorRoleId);
    if (ok && onMutated) onMutated('Record removed from central workspace.', null);
  };

  if (!items || items.length === 0) {
    return <p className="rw-empty">{emptyMessage}</p>;
  }

  return (
    <ul className="rw-record-list">
      {items.map((item) => {
        const isEditing = editingId === item.id;
        const badge = getBadge ? getBadge(item) : null;
        return (
          <li key={item.id} className="rw-editable-item">
            <div className="rw-editable-top">
              <div className="rw-editable-meta">
                <strong>{getTitle(item)}</strong>
                <span>
                  {getSubtitle ? getSubtitle(item) : formatTimestamp(item.createdAt)}
                  {item.updatedAt ? ` · Edited ${formatTimestamp(item.updatedAt)}` : ''}
                </span>
                {getDetail && getDetail(item) && <small>{getDetail(item)}</small>}
              </div>
              <div className="rw-inline-actions">
                {item.managerStatus && (
                  <em className={`rw-badge rw-badge--${managerStatusTone(item.managerStatus)}`}>
                    {item.managerStatus.replace('_', ' ')}
                  </em>
                )}
                {badge && <em className={`rw-badge rw-badge--${badge.tone || 'ok'}`}>{badge.label}</em>}
                {!isEditing && (
                  <button type="button" className="rw-icon-btn" onClick={() => startEdit(item)}>
                    <Pencil size={12} aria-hidden="true" /> Edit
                  </button>
                )}
                <button type="button" className="rw-icon-btn rw-icon-btn--danger" onClick={() => removeItem(item)}>
                  <Trash2 size={12} aria-hidden="true" /> Delete
                </button>
              </div>
            </div>

            {item.managerNote && (
              <p className="rw-manager-note">
                <strong>Manager note:</strong> {item.managerNote}
              </p>
            )}

            {isEditing && (
              <form
                className="rw-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveEdit(item);
                }}
              >
                <div className="rw-form-row">
                  {fields.map((field) => (
                    field.type === 'checkbox' ? (
                      <label key={field.key} className="rw-check-row">
                        <input
                          type="checkbox"
                          checked={Boolean(draft[field.key])}
                          onChange={(e) => setDraft((d) => ({ ...d, [field.key]: e.target.checked }))}
                        />
                        {field.label}
                      </label>
                    ) : field.type === 'select' ? (
                      <label key={field.key}>
                        {field.label}
                        <select
                          value={draft[field.key] ?? ''}
                          onChange={(e) => setDraft((d) => ({ ...d, [field.key]: e.target.value }))}
                        >
                          {field.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </label>
                    ) : field.type === 'textarea' ? (
                      <label key={field.key}>
                        {field.label}
                        <textarea
                          value={draft[field.key] ?? ''}
                          onChange={(e) => setDraft((d) => ({ ...d, [field.key]: e.target.value }))}
                        />
                      </label>
                    ) : (
                      <label key={field.key}>
                        {field.label}
                        <input
                          type={field.type || 'text'}
                          step={field.step}
                          min={field.min}
                          value={draft[field.key] ?? ''}
                          onChange={(e) => setDraft((d) => ({ ...d, [field.key]: e.target.value }))}
                        />
                      </label>
                    )
                  ))}
                </div>
                <div className="rw-inline-actions">
                  <button type="submit" className="rw-btn rw-btn--primary">
                    <Save size={13} aria-hidden="true" /> Save changes
                  </button>
                  <button type="button" className="rw-btn" onClick={cancelEdit}>
                    <X size={13} aria-hidden="true" /> Cancel
                  </button>
                </div>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const buildUnifiedRecords = (state) => {
  const rows = [];
  const pushAll = (collectionKey, department, sourceRole, list, mapper) => {
    (Array.isArray(list) ? list : []).forEach((item) => {
      const meta = mapper(item);
      rows.push({
        collectionKey,
        department,
        sourceRole,
        id: item.id,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        managerStatus: item.managerStatus || 'pending',
        managerNote: item.managerNote || '',
        ...meta,
      });
    });
  };

  pushAll('oreBodyLayers', 'Geology', 'Geologist', state.oreBodyLayers, (i) => ({
    title: i.name || 'Ore-body layer',
    subtitle: i.feature?.properties?.note || 'Saved geological layer',
    detail: i.status || 'saved_locally',
  }));
  pushAll('assayCoreUploads', 'Geology', 'Geologist', state.assayCoreUploads, (i) => ({
    title: `${i.drillholeId || 'DH'} · ${i.file?.name || 'Core PDF'}`,
    subtitle: i.notes || `Size: ${i.file?.size || 0} bytes`,
    detail: i.ocrStatus || 'queued_locally',
  }));
  pushAll('surveyBoundaries', 'Survey & Drone', 'Mine Surveyor', state.surveyBoundaries, (i) => ({
    title: `${i.file?.name || 'Boundary'} (${String(i.format || '').toUpperCase()})`,
    subtitle: `CRS: ${i.crs || 'WGS84'} · ${i.valid ? 'Validated' : 'Needs review'}`,
    detail: i.notes || '',
  }));
  pushAll('droneFlightMetadata', 'Survey & Drone', 'Mine Surveyor', state.droneFlightMetadata, (i) => ({
    title: `Flight ${i.flightCode || ''}`,
    subtitle: `Pilot: ${i.pilot || 'Unassigned'} · Alt: ${i.altitudeM} m · GSD: ${i.gsdCm} cm/px`,
    detail: i.notes || `Area: ${i.areaSqKm || 0} km²`,
  }));
  pushAll('pitBenchGeometry', 'Mine Design', 'Mining Engineer', state.pitBenchGeometry, (i) => ({
    title: `Bench ${i.benchId || ''} (RL ${i.elevationM} m)`,
    subtitle: `Height ${i.benchHeightM} m · Face ${i.faceAngleDeg}° · Berm ${i.bermWidthM} m`,
    detail: i.notes || '',
  }));
  pushAll('blastDesignSheets', 'Drill & Blast', 'Drill & Blast Engineer', state.blastDesignSheets, (i) => ({
    title: `${i.patternId || 'BP'} · ${i.file?.name || 'Design sheet'}`,
    subtitle: i.notes || 'Blast design sheet queued',
    detail: i.status || '',
  }));
  pushAll('blastSafetyChecklists', 'Drill & Blast', 'Drill & Blast Engineer', state.blastSafetyChecklists, (i) => ({
    title: `Blast Checklist · ${i.patternId || 'BP'}`,
    subtitle: `Exclusion: ${i.exclusionVerified ? 'Verified' : 'Pending'} · Clearance: ${i.clearanceConfirmed ? 'Confirmed' : 'Pending'}`,
    detail: i.notes || '',
  }));
  pushAll('geotechInspections', 'Geotechnical', 'Geotechnical Engineer', state.geotechInspections, (i) => ({
    title: `${i.sector || 'Sector'} · ${i.file?.name || 'Inspection'}`,
    subtitle: i.notes || 'Geotechnical inspection report',
    detail: i.status || '',
  }));
  pushAll('acknowledgedSlopeAlerts', 'Geotechnical', 'Geotechnical Engineer', state.acknowledgedSlopeAlerts, (i) => ({
    title: `Slope Alert ${i.alertId || ''}`,
    subtitle: i.note || 'Acknowledged by geotechnical team',
    detail: i.acknowledgedAt ? `Acked ${formatTimestamp(i.acknowledgedAt)}` : '',
  }));
  pushAll('labAssayBatches', 'Metallurgy', 'Metallurgist', state.labAssayBatches, (i) => ({
    title: `Lab Batch ${i.batchId || ''}`,
    subtitle: `${i.fileCount || 0} file(s) attached`,
    detail: i.notes || '',
  }));
  pushAll('maintenanceManuals', 'Maintenance', 'M&E Engineer', state.maintenanceManuals, (i) => ({
    title: `Manual · ${i.assetId || ''} (${i.file?.name || 'file'})`,
    subtitle: i.notes || 'Indexed locally',
    detail: i.status || '',
  }));
  pushAll('equipmentDowntime', 'Maintenance', 'M&E Engineer', state.equipmentDowntime, (i) => ({
    title: `Downtime · ${i.assetId || ''} (${i.minutes || 0} min)`,
    subtitle: i.reason || 'Unplanned maintenance',
    detail: i.notes || '',
  }));
  pushAll('incidentLogs', 'Health & Safety', 'H&S Manager', state.incidentLogs, (i) => ({
    title: `[${String(i.severity || 'low').toUpperCase()}] ${i.title || 'Incident'}`,
    subtitle: `Location: ${i.location || 'Site-wide'}`,
    detail: i.description || '',
  }));
  pushAll('safetyAuditDocs', 'Health & Safety', 'H&S Manager', state.safetyAuditDocs, (i) => ({
    title: `Safety Audit ${i.auditPeriod || ''} · ${i.file?.name || 'file'}`,
    subtitle: i.notes || 'Statutory audit document',
    detail: i.status || '',
  }));
  pushAll('safetyReportDrafts', 'Health & Safety', 'H&S Manager', state.safetyReportDrafts, (i) => ({
    title: `Safety Report Draft (${i.id})`,
    subtitle: i.summary || 'Draft assembled',
    detail: i.notes || '',
  }));
  pushAll('handwrittenShiftLogs', 'Field Logs', 'Underground Supervisor', state.handwrittenShiftLogs, (i) => ({
    title: `Shift Log ${i.levelCode || ''} · ${i.file?.name || 'scan'}`,
    subtitle: i.notes || 'Handwritten underground log',
    detail: i.ocrStatus || '',
  }));
  pushAll('submittedReports', 'Reports', 'Mine Manager', state.submittedReports, (i) => ({
    title: `${i.title || i.reportId}`,
    subtitle: `Report ID: ${i.reportId || ''}`,
    detail: i.notes || '',
  }));
  pushAll('approvedReports', 'Reports', 'General Manager', state.approvedReports, (i) => ({
    title: `Approved · ${i.reportId || ''}`,
    subtitle: `Approved by: ${i.approvedBy || 'GM'}`,
    detail: i.notes || '',
  }));

  return rows.sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
};

export function CentralDataRegister({ state, actorRoleId, title = 'Centralized cross-department data register' }) {
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState({});
  const [statusDrafts, setStatusDrafts] = useState({});
  const [feedback, setFeedback] = useState(null);

  const allRecords = useMemo(() => buildUnifiedRecords(state), [state]);
  const departments = ['All', ...new Set(allRecords.map((r) => r.department))];

  const filtered = allRecords.filter((rec) => {
    const matchesDept = departmentFilter === 'All' || rec.department === departmentFilter;
    const haystack = `${rec.title} ${rec.subtitle} ${rec.detail} ${rec.department} ${rec.sourceRole} ${rec.managerNote}`.toLowerCase();
    const matchesQuery = !query.trim() || haystack.includes(query.trim().toLowerCase());
    return matchesDept && matchesQuery;
  });

  const saveReview = (rec) => {
    const key = `${rec.collectionKey}:${rec.id}`;
    const nextNote = noteDrafts[key] !== undefined ? noteDrafts[key] : rec.managerNote;
    const nextStatus = statusDrafts[key] !== undefined ? statusDrafts[key] : rec.managerStatus;
    const updated = updateRoleRecord(
      rec.collectionKey,
      rec.id,
      { managerNote: nextNote, managerStatus: nextStatus },
      actorRoleId,
    );
    if (updated) {
      setFeedback({ message: `Saved manager review on "${rec.title}" (${nextStatus.replace('_', ' ')}).`, tone: 'ok' });
    }
  };

  const removeRecord = (rec) => {
    const ok = deleteRoleRecord(rec.collectionKey, rec.id, actorRoleId);
    if (ok) {
      setFeedback({ message: `Deleted "${rec.title}" from central register.`, tone: 'ok' });
    }
  };

  return (
    <section className="role-dashboard-card rw-card" aria-label={title}>
      <div className="role-dashboard-card-heading">
        <div>
          <span className="intelligence-eyebrow">LIVE CENTRAL DATA SYNC</span>
          <h2>{title} ({allRecords.length})</h2>
        </div>
        <Database size={18} aria-hidden="true" />
      </div>
      <p className="rw-card-subtitle">
        Every record added or edited by geologists, drill &amp; blast engineers, surveyors, geotechnical, metallurgists, M&amp;E, safety, and field crews appears live right here. Review, approve, add notes, or request revisions.
      </p>

      <RoleFeedback feedback={feedback} />

      <div className="rw-tab-strip" role="tablist" aria-label="Filter by department">
        {departments.map((dept) => (
          <button
            key={dept}
            type="button"
            role="tab"
            aria-selected={departmentFilter === dept}
            className={`rw-tab-pill${departmentFilter === dept ? ' is-active' : ''}`}
            onClick={() => setDepartmentFilter(dept)}
          >
            {dept}
          </button>
        ))}
      </div>

      <input
        className="rw-search-input"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search across all roles, files, patterns, benches, alerts, incidents…"
        aria-label="Search centralized department records"
      />

      {filtered.length === 0 ? (
        <p className="rw-empty">
          No submitted records match yet. Switch to any department role (e.g. Geologist or Drill &amp; Blast), add/edit data, and return here to see it live!
        </p>
      ) : (
        <ul className="rw-record-list">
          {filtered.map((rec) => {
            const key = `${rec.collectionKey}:${rec.id}`;
            const currentStatus = statusDrafts[key] !== undefined ? statusDrafts[key] : rec.managerStatus;
            const currentNote = noteDrafts[key] !== undefined ? noteDrafts[key] : rec.managerNote;
            return (
              <li key={key} className="rw-editable-item">
                <div className="rw-editable-top">
                  <div className="rw-editable-meta">
                    <strong>{rec.title}</strong>
                    <span>{rec.department} · {rec.sourceRole} · {formatTimestamp(rec.updatedAt || rec.createdAt)}</span>
                    {rec.subtitle && <small>{rec.subtitle}</small>}
                    {rec.detail && <small>{rec.detail}</small>}
                  </div>
                  <div className="rw-inline-actions">
                    <em className={`rw-badge rw-badge--${managerStatusTone(rec.managerStatus)}`}>
                      {rec.managerStatus.replace('_', ' ')}
                    </em>
                    <button type="button" className="rw-icon-btn rw-icon-btn--danger" onClick={() => removeRecord(rec)}>
                      <Trash2 size={12} aria-hidden="true" /> Delete
                    </button>
                  </div>
                </div>
                <div className="rw-review-box">
                  <div className="rw-review-controls">
                    <input
                      aria-label={`Manager note for ${rec.title}`}
                      value={currentNote}
                      onChange={(e) => setNoteDrafts((d) => ({ ...d, [key]: e.target.value }))}
                      placeholder="Add Project Manager / Mine Manager review note…"
                    />
                    <select
                      aria-label={`Review status for ${rec.title}`}
                      value={currentStatus}
                      onChange={(e) => setStatusDrafts((d) => ({ ...d, [key]: e.target.value }))}
                    >
                      <option value="pending">Pending review</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="approved">Approved</option>
                      <option value="needs_revision">Needs revision</option>
                    </select>
                    <button type="button" className="rw-btn rw-btn--primary" onClick={() => saveReview(rec)}>
                      <Save size={13} aria-hidden="true" /> Save review
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
