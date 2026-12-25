export const SCENARIO_COMPARISONS_STORAGE_KEY = 'carbonexa-scenario-comparisons';

export const editableScenarioMetrics = Object.freeze([
  { key: 'productionTonnes', label: 'Production', unit: 't', changeUnit: 't' },
  { key: 'dispatchTonnes', label: 'Dispatch', unit: 't', changeUnit: 't' },
  { key: 'scope1Tonnes', label: 'Scope 1 emissions', unit: 'tCO₂e', changeUnit: 'tCO₂e' },
  {
    key: 'operationalEmissionTonnes',
    label: 'Operational emissions (Scope 1 + 2)',
    unit: 'tCO₂e',
    changeUnit: 'tCO₂e',
  },
  { key: 'riskIndex', label: 'Environmental risk index', unit: '/ 100', changeUnit: 'points' },
]);

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasAtMostTwoDecimals = (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;

export function isValidScenarioMetricValues(values) {
  if (!isRecord(values)) return false;
  const validMetrics = editableScenarioMetrics.every(({ key }) => (
    Number.isFinite(values[key])
    && values[key] >= 0
    && hasAtMostTwoDecimals(values[key])
    && (key !== 'riskIndex' || values[key] <= 100)
  ));

  return validMetrics && values.operationalEmissionTonnes >= values.scope1Tonnes;
}

function isValidComparisonEntry(entry) {
  return isRecord(entry)
    && isValidScenarioMetricValues(entry.baseline)
    && (entry.simulated === null || isValidScenarioMetricValues(entry.simulated));
}

export function loadScenarioComparisons(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(SCENARIO_COMPARISONS_STORAGE_KEY) || '{}');
    if (!isRecord(saved)) {
      return { valuesByScope: {}, error: 'Saved comparison values have an invalid format.' };
    }

    const valuesByScope = Object.fromEntries(
      Object.entries(saved).filter(([, entry]) => isValidComparisonEntry(entry)),
    );
    return {
      valuesByScope,
      error: Object.keys(valuesByScope).length === Object.keys(saved).length
        ? ''
        : 'Some invalid saved comparison values were skipped.',
    };
  } catch {
    return { valuesByScope: {}, error: 'Comparison values could not be read from this browser.' };
  }
}

export function persistScenarioComparisons(valuesByScope, storage = globalThis.localStorage) {
  if (!isRecord(valuesByScope) || Object.entries(valuesByScope).some(([, entry]) => !isValidComparisonEntry(entry))) {
    return 'Comparison values are invalid and were not saved.';
  }

  try {
    storage.setItem(SCENARIO_COMPARISONS_STORAGE_KEY, JSON.stringify(valuesByScope));
    return '';
  } catch {
    return 'Comparison values could not be saved in this browser. Check available storage and try again.';
  }
}
