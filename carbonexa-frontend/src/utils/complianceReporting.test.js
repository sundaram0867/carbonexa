import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calendarStatus,
  deadlineEvents,
  documentExpiryStatus,
  environmentalStatus,
  evidenceIds,
  filterEvidenceDocuments,
  filterRequirements,
  missingEvidenceRequirements,
  measurementValues,
  obligationStatus,
  parseDate,
} from './complianceReporting.js';

test('requirement search and status filtering use saved project fields', () => {
  const requirements = [
    { key: 'air', record: { recordType: 'Air monitoring', reference: 'EC-42', status: 'Current' } },
    { key: 'forest', record: { recordType: 'Forest clearance', reference: 'FC-8', status: 'Submitted', responsiblePerson: 'Asha' } },
  ];

  assert.deepEqual(filterRequirements(requirements, 'ec-42', 'All statuses').map(({ key }) => key), ['air']);
  assert.deepEqual(filterRequirements(requirements, 'asha', 'Submitted').map(({ key }) => key), ['forest']);
  assert.deepEqual(filterRequirements(requirements, '', 'Current').map(({ key }) => key), ['air']);
  assert.equal(obligationStatus({ validUntil: '2025-02-30' }, '2025-02-01'), 'Status not recorded');
  assert.equal(parseDate('2025-02-30'), null);
});

test('calendar uses project deadlines and distinguishes past inspections from upcoming ones', () => {
  const events = deadlineEvents({
    requirements: [{ key: 'permit', record: { recordType: 'Environmental clearance', validUntil: '2025-03-20', submittedAt: '2025-02-10', status: 'Submitted' } }],
    tasks: [{ id: 9, title: 'Submit report', deadline: '2025-03-25', assignee: 'Asha' }],
    milestones: [{ id: 4, title: 'Monitoring review', dueDate: '2025-04-10' }],
    safetyRecords: [
      { id: 1, recordType: 'Safety inspection', date: '2025-02-01', status: 'Resolved' },
      { id: 2, recordType: 'Safety audit', date: '2025-03-15', status: 'Open' },
    ],
  }, '2025-03-01');

  assert.ok(events.some((event) => event.type === 'Compliance submission'));
  assert.equal(events.find((event) => event.id === 'inspection:1').isHistoricalRecord, true);
  assert.equal(events.find((event) => event.id === 'inspection:2').isHistoricalRecord, false);
  assert.equal(calendarStatus({ date: '2025-03-10', status: 'Open' }, '2025-03-01'), 'Due soon');
  assert.equal(calendarStatus({ date: '2025-02-28', status: 'Open' }, '2025-03-01'), 'Overdue');
});

test('evidence filters use saved document references and explicit expiry dates', () => {
  const requirements = [{ record: { evidenceDocumentIds: [12] } }];
  const documents = [
    { id: 12, expiresAt: '2025-02-01' },
    { id: 13, expiresAt: '2025-04-01' },
    { id: 14 },
  ];

  assert.deepEqual(evidenceIds({ evidenceDocumentId: 12 }), ['12']);
  assert.deepEqual(filterEvidenceDocuments(documents, requirements, 'Linked', '2025-03-01').map(({ id }) => id), [12]);
  assert.deepEqual(filterEvidenceDocuments(documents, requirements, 'Expired', '2025-03-01').map(({ id }) => id), [12]);
  assert.deepEqual(filterEvidenceDocuments(documents, requirements, 'Unlinked', '2025-03-01').map(({ id }) => id), [13, 14]);
  assert.equal(documentExpiryStatus({ expiresAt: '2025-02-30' }, '2025-03-01'), 'Expiry not recorded');

  const obligations = [
    { key: 'missing', record: { evidenceRequired: true } },
    { key: 'stale-link', record: { evidenceRequired: true, evidenceDocumentIds: [99] } },
    { key: 'complete', record: { evidenceRequired: true, evidenceDocumentIds: [12] } },
    { key: 'optional', record: { evidenceDocumentIds: [] } },
  ];
  assert.deepEqual(missingEvidenceRequirements(obligations, documents).map(({ key }) => key), ['missing', 'stale-link']);
});

test('environmental values are shown only from saved readings and deviations need an explicit rule', () => {
  assert.deepEqual(measurementValues({ recordType: 'Air monitoring' }), []);

  const aboveMaximum = measurementValues({ measurements: [{ parameter: 'PM2.5', reading: 31, unit: 'µg/m³', threshold: 25, thresholdDirection: 'maximum' }] });
  assert.equal(environmentalStatus({ status: 'Current' }, aboveMaximum), 'Threshold deviation');

  const withinMaximum = measurementValues({ measurements: [{ parameter: 'PM2.5', reading: 20, unit: 'µg/m³', threshold: 25, thresholdDirection: 'maximum' }] });
  assert.equal(environmentalStatus({}, withinMaximum), 'Within threshold');

  const unspecified = measurementValues({ parameter: 'pH', value: 7, threshold: 8, unit: 'pH' });
  assert.equal(environmentalStatus({ status: 'Current' }, unspecified), 'Current');
});
