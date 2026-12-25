import {
  evaluateEnvironmentalAlerts,
  normalizeEnvironmentalThresholds,
} from './environmentalMonitoringService.js';
import { quoteCsvCell } from '../utils/csvExport.js';

const formatTimestamp = (date) => date.toISOString();

const findEnvironmentalReading = (dataset, parameter, sector) => (
  (dataset.environmentalReadings || []).find((reading) => (
    reading.parameter === parameter && (!sector || reading.sectorId === sector.id)
  ))
);

export function buildRegulatoryReport(
  dataset,
  templateId,
  period,
  simulation,
  sector,
  role = 'demo-user',
  thresholds,
) {
  const { metrics } = dataset;
  const activeAlerts = evaluateEnvironmentalAlerts(dataset, thresholds)
    .filter((alert) => !sector || alert.sectorId === sector.id);
  const environmentalValue = (parameter, fallback) => {
    const reading = findEnvironmentalReading(dataset, parameter, sector);
    if (reading) return `${reading.value} ${reading.unit}`;
    return fallback ?? 'Not available for this sample block';
  };
  const fields = { block: dataset.name, sector: sector?.properties.name || 'All sectors', mineral: dataset.mineral, period };
  const baseProduction = sector?.properties.production ?? metrics.productionTonnes;
  const baseDispatch = sector?.properties.dispatch ?? metrics.dispatchTonnes;
  const sectorRatio = sector
    ? sector.properties.production / dataset.geojson.features.reduce((sum, item) => sum + item.properties.production, 0)
    : 1;
  let title;
  let sections;

  if (templateId === 'mcdr-production') {
    title = 'Statutory & Production Summary';
    sections = {
      productionTonnes: simulation?.productionTonnes ?? baseProduction,
      dispatchTonnes: simulation?.dispatchTonnes ?? baseDispatch,
      closingStockTonnes: metrics.closingStockTonnes,
      mineralConservationNote: 'Illustrative stock reconciliation; confirm against signed weighbridge and statutory records.',
    };
  } else if (templateId === 'star-rating') {
    title = 'Sustainability & Star Rating Readiness';
    sections = {
      landReclamationPercent: metrics.reclamationPercent,
      safeguardsComplete: `${metrics.safeguardsComplete}/${metrics.safeguardsTotal}`,
      communityPrograms: metrics.communityPrograms,
      safetyIncidents: metrics.safetyIncidents,
    };
  } else {
    title = 'Carbon & Environmental Compliance';
    sections = {
      scope1Tonnes: simulation?.scope1Tonnes ?? Math.round(metrics.scope1Tonnes * sectorRatio),
      scope2Tonnes: simulation?.scope2Tonnes ?? Math.round(metrics.scope2Tonnes * sectorRatio),
      pm25: environmentalValue('pm25', `${metrics.air.pm25} ${metrics.air.unit}`),
      pm10: environmentalValue('pm10', `${metrics.air.pm10} ${metrics.air.unit}`),
      so2: environmentalValue('so2'),
      no2: environmentalValue('no2'),
      waterTurbidity: environmentalValue('waterTurbidity', `${metrics.water.turbidity} ${metrics.water.unit}`),
      noise: `${metrics.noise.db} ${metrics.noise.unit}`,
      sectorDustIndex: sector?.properties.dust ?? 'Block average not available',
      sectorEmissionIndex: sector?.properties.emissions ?? 'Block average not available',
      anomalyCount: dataset.geojson.features.filter((item) => item.properties.anomaly).length,
      activeEnvironmentalAlertCount: activeAlerts.length,
    };
  }

  const warnings = [];
  Object.entries(metrics.dataQuality).forEach(([field, verified]) => {
    if (!verified) warnings.push({ type: 'missing-or-unverified', field, message: `${field} data is missing or not verified for this sample block.` });
  });
  Object.entries(sections).forEach(([field, value]) => {
    if (typeof value === 'string' && /^(Not available|Block average not available)/.test(value)) {
      warnings.push({ type: 'missing-or-unverified', field, message: `${field} has no available sample value for the selected block or sector.` });
    }
  });
  if (sector) {
    const borehole = dataset.boreholes.find((item) => item.sectorId === sector.id);
    if (borehole && !borehole.verified) warnings.push({ type: 'missing-or-unverified', field: borehole.name, message: `${borehole.name} contains an unverified sample borehole reading.` });
    if (sector.properties.dust > sector.properties.dustLimit) warnings.push({ type: 'threshold', field: 'Sector dust', message: `${sector.properties.name} dust index (${sector.properties.dust}) exceeds its illustrative limit (${sector.properties.dustLimit}).` });
    if (sector.properties.emissions > sector.properties.emissionsLimit) warnings.push({ type: 'threshold', field: 'Sector emissions', message: `${sector.properties.name} emissions index (${sector.properties.emissions}) exceeds its illustrative limit (${sector.properties.emissionsLimit}).` });
  }
  activeAlerts.forEach((alert) => warnings.push({
    type: 'threshold',
    field: alert.parameterLabel,
    message: `${alert.parameterLabel} sample (${alert.value} ${alert.unit}) at ${alert.sectorName} exceeds the configured demo limit (${alert.threshold} ${alert.thresholdUnit}).`,
  }));
  if (metrics.noise.db > metrics.noise.limit) warnings.push({ type: 'threshold', field: 'Noise', message: `Noise sample (${metrics.noise.db} ${metrics.noise.unit}) exceeds the illustrative dataset limit (${metrics.noise.limit} ${metrics.noise.unit}).` });

  const qualityFieldByReportField = {
    productionTonnes: 'production',
    dispatchTonnes: 'dispatch',
    closingStockTonnes: 'stock',
    scope1Tonnes: 'emissions',
    scope2Tonnes: 'emissions',
    landReclamationPercent: 'safeguards',
    safeguardsComplete: 'safeguards',
  };
  const environmentalParameterByReportField = {
    pm25: 'pm25',
    pm10: 'pm10',
    so2: 'so2',
    no2: 'no2',
    waterTurbidity: 'waterTurbidity',
  };
  const sectorReportFields = new Set([
    'productionTonnes',
    'dispatchTonnes',
    'sectorDustIndex',
    'sectorEmissionIndex',
  ]);
  const datasetCollectionFields = new Set(['anomalyCount', 'activeEnvironmentalAlertCount']);
  const simulationFields = new Set(['productionTonnes', 'dispatchTonnes', 'scope1Tonnes', 'scope2Tonnes']);
  const evidence = Object.entries(sections).map(([field, value]) => {
    const reading = environmentalParameterByReportField[field]
      ? findEnvironmentalReading(dataset, environmentalParameterByReportField[field], sector)
      : null;
    const isSimulationField = !reading && simulation && simulationFields.has(field);
    const isSectorField = !reading && !isSimulationField && sector && sectorReportFields.has(field);
    const sourceId = reading?.id || (isSimulationField ? `${dataset.id}-simulation` : isSectorField ? sector.id : dataset.id);
    const sourceType = reading
      ? 'Environmental telemetry'
      : isSimulationField
        ? 'Simulation calculation'
        : isSectorField
        ? 'GeoJSON / sector record'
        : datasetCollectionFields.has(field)
          ? 'Dataset feature / telemetry collection'
          : 'Block metrics';
    const sourceLabel = reading
      ? `${reading.parameter.toUpperCase()} reading · ${reading.sectorId}`
      : isSimulationField
        ? `Illustrative scenario output · ${dataset.name}`
        : isSectorField
        ? `Sector record · ${sector.properties.name}`
        : datasetCollectionFields.has(field)
          ? `Synthetic dataset records · ${dataset.name}`
          : `Dataset metrics · ${dataset.name}`;
    const sourceReference = isSimulationField
      ? 'src/pages/Intelligence.jsx#simulation'
      : `src/data/miningIntelligenceData.js#${sourceId}`;
    const qualityField = qualityFieldByReportField[field];
    const verified = reading
      ? reading.verified
      : !isSimulationField && qualityField ? metrics.dataQuality[qualityField] : false;
    return {
      id: `${field}:${sourceId}`,
      statement: `${field.replace(/([A-Z])/g, ' $1')}: ${value}`,
      sourceType,
      sourceId,
      sourceLabel,
      sourceReference,
      confidence: verified ? 'Sample record marked verified' : 'Review required',
      validationStatus: verified ? 'Source record marked verified' : 'Source unverified or verification unavailable',
      reviewedAt: null,
    };
  });

  return {
    title,
    templateId,
    datasetId: dataset.id,
    sectorId: sector?.id || '',
    actorRole: role,
    framework: 'Demonstration alignment only — verify current IBM/MCDR and applicable environmental filing requirements before submission.',
    fields,
    sections,
    simulation: simulation || null,
    warnings,
    evidence,
    environmentalThresholds: normalizeEnvironmentalThresholds(thresholds),
    generatedAt: formatTimestamp(new Date()),
    provenance: `${dataset.provenance}. Period and figures are sample-only, not statutory submissions. Evidence references point to this demo dataset, not source PDFs or live systems.`,
    auditTrail: [{
      action: 'report-generated',
      actorRole: role,
      timestamp: formatTimestamp(new Date()),
      details: `${title} generated for ${dataset.name} (${period}).`,
    }],
  };
}

