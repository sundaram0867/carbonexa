import { useMemo, useState } from 'react';
import { BadgeCheck, Download, FileCheck2, FileText, ShieldAlert } from 'lucide-react';
import { reportTemplates, reportingPeriods } from '../data/intelligenceMockData';
import { buildRegulatoryReport, downloadReport } from '../services/regulatoryReportService';
import { normalizeEnvironmentalThresholds } from '../services/environmentalMonitoringService';
import useActiveRole from '../hooks/useActiveRole';
import { runRoleFunction } from '../services/roleFunctionRegistry';
import './RegulatoryExportPanel.css';

const auditStorageKey = 'carbonexa-regulatory-audit-log';

function RegulatoryExportPanel({
  dataset,
  datasetOptions = [],
  onDatasetChange,
  selectedSector,
  onSelectSector,
  role,
  simulation,
  environmentalThresholds,
}) {
  const [templateId, setTemplateId] = useState(reportTemplates[0].id);
  const [period, setPeriod] = useState(reportingPeriods[0]);
  const [report, setReport] = useState(null);
  const [auditState, setAuditState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(auditStorageKey) || '[]');
      return Array.isArray(saved)
        ? { entries: saved.slice(0, 5), error: '' }
        : { entries: [], error: 'Saved audit history has an invalid format.' };
    } catch {
      return { entries: [], error: 'Audit history could not be read from this browser.' };
    }
  });
  const [error, setError] = useState('');
  const { activeRole, canAccess, hasFunction } = useActiveRole(role);
  const template = reportTemplates.find((item) => item.id === templateId);
  const canGenerate = canAccess('reports', 'write');
  const canExport = canAccess('reports', 'read');
  const canSignOff = canAccess('reports', 'full') || hasFunction('approveRegulatoryReport');
  const canReviewEvidence = canAccess('reports', 'full') || hasFunction('buildSafetyReportDraft') || hasFunction('approveRegulatoryReport');

  const currentReport = useMemo(() => (
    report && report.datasetId === dataset.id
      && report.fields.block === dataset.name
      && report.sectorId === (selectedSector?.id || '')
      && report.fields.sector === (selectedSector?.properties.name || 'All sectors')
      && report.fields.period === period
      && report.actorRole === role
      && JSON.stringify(report.environmentalThresholds) === JSON.stringify(normalizeEnvironmentalThresholds(environmentalThresholds))
      && JSON.stringify(report.simulation) === JSON.stringify(simulation || null)
      ? report
      : null
  ), [dataset, environmentalThresholds, period, report, role, selectedSector, simulation]);

  const writeAuditEntry = (action, details) => {
    const entry = {
      action,
      actorRole: role,
      details,
      timestamp: new Date().toISOString(),
    };
    try {
      const saved = JSON.parse(localStorage.getItem(auditStorageKey) || '[]');
      const entries = Array.isArray(saved) ? [entry, ...saved].slice(0, 50) : [entry];
      localStorage.setItem(auditStorageKey, JSON.stringify(entries));
      setAuditState({ entries: entries.slice(0, 5), error: '' });
      setError('');
      return true;
    } catch {
      setError('The audit log could not be saved in this browser. The report remains a sample and the audit action was not recorded.');
      return false;
    }
  };

  const generate = () => {
    if (!canGenerate) return;
    const draftFn = hasFunction('buildSafetyReportDraft')
      ? 'buildSafetyReportDraft'
      : hasFunction('submitReportForReview')
        ? 'submitReportForReview'
        : null;
    if (draftFn) {
      runRoleFunction(activeRole.id, draftFn, {
        reportId: `${dataset.id}-${period}`,
        filters: { templateId, period, sectorId: selectedSector?.id || '' },
      });
    }
    const generated = buildRegulatoryReport(
      dataset,
      templateId,
      period,
      simulation,
      selectedSector,
      role,
      environmentalThresholds,
    );
    setReport(generated);
    writeAuditEntry('validation-and-report-generation', `${generated.title} · ${dataset.name} · ${period}`);
  };

  const exportReport = (format) => {
    if (!currentReport || !canExport) return;
    const exportFn = hasFunction('exportApprovedReport')
      ? 'exportApprovedReport'
      : hasFunction('exportEnvComplianceReport')
        ? 'exportEnvComplianceReport'
        : hasFunction('exportScheduleDraft')
          ? 'exportScheduleDraft'
          : null;
    if (exportFn) {
      runRoleFunction(activeRole.id, exportFn, {
        reportId: currentReport.id || `${dataset.id}-${period}`,
        scheduleId: `${dataset.id}-${period}`,
        period,
        format,
      });
    }
    try {
      downloadReport(currentReport, format);
      writeAuditEntry(`export-${format}`, `${currentReport.title} · ${dataset.name} · ${period}`);
    } catch (exportError) {
      setError(exportError.message || 'The report export could not be created.');
    }
  };

  const reviewEvidence = (evidenceId) => {
    if (!currentReport || !canReviewEvidence) return;
    const reviewedAt = new Date().toISOString();
    const evidence = currentReport.evidence.map((item) => (
      item.id === evidenceId ? { ...item, reviewedAt } : item
    ));
    const entry = {
      action: 'evidence-reviewed',
      actorRole: role,
      timestamp: reviewedAt,
      details: `Evidence reviewed for ${currentReport.title}. Demo review only.`,
    };
    setReport({
      ...currentReport,
      evidence,
      auditTrail: [entry, ...currentReport.auditTrail],
    });
    writeAuditEntry(entry.action, entry.details);
  };

  const signOff = () => {
    if (
      !currentReport
      || !canSignOff
      || !currentReport.evidence.every((item) => item.reviewedAt)
    ) return;
    if (hasFunction('approveRegulatoryReport')) {
      runRoleFunction(activeRole.id, 'approveRegulatoryReport', {
        reportId: currentReport.id || `${dataset.id}-${period}`,
        notes: `Demo sign-off for ${currentReport.title}`,
        approvedBy: activeRole.id,
      });
    }
    const signedReport = {
      ...currentReport,
      auditTrail: [{
        action: 'compliance-sign-off',
        actorRole: activeRole.id,
        timestamp: new Date().toISOString(),
        details: `Demo sign-off recorded by ${activeRole.id}. This is not a legally binding signature.`,
      }, ...currentReport.auditTrail],
    };
    setReport(signedReport);
    writeAuditEntry('compliance-sign-off', `${signedReport.title} · ${dataset.name} · demo only`);
  };

  return (
    <section className="intelligence-card regulatory-panel" aria-labelledby="regulatory-panel-title">
      <header className="intelligence-card-heading">
        <div>
          <span className="intelligence-eyebrow"><FileCheck2 size={14} /> REGULATORY & ESG EXPORTS</span>
          <h2 id="regulatory-panel-title">Build a report package</h2>
          <p>Run data-quality and threshold checks before downloading a demo export.</p>
        </div>
        <span className="regulatory-disclaimer">Demo only · not a statutory filing</span>
      </header>

      <div className="regulatory-controls">
        {datasetOptions.length > 0 && onDatasetChange && (
          <label>
            Mining block
            <select value={dataset.id} onChange={(event) => {
              onDatasetChange(event.target.value);
              setReport(null);
            }}>
              {datasetOptions.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>
        )}
        <label>
          Report template
          <select value={templateId} onChange={(event) => {
            setTemplateId(event.target.value);
            setReport(null);
          }}>
            {reportTemplates.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label>
          Reporting period
          <select value={period} onChange={(event) => {
            setPeriod(event.target.value);
            setReport(null);
          }}>
            {reportingPeriods.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>
          Sector
          <select
            value={selectedSector?.id || ''}
            onChange={(event) => onSelectSector?.(event.target.value)}
          >
            {dataset.geojson.features.map((feature) => (
              <option value={feature.id} key={feature.id}>{feature.properties.name}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="regulatory-template-note">
        <strong>{template.framework}</strong>
        <p>{template.description}</p>
      </div>
      {canGenerate ? (
        <button type="button" className="regulatory-generate-button" onClick={generate}>
          <FileText size={16} /> Validate data &amp; generate report
        </button>
      ) : (
        <p className="intelligence-alert notice">Report validation and export are available to operational managers and compliance officers.</p>
      )}

      {error && <p className="intelligence-alert error" role="alert">{error}</p>}
      {report && !currentReport && (
        <p className="intelligence-alert notice" role="status">The selected block, sector, period, or simulation changed. Regenerate the report to refresh its values and validation.</p>
      )}
      {currentReport && (
        <div className="regulatory-report-preview">
          <div className="regulatory-report-title">
            <div>
              <span className="intelligence-eyebrow">VALIDATION COMPLETE</span>
              <h3>{currentReport.title}</h3>
              <p>{currentReport.fields.block} · {currentReport.fields.sector} · {currentReport.fields.period}</p>
            </div>
            <span className={currentReport.warnings.length ? 'regulatory-warning-count has-warnings' : 'regulatory-warning-count'}>
              {currentReport.warnings.length ? <ShieldAlert size={15} /> : <BadgeCheck size={15} />}
              {currentReport.warnings.length} warning{currentReport.warnings.length === 1 ? '' : 's'}
            </span>
          </div>

          {currentReport.warnings.length > 0 && (
            <div className="regulatory-warnings" role="status">
              <strong>Review these validation findings before relying on the export:</strong>
              <ul>{currentReport.warnings.map((warning, index) => <li key={`${warning.field}-${index}`}>{warning.message}</li>)}</ul>
            </div>
          )}

          <dl className="regulatory-report-data">
            {Object.entries(currentReport.sections).map(([field, value]) => (
              <div key={field}><dt>{field.replace(/([A-Z])/g, ' $1')}</dt><dd>{value}</dd></div>
            ))}
          </dl>
          <section className="regulatory-evidence" aria-labelledby="regulatory-evidence-title">
            <header>
              <div>
                <strong id="regulatory-evidence-title">Evidence traceability</strong>
                <p>Source links refer to synthetic records in the demo data file, not live systems or source documents.</p>
              </div>
              <small>{currentReport.evidence.filter((item) => item.reviewedAt).length}/{currentReport.evidence.length} reviewed</small>
            </header>
            <ul>
              {currentReport.evidence.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.statement}</strong>
                    <span>{item.sourceType} · {item.sourceLabel}</span>
                    <small>{item.sourceReference} · {item.confidence} · {item.validationStatus}</small>
                    {item.reviewedAt && <small>Reviewed {new Date(item.reviewedAt).toLocaleString()}</small>}
                  </div>
                  {canReviewEvidence && (
                    <button
                      type="button"
                      onClick={() => reviewEvidence(item.id)}
                      disabled={Boolean(item.reviewedAt)}
                    >
                      <BadgeCheck size={13} /> {item.reviewedAt ? 'Reviewed' : 'Mark reviewed'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <div className="regulatory-provenance">
            <strong>Source &amp; provenance</strong>
            <p>{currentReport.provenance}</p>
            <small>Generated {new Date(currentReport.generatedAt).toLocaleString()}</small>
          </div>
          {currentReport.auditTrail.some((entry) => entry.action === 'compliance-sign-off') && (
            <p className="regulatory-signed-note"><BadgeCheck size={14} /> Demo sign-off recorded. Not a legally binding signature.</p>
          )}
          <div className="regulatory-export-actions">
            {canExport && (
              <>
                <button type="button" onClick={() => exportReport('csv')}><Download size={14} /> CSV</button>
                <button type="button" onClick={() => exportReport('json')}><Download size={14} /> JSON</button>
                <button type="button" onClick={() => exportReport('print')}><FileText size={14} /> Print / PDF</button>
              </>
            )}
            {canSignOff && (
              <button
                type="button"
                onClick={signOff}
                disabled={
                  currentReport.auditTrail.some((entry) => entry.action === 'compliance-sign-off')
                  || !currentReport.evidence.every((item) => item.reviewedAt)
                }
                title={!currentReport.evidence.every((item) => item.reviewedAt) ? 'Review all evidence before recording the demo sign-off.' : undefined}
              >
                <BadgeCheck size={14} /> Sign off
              </button>
            )}
          </div>
        </div>
      )}

      <div className="regulatory-audit-log">
        <strong><ShieldAlert size={14} /> Recent audit trail</strong>
        {auditState.error && <p role="alert">{auditState.error}</p>}
        {auditState.entries.length ? (
          <ul>{auditState.entries.map((entry, index) => (
            <li key={`${entry.timestamp}-${index}`}>
              <span>{entry.action.replaceAll('-', ' ')}</span>
              <small>{entry.details} · {new Date(entry.timestamp).toLocaleString()}</small>
            </li>
          ))}</ul>
        ) : <p>No export actions recorded in this browser yet.</p>}
      </div>
    </section>
  );
}

export default RegulatoryExportPanel;