export const isoToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const dateOnly = (value) => (typeof value === 'string' ? value.slice(0, 10) : '');

export const parseDate = (value) => {
  const normalized = dateOnly(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;
  const [year, month, day] = normalized.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
};

export const formatDate = (value) => {
  const date = parseDate(value);
  return date ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date) : 'Not recorded';
};

export const recordId = (record, fallback) => String(record.id ?? fallback);
export const nonempty = (value) => value !== undefined && value !== null && value !== '';
export const safeDocumentUrl = (value) => typeof value === 'string'
  && ((value.startsWith('/') && !value.startsWith('//')) || /^https:\/\//i.test(value));
export const recordLabel = (record) => String(record.recordType || record.title || record.reference || 'Project record');
export const isCompleteStatus = (status) => ['submitted', 'approved', 'completed', 'resolved', 'closed'].includes(String(status || '').toLowerCase());

export function obligationStatus(record, today = isoToday()) {
  const raw = String(record.status || '').trim();
  if (isCompleteStatus(raw)) return raw || 'Complete';
  const dueDate = dateOnly(record.validUntil || record.dueDate || record.deadline);
  const due = parseDate(dueDate);
  const current = parseDate(today);
  if (due && dueDate < today) return 'Overdue';
  if (due && current) {
    const days = Math.ceil((due.getTime() - current.getTime()) / 86400000);
    if (days <= 30) return 'Due soon';
  }
  return raw || (due ? 'Current' : 'Status not recorded');
}

export function filterRequirements(requirements, search, requirementFilter) {
  const term = search.trim().toLocaleLowerCase();
  return requirements.filter((item) => {
    const status = obligationStatus(item.record);
    if (requirementFilter !== 'All statuses' && status !== requirementFilter) return false;
    return !term || [recordLabel(item.record), item.record.reference, item.record.notes, item.record.responsiblePerson, item.record.assignee]
      .some((value) => String(value ?? '').toLocaleLowerCase().includes(term));
  });
}

export function evidenceIds(record) {
  const ids = record.evidenceDocumentIds ?? (nonempty(record.evidenceDocumentId) ? [record.evidenceDocumentId] : []);
  return (Array.isArray(ids) ? ids : nonempty(ids) ? [ids] : []).map(String);
}

export function documentExpiryStatus(document, today = isoToday()) {
  const expiry = dateOnly(document.expiresAt || document.expiryDate || document.validUntil);
  const parsedExpiry = parseDate(expiry);
  if (parsedExpiry && expiry < today) return 'Expired';
  if (document.status) return String(document.status);
  if (parsedExpiry) return 'Current';
  return 'Expiry not recorded';
}

export function measurementValues(record) {
  const metrics = [
    ['PM2.5', 'pm25'], ['PM10', 'pm10'], ['pH', 'ph'], ['Turbidity', 'turbidity'],
    ['Dissolved oxygen', 'dissolvedOxygen'], ['Noise', 'noise'], ['Emissions', 'emissions'],
    ['CO₂', 'co2Tonnes'], ['Energy consumption', 'energyConsumption'],
    ['Water consumption', 'waterConsumption'], ['Waste', 'waste'],
  ];
  const savedMetrics = metrics.flatMap(([label, key]) => nonempty(record[key])
    ? [{
      label,
      key,
      value: record[key],
      unit: record[`${key}Unit`] || record.unit || '',
      threshold: record[`${key}Threshold`] ?? record.threshold ?? record.limit,
      thresholdUnit: record[`${key}ThresholdUnit`] || record.thresholdUnit || record[`${key}Unit`] || record.unit || '',
      thresholdDirection: record[`${key}ThresholdDirection`] || record.thresholdDirection || record.limitType || '',
    }]
    : []);
  const parameters = Array.isArray(record.measurements) ? record.measurements : [];
  const savedParameters = parameters.flatMap((measurement, index) => {
    const label = measurement.parameter || measurement.metric || measurement.analyte || measurement.name;
    const value = measurement.measuredValue ?? measurement.reading ?? measurement.value;
    return label && nonempty(value)
      ? [{
        label: String(label),
        key: String(label).toLocaleLowerCase().replace(/[^a-z0-9]+/g, ''),
        value,
        unit: measurement.unit || '',
        threshold: measurement.threshold ?? measurement.limit,
        thresholdUnit: measurement.thresholdUnit || measurement.unit || '',
        thresholdDirection: measurement.thresholdDirection || measurement.limitType || '',
        status: measurement.complianceStatus || measurement.thresholdStatus || measurement.status || '',
        id: `${label}-${index}`,
      }]
      : [];
  });
  const label = record.parameter || record.metric || record.analyte;
  const value = record.measuredValue ?? record.reading ?? record.value;
  const savedReading = label && nonempty(value) ? [{
    label: String(label),
    key: String(label).toLocaleLowerCase().replace(/[^a-z0-9]+/g, ''),
    value,
    unit: record.unit || '',
    threshold: record.threshold ?? record.limit,
    thresholdUnit: record.thresholdUnit || record.unit || '',
    thresholdDirection: record.thresholdDirection || record.limitType || '',
  }] : [];
  return [...savedMetrics, ...savedParameters, ...savedReading];
}

export function environmentalStatus(record, measurements) {
  const statuses = measurements.map((measurement) => String(measurement.status || '').trim()).filter(Boolean);
  const deviationFlag = record.isThresholdDeviation === true || record.thresholdDeviation === true
    || statuses.some((status) => /deviat|exceed|non.?compliance|breach|fail/i.test(status));
  if (deviationFlag) return 'Threshold deviation';

  const explicitStatus = record.complianceStatus || record.thresholdStatus || record.environmentalStatus;
  if (explicitStatus) return String(explicitStatus);
  if (statuses.length) return statuses[0];

  const checks = measurements.flatMap((measurement) => {
    if (!nonempty(measurement.value) || !nonempty(measurement.threshold)) return [];
    const value = Number(measurement.value);
    const threshold = Number(measurement.threshold);
    const direction = String(measurement.thresholdDirection || '').toLowerCase();
    if (!Number.isFinite(value) || !Number.isFinite(threshold)) return [];
    if (/^(max|maximum|upper|at most)$/.test(direction)) return [value > threshold];
    if (/^(min|minimum|lower|at least)$/.test(direction)) return [value < threshold];
    return [];
  });
  if (checks.includes(true)) return 'Threshold deviation';
  if (checks.length && checks.every((deviation) => !deviation)) return 'Within threshold';
  return obligationStatus(record);
}

export function thresholdSummary(record, measurements) {
  const thresholds = measurements.flatMap((measurement) => nonempty(measurement.threshold)
    ? [`${measurement.label}: ${measurement.threshold}${measurement.thresholdUnit ? ` ${measurement.thresholdUnit}` : ''}`]
    : []);
  if (thresholds.length) return thresholds.join(' · ');
  const threshold = record.threshold ?? record.limit;
  return nonempty(threshold)
    ? `${threshold}${record.thresholdUnit || record.unit ? ` ${record.thresholdUnit || record.unit}` : ''}`
    : 'Not recorded';
}

export function deadlineEvents({ requirements, tasks, milestones, safetyRecords }, today = isoToday()) {
  const events = [
    ...requirements.map((item) => ({
      id: `requirement:${item.key}`, date: dateOnly(item.record.validUntil || item.record.dueDate || item.record.deadline),
      type: 'Compliance deadline', title: recordLabel(item.record), status: obligationStatus(item.record, today),
      description: item.record.reference || item.record.notes || '',
    })),
    ...requirements.filter((item) => parseDate(item.record.submittedAt)).map((item) => ({
      id: `submission:${item.key}`, date: dateOnly(item.record.submittedAt), type: 'Compliance submission',
      title: recordLabel(item.record), status: item.record.status || 'Submitted',
      description: item.record.reference || '',
    })),
    ...tasks.map((record, index) => ({
      id: `task:${recordId(record, index)}`, date: dateOnly(record.deadline), type: 'Project task deadline',
      title: record.title || 'Project task', status: record.status || 'Not recorded', description: record.assignee ? `Assigned to ${record.assignee}` : '',
    })),
    ...milestones.map((record, index) => ({
      id: `milestone:${recordId(record, index)}`, date: dateOnly(record.dueDate), type: 'Project milestone',
      title: record.title || 'Project milestone', status: record.status || 'Not recorded', description: record.notes || '',
    })),
    ...safetyRecords.filter((record) => /inspection|audit/i.test(String(record.recordType || ''))).map((record, index) => ({
      id: `inspection:${recordId(record, index)}`, date: dateOnly(record.date), type: 'Inspection / audit',
      title: record.recordType, status: record.status || 'Recorded', description: record.action || '',
      isHistoricalRecord: dateOnly(record.date) < today,
    })),
  ].filter((event) => parseDate(event.date));
  return events.sort((left, right) => left.date.localeCompare(right.date));
}

export function calendarStatus(event, today = isoToday()) {
  if (event.isHistoricalRecord) return event.status || 'Recorded';
  if (isCompleteStatus(event.status)) return event.status;
  if (event.date < today) return 'Overdue';
  const days = Math.ceil((parseDate(event.date).getTime() - parseDate(today).getTime()) / 86400000);
  return days <= 30 ? 'Due soon' : event.status || 'Scheduled';
}

export function filterEvidenceDocuments(documents, requirements, evidenceFilter, today = isoToday()) {
  return documents.filter((document) => {
    const linked = requirements.some((item) => evidenceIds(item.record).includes(String(document.id)));
    const status = documentExpiryStatus(document, today);
    if (evidenceFilter === 'Linked' && !linked) return false;
    if (evidenceFilter === 'Unlinked' && linked) return false;
    if (evidenceFilter === 'Expired' && status !== 'Expired') return false;
    return true;
  });
}

export function missingEvidenceRequirements(requirements, documents) {
  return requirements.filter((item) => {
    if (item.record.evidenceRequired !== true) return false;
    const ids = evidenceIds(item.record);
    const available = documents.filter((document) => ids.includes(String(document.id))).length;
    return !ids.length || available < ids.length;
  });
}
