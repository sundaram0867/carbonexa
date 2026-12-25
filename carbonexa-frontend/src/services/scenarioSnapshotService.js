import { isValidScenarioMetricValues } from './scenarioComparisonService.js';

export const SCENARIO_SNAPSHOTS_STORAGE_KEY = 'carbonexa-simulation-snapshots';

const controlFields = ['productionRate', 'fleetActivity', 'lowCarbonFuel', 'weatherStress', 'dustSuppression'];
const outputFields = [
  'productionTonnes',
  'dispatchTonnes',
  'scope1Tonnes',
  'scope2Tonnes',
  'totalEmissionsTonnes',
  'riskIndex',
];
const controlRanges = {
  productionRate: [-30, 50],
  fleetActivity: [60, 120],
  lowCarbonFuel: [0, 60],
  weatherStress: [0, 100],
  dustSuppression: [0, 100],
};
const hasFiniteFields = (value, fields) => fields.every((field) => Number.isFinite(value[field]));
const hasValidControls = (controls) => hasFiniteFields(controls, controlFields)
  && Object.entries(controlRanges).every(([field, [min, max]]) => (
    controls[field] >= min && controls[field] <= max
  ));
const hasValidOutputs = (outputs) => hasFiniteFields(outputs, outputFields)
  && outputFields.filter((field) => field !== 'riskIndex').every((field) => outputs[field] >= 0)
  && outputs.riskIndex >= 0
  && outputs.riskIndex <= 100;

const isSnapshot = (item) => item
  && typeof item.id === 'string'
  && typeof item.name === 'string'
  && item.name.trim().length > 0
  && item.name.length <= 70
  && typeof item.timestamp === 'string'
  && Number.isFinite(Date.parse(item.timestamp))
  && (!item.datasetId || typeof item.datasetId === 'string')
  && item.controls
  && typeof item.controls === 'object'
  && hasValidControls(item.controls)
  && (item.baseline === undefined || isValidScenarioMetricValues(item.baseline))
  && item.outputs
  && typeof item.outputs === 'object'
  && hasValidOutputs(item.outputs);

export function loadScenarioSnapshots(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(SCENARIO_SNAPSHOTS_STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) {
      return { snapshots: [], error: 'Saved scenarios have an invalid format.' };
    }
    return {
      snapshots: saved.filter(isSnapshot).slice(0, 10),
      error: saved.every(isSnapshot) ? '' : 'Some malformed scenario snapshots were skipped.',
    };
  } catch {
    return { snapshots: [], error: 'Saved scenarios could not be read from this browser.' };
  }
}

export function persistScenarioSnapshots(snapshots, storage = globalThis.localStorage) {
  if (!Array.isArray(snapshots) || snapshots.length > 10 || !snapshots.every(isSnapshot)) {
    return 'Scenario data is invalid and was not saved.';
  }
  try {
    storage.setItem(SCENARIO_SNAPSHOTS_STORAGE_KEY, JSON.stringify(snapshots));
    return '';
  } catch {
    return 'Scenario changes could not be saved in this browser. Check available storage and try again.';
  }
}