export function downloadReport(report, format) {
  const filename = `carbonexa-${report.templateId}-${new Date().toISOString().slice(0, 10)}`;
  if (format === 'print') {
    const printWindow = window.open('', '_blank');
    if (!printWindow) throw new Error('The printable report window was blocked. Allow pop-ups and try again.');
    printWindow.opener = null;
    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]);
    const reportValues = {
      ...report.fields,
      ...report.sections,
      ...Object.fromEntries(Object.entries(report.environmentalThresholds).map(([field, value]) => [`threshold_${field}`, value])),
    };
    const rows = Object.entries(reportValues)
      .map(([key, value]) => `<tr><th>${escapeHtml(key)}</th><td>${escapeHtml(value)}</td></tr>`)
      .join('');
    const warnings = report.warnings.map((warning) => `<li>${escapeHtml(warning.message)}</li>`).join('');
    const evidenceRows = report.evidence.map((item) => `<tr><td>${escapeHtml(item.statement)}</td><td>${escapeHtml(item.sourceLabel)}</td><td>${escapeHtml(item.sourceReference)}</td><td>${escapeHtml(item.confidence)} · ${escapeHtml(item.validationStatus)}</td><td>${escapeHtml(item.reviewedAt || 'Not reviewed')}</td></tr>`).join('');
    const auditRows = report.auditTrail.map((entry) => `<li>${escapeHtml(entry.action)} · ${escapeHtml(entry.actorRole)} · ${escapeHtml(entry.timestamp)} · ${escapeHtml(entry.details)}</li>`).join('');
    printWindow.document.write(`<!doctype html><html><head><title>${escapeHtml(report.title)}</title><style>body{font:14px Arial,sans-serif;color:#17324b;margin:36px}h1{font-size:22px}table{border-collapse:collapse;width:100%;margin:24px 0}th,td{border:1px solid #dce6ee;padding:9px;text-align:left}th{background:#edf4f3}aside{background:#fff5e7;padding:12px}small{color:#53677a}@media print{button{display:none}}</style></head><body><h1>${escapeHtml(report.title)}</h1><p>${escapeHtml(report.framework)}</p><table>${rows}</table><h2>Evidence traceability</h2><table><thead><tr><th>Report value</th><th>Source record</th><th>Dataset reference</th><th>Confidence / validation</th><th>Expert review</th></tr></thead><tbody>${evidenceRows}</tbody></table><aside><strong>Validation warnings (${report.warnings.length})</strong><ul>${warnings || '<li>None detected in the available sample checks.</li>'}</ul></aside><h2>Audit trail</h2><ul>${auditRows}</ul><p><small>Generated ${escapeHtml(report.generatedAt)}<br>${escapeHtml(report.provenance)}</small></p><button onclick="window.print()">Print / Save as PDF</button></body></html>`);
    printWindow.document.close();
    return;
  }

  const content = format === 'csv'
    ? [
      ...Object.entries({
        ...report.fields,
        ...report.sections,
        ...Object.fromEntries(Object.entries(report.environmentalThresholds).map(([field, value]) => [`threshold_${field}`, value])),
        warnings: report.warnings.map((item) => item.message).join(' | '),
        generatedAt: report.generatedAt,
        provenance: report.provenance,
      }),
      ...report.evidence.flatMap((item, index) => [
        [`evidence_${index + 1}_statement`, item.statement],
        [`evidence_${index + 1}_type`, item.sourceType],
        [`evidence_${index + 1}_id`, item.sourceId],
        [`evidence_${index + 1}_source`, item.sourceLabel],
        [`evidence_${index + 1}_reference`, item.sourceReference],
        [`evidence_${index + 1}_confidence`, item.confidence],
        [`evidence_${index + 1}_validation`, item.validationStatus],
        [`evidence_${index + 1}_reviewed_at`, item.reviewedAt || 'Not reviewed'],
      ]),
      ...report.auditTrail.map((entry, index) => [
        `audit_${index + 1}`,
        `${entry.action} · ${entry.actorRole} · ${entry.timestamp} · ${entry.details}`,
      ]),
    ].map(([key, value]) => `${quoteCsvCell(key)},${quoteCsvCell(value)}`).join('\n')
    : JSON.stringify(report, null, 2);
  const mimeType = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8';
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.${format}`;
  link.click();
  URL.revokeObjectURL(url);
}
