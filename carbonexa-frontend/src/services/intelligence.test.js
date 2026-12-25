import assert from 'node:assert/strict';
import test from 'node:test';
import { getMiningDataset } from '../data/miningIntelligenceData.js';
import { buildRegulatoryReport } from './regulatoryReportService.js';
import { matchesGeologyFeature, parseGeospatialQuery, parseGeminiGISResponse } from './geospatialQueryParser.js';
import { GIS_QUICK_PROMPTS, loadIntelligencePreferences } from './intelligencePreferences.js';
import { buildGISQueryResultsCsv, loadGISQueryPresets, persistGISQueryPresets } from './gisQueryPresetService.js';
import {
  DEFAULT_ENVIRONMENTAL_THRESHOLDS,
  evaluateEnvironmentalAlerts,
  reconcileEnvironmentalAlertHistory,
} from './environmentalMonitoringService.js';
import { loadScenarioSnapshots, persistScenarioSnapshots } from './scenarioSnapshotService.js';
import {
  editableScenarioMetrics,
  isValidScenarioMetricValues,
  loadScenarioComparisons,
  persistScenarioComparisons,
} from './scenarioComparisonService.js';

test('Intelligence preferences load valid values and safely default invalid values', () => {
  const previousStorage = globalThis.localStorage;
  let savedSettings = JSON.stringify({
    defaultMiningDatasetId: 'multi-seam-b',
    showGeologySectors: false,
    showBoreholeMarkers: true,
    defaultGISQuery: GIS_QUICK_PROMPTS[1],
    environmentalThresholds: { pm25: 42, pm10: 'invalid' },
  });
  globalThis.localStorage = { getItem: () => savedSettings };

  try {
    assert.deepEqual(loadIntelligencePreferences(), {
      defaultMiningDatasetId: 'multi-seam-b',
      showGeologySectors: false,
      showBoreholeMarkers: true,
      defaultGISQuery: GIS_QUICK_PROMPTS[1],
      environmentalThresholds: { ...DEFAULT_ENVIRONMENTAL_THRESHOLDS, pm25: 42 },
    });

    savedSettings = JSON.stringify({
      defaultMiningDatasetId: 'unknown-block',
      showGeologySectors: 'false',
      showBoreholeMarkers: false,
      defaultGISQuery: 'not a supported query',
      environmentalThresholds: { pm25: false, pm10: null, so2: '', no2: '120' },
    });
    assert.deepEqual(loadIntelligencePreferences(), {
      defaultMiningDatasetId: 'open-cast-a',
      showGeologySectors: true,
      showBoreholeMarkers: false,
      defaultGISQuery: '',
      environmentalThresholds: { ...DEFAULT_ENVIRONMENTAL_THRESHOLDS, no2: 120 },
    });
  } finally {
    if (previousStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previousStorage;
  }
});

test('natural language GIS samples produce deterministic filter criteria', () => {
  assert.deepEqual(
    parseGeospatialQuery('Highlight high-grade ore zones with low water risk', 'engineer_geologist').criteria,
    { minGrade: 2.5, maxWaterRisk: 35 },
  );
  assert.deepEqual(
    parseGeospatialQuery('Show sectors exceeding dust or emission thresholds', 'compliance_reporting').criteria,
    { dustExceeded: true, emissionsExceeded: true },
  );
  assert.deepEqual(
    parseGeospatialQuery('Filter boreholes deeper than 120m with anomaly alerts', 'engineer_geologist').criteria,
    { minDepth: 120, anomaliesOnly: true },
  );
});

test('ambiguous spatial queries request refinements without setting filters', () => {
  const result = parseGeospatialQuery('How is the mine doing?', 'operational_manager');
  assert.equal(result.status, 'needs-clarification');
  assert.deepEqual(result.criteria, {});
  assert.equal(result.suggestions.length, 3);
});

test('Gemini GIS responses accept supported filters and keep sample provenance explicit', () => {
  const result = parseGeminiGISResponse(
    '```json\n{"status":"matched","criteria":{"minGrade":2.5,"maxWaterRisk":35},"summary":"High-grade zones with low water risk"}\n```',
    'engineer_geologist',
  );

  assert.deepEqual(result.criteria, { minGrade: 2.5, maxWaterRisk: 35 });
  assert.match(result.provenance, /illustrative block data/);
  assert.equal(result.role, 'engineer_geologist');
});

test('Gemini GIS responses reject unsupported filters and preserve clarification state', () => {
  assert.throws(
    () => parseGeminiGISResponse('{"status":"matched","criteria":{"deleteAll":true},"summary":"Invalid"}', 'operational_manager'),
    /unsupported GIS filters/,
  );
  assert.throws(
    () => parseGeminiGISResponse('{"status":"matched","criteria":{"minGrade":101},"summary":"Invalid"}', 'operational_manager'),
    /unsupported GIS filters/,
  );
  const clarification = parseGeminiGISResponse(
    '{"status":"needs-clarification","criteria":{},"message":"Which spatial attribute?","suggestions":["Filter boreholes deeper than 120m"]}',
    'operational_manager',
  );
  assert.equal(clarification.status, 'needs-clarification');
  assert.deepEqual(clarification.criteria, {});
  assert.equal(clarification.suggestions.length, 1);
});

test('sector filtering applies grade, water risk, and threshold criteria', () => {
  const dataset = getMiningDataset('open-cast-a');
  const [northRidge, eastBench] = dataset.geojson.features;
  assert.equal(matchesGeologyFeature(northRidge, { minGrade: 2.5, maxWaterRisk: 35 }), true);
  assert.equal(matchesGeologyFeature(eastBench, { minGrade: 2.5, maxWaterRisk: 35 }), false);
  assert.equal(matchesGeologyFeature(eastBench, { dustExceeded: true, emissionsExceeded: true }), true);
});

test('statutory report preview carries sector values and surfaces unverified fields', () => {
  const dataset = getMiningDataset('open-cast-a');
  const sector = dataset.geojson.features[0];
  const report = buildRegulatoryReport(dataset, 'mcdr-production', 'Monthly · November 2026', {
    productionTonnes: 4500,
    dispatchTonnes: 4200,
  }, sector);

  assert.equal(report.fields.sector, sector.properties.name);
  assert.equal(report.sections.productionTonnes, 4500);
  assert.ok(report.warnings.some((warning) => warning.field === 'stock'));
  assert.match(report.provenance, /sample-only/);
});

test('environmental report warns when sample thresholds are exceeded', () => {
  const report = buildRegulatoryReport(
    getMiningDataset('multi-seam-b'),
    'environmental-compliance',
    'Monthly · November 2026',
  );
  assert.ok(report.warnings.some((warning) => warning.field === 'PM10'));
  assert.ok(report.warnings.some((warning) => warning.field === 'Water turbidity'));
});

test('environmental reports use configured thresholds and link values to sample records', () => {
  const dataset = getMiningDataset('multi-seam-b');
  const sector = dataset.geojson.features[0];
  const report = buildRegulatoryReport(
    dataset,
    'environmental-compliance',
    'Monthly · November 2026',
    null,
    sector,
    'compliance_reporting',
    { pm25: 50 },
  );
  const pm25Evidence = report.evidence.find((item) => item.id === 'pm25:ENV-B1-PM25-01');

  assert.equal(report.sections.pm25, '56 µg/m³');
  assert.ok(report.warnings.some((warning) => warning.field === 'PM2.5'));
  assert.ok(report.warnings.some((warning) => warning.field === 'no2'));
  assert.equal(pm25Evidence.sourceReference, 'src/data/miningIntelligenceData.js#ENV-B1-PM25-01');
  assert.match(pm25Evidence.confidence, /Sample record marked verified/);
  assert.equal(report.evidence.find((item) => item.id === 'activeEnvironmentalAlertCount:multi-seam-b').sourceType, 'Dataset feature / telemetry collection');
});

test('environmental alert evaluation respects configurable thresholds and reconciles history', () => {
  const dataset = getMiningDataset('open-cast-a');
  const alerts = evaluateEnvironmentalAlerts(dataset, { pm25: 50 });
  assert.ok(alerts.some((alert) => alert.id === 'ENV-A2-PM25-01'));

  const firstHistory = reconcileEnvironmentalAlertHistory([], dataset.id, dataset.name, alerts, '2026-12-01T00:00:00.000Z');
  assert.equal(firstHistory[0].status, 'active');
  assert.equal(reconcileEnvironmentalAlertHistory(firstHistory, dataset.id, dataset.name, alerts), firstHistory);

  const resolvedHistory = reconcileEnvironmentalAlertHistory(
    firstHistory,
    dataset.id,
    dataset.name,
    [],
    '2026-12-02T00:00:00.000Z',
  );
  assert.equal(resolvedHistory[0].status, 'resolved');
});

test('GIS presets persist locally and CSV results retain provenance with safe quoting', () => {
  const storage = {
    value: null,
    getItem() { return this.value; },
    setItem(_key, value) { this.value = value; },
  };
  const preset = { id: 'preset-1', name: 'Dust review', query: 'Show sectors exceeding dust thresholds', category: 'Environmental' };
  assert.equal(persistGISQueryPresets([preset], storage), '');
  assert.deepEqual(loadGISQueryPresets(storage).presets, [preset]);

  const dataset = getMiningDataset('open-cast-a');
  const csv = buildGISQueryResultsCsv({
    dataset,
    query: 'show "dust"',
    result: { criteria: { dustExceeded: true } },
    sectors: [dataset.geojson.features[1]],
    boreholes: [],
  });
  assert.match(csv, /"show ""dust"""/);
  assert.match(csv, /Illustrative CARBONEXA demo dataset/);
  assert.match(csv, /sector-a2/);
});

test('scenario snapshots persist valid entries and report malformed browser data', () => {
  const storage = {
    value: null,
    getItem() { return this.value; },
    setItem(_key, value) { this.value = value; },
  };
  const snapshot = {
    id: 'scenario-1',
    name: 'Higher extraction',
    timestamp: '2026-12-01T00:00:00.000Z',
    datasetId: 'open-cast-a',
    controls: {
      productionRate: 15,
      fleetActivity: 100,
      lowCarbonFuel: 0,
      weatherStress: 25,
      dustSuppression: 55,
    },
    outputs: {
      productionTonnes: 4800,
      dispatchTonnes: 4500,
      scope1Tonnes: 1000,
      scope2Tonnes: 200,
      totalEmissionsTonnes: 1200,
      riskIndex: 62,
    },
  };

  assert.equal(persistScenarioSnapshots([snapshot], storage), '');
  assert.deepEqual(loadScenarioSnapshots(storage).snapshots, [snapshot]);
  const editedSnapshot = {
    ...snapshot,
    id: 'scenario-2',
    name: 'Edited scenario',
    baseline: {
      productionTonnes: 4500,
      dispatchTonnes: 4200,
      scope1Tonnes: 900,
      operationalEmissionTonnes: 1100,
      riskIndex: 60,
    },
  };
  assert.equal(persistScenarioSnapshots([editedSnapshot, snapshot], storage), '');
  assert.deepEqual(loadScenarioSnapshots(storage).snapshots, [editedSnapshot, snapshot]);
  storage.value = '{invalid';
  assert.match(loadScenarioSnapshots(storage).error, /could not be read/);
});

test('editable scenario comparisons persist validated values by dataset and sector', () => {
  const storage = {
    value: null,
    getItem() { return this.value; },
    setItem(_key, value) { this.value = value; },
  };
  const values = {
    productionTonnes: 5120.25,
    dispatchTonnes: 4860,
    scope1Tonnes: 681,
    operationalEmissionTonnes: 844,
    riskIndex: 58,
  };
  const comparisons = {
    'multi-seam-b:seam-b1': { baseline: values, simulated: { ...values, dispatchTonnes: 4900 } },
  };

  assert.equal(editableScenarioMetrics.length, 5);
  assert.equal(isValidScenarioMetricValues(values), true);
  assert.equal(persistScenarioComparisons(comparisons, storage), '');
  assert.deepEqual(loadScenarioComparisons(storage).valuesByScope, comparisons);
});

test('scenario comparison validation rejects invalid scales and inconsistent totals', () => {
  const values = {
    productionTonnes: 100,
    dispatchTonnes: 90,
    scope1Tonnes: 40,
    operationalEmissionTonnes: 50,
    riskIndex: 70,
  };

  assert.equal(isValidScenarioMetricValues({ ...values, productionTonnes: -1 }), false);
  assert.equal(isValidScenarioMetricValues({ ...values, riskIndex: 101 }), false);
  assert.equal(isValidScenarioMetricValues({ ...values, dispatchTonnes: 90.123 }), false);
  assert.equal(isValidScenarioMetricValues({ ...values, operationalEmissionTonnes: 39 }), false);
});
