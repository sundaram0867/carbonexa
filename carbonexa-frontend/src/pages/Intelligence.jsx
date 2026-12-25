import { useMemo, useState } from 'react';
import { Activity, CloudRain, Fuel, Gauge, Mountain, RotateCcw, Save, ShieldAlert, TrendingUp } from 'lucide-react';
import EnvironmentalAlertsPanel from '../components/EnvironmentalAlertsPanel';
import IntelligenceErrorBoundary from '../components/IntelligenceErrorBoundary';
import { getMiningDataset, miningDatasets } from '../data/miningIntelligenceData';
import { evaluateEnvironmentalAlerts } from '../services/environmentalMonitoringService';
import useActiveRole from '../hooks/useActiveRole';
import { runRoleFunction } from '../services/roleFunctionRegistry';
import { loadScenarioSnapshots, persistScenarioSnapshots } from '../services/scenarioSnapshotService';
import {
  editableScenarioMetrics,
  loadScenarioComparisons,
  persistScenarioComparisons,
} from '../services/scenarioComparisonService';
import './Intelligence.css';

const initialScenario = {
  productionRate: 0,
  fleetActivity: 100,
  lowCarbonFuel: 0,
  weatherStress: 25,
  dustSuppression: 55,
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const formatMetricValue = (value) => Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
const getComparisonScopeKey = (datasetId, sectorId) => `${datasetId}:${sectorId || 'all'}`;

function createComparisonDraft(values, scopeKey) {
  const toStrings = (group) => Object.fromEntries(
    editableScenarioMetrics.map(({ key }) => [key, String(group[key])]),
  );
  return {
    scopeKey,
    baseline: toStrings(values.baseline),
    simulated: toStrings(values.simulated),
    initialBaseline: toStrings(values.baseline),
    initialSimulated: toStrings(values.simulated),
  };
}

function validateComparisonDraft(draft) {
  const errors = { baseline: {}, simulated: {} };
  const values = { baseline: {}, simulated: {} };

  ['baseline', 'simulated'].forEach((group) => {
    editableScenarioMetrics.forEach(({ key, label }) => {
      const rawValue = draft[group][key].trim();
      if (!rawValue) {
        errors[group][key] = 'Enter a value.';
        return;
      }
      if (!/^-?(?:\d+|\d*\.\d{1,2})$/.test(rawValue)) {
        errors[group][key] = 'Use a non-negative number with up to 2 decimal places.';
        return;
      }

      const value = Number(rawValue);
      if (!Number.isFinite(value)) {
        errors[group][key] = 'Enter a valid number.';
      } else if (key === 'riskIndex' && value > 100) {
        errors[group][key] = 'Use the existing 0–100 scale.';
      } else {
        values[group][key] = value;
      }
      if (!errors[group][key] && value < 0) {
        errors[group][key] = `${label} cannot be negative.`;
      }
    });

    if (
      Number.isFinite(values[group].scope1Tonnes)
      && Number.isFinite(values[group].operationalEmissionTonnes)
      && values[group].operationalEmissionTonnes < values[group].scope1Tonnes
    ) {
      errors[group].operationalEmissionTonnes = 'Operational emissions must be at least Scope 1 emissions.';
    }
  });

  return { errors, values };
}

function hasValidationErrors(errors) {
  return Object.values(errors).some((group) => Object.keys(group).length > 0);
}

function Intelligence({ intelligencePreferences, datasetId, onDatasetChange, selectedSectorId, onSelectSector }) {
  const { activeRole, canAccess, hasFunction } = useActiveRole();
  const canWriteWhatIf = canAccess('whatIf', 'write');
  const dataset = getMiningDataset(datasetId);
  const selectedSector = dataset.geojson.features.find((item) => item.id === selectedSectorId)
    || dataset.geojson.features[0];
  const comparisonScopeKey = getComparisonScopeKey(dataset.id, selectedSector?.id);
  const [scenario, setScenario] = useState(initialScenario);
  const [snapshotLoadState] = useState(loadScenarioSnapshots);
  const [snapshots, setSnapshots] = useState(snapshotLoadState.snapshots);
  const [comparisonLoadState] = useState(loadScenarioComparisons);
  const [comparisonValuesByScope, setComparisonValuesByScope] = useState(comparisonLoadState.valuesByScope);
  const [comparisonStorageError, setComparisonStorageError] = useState(comparisonLoadState.error);
  const [comparisonMessage, setComparisonMessage] = useState('');
  const [comparisonDraft, setComparisonDraft] = useState(null);
  const [comparisonValidationErrors, setComparisonValidationErrors] = useState({ baseline: {}, simulated: {} });
  const [snapshotName, setSnapshotName] = useState('');
  const [editingSnapshotId, setEditingSnapshotId] = useState('');
  const [editingSnapshotName, setEditingSnapshotName] = useState('');
  const [comparisonIds, setComparisonIds] = useState([]);
  const [snapshotMessage, setSnapshotMessage] = useState('');
  const [snapshotError, setSnapshotError] = useState(snapshotLoadState.error);
  const comparisonEntry = comparisonValuesByScope[comparisonScopeKey];
  const isEditingComparison = comparisonDraft?.scopeKey === comparisonScopeKey;
  const comparisonHasUnsavedChanges = isEditingComparison && (
    JSON.stringify(comparisonDraft.baseline) !== JSON.stringify(comparisonDraft.initialBaseline)
    || JSON.stringify(comparisonDraft.simulated) !== JSON.stringify(comparisonDraft.initialSimulated)
  );
  const visibleDraft = isEditingComparison ? comparisonDraft : null;
  const environmentalAlerts = useMemo(
    () => evaluateEnvironmentalAlerts(dataset, intelligencePreferences?.environmentalThresholds),
    [dataset, intelligencePreferences?.environmentalThresholds],
  );
  const sectorProduction = selectedSector?.properties.production;
  const sectorDispatch = selectedSector?.properties.dispatch;
  const totalSectorProduction = dataset.geojson.features.reduce((sum, item) => sum + item.properties.production, 0);
  const sectorRatio = sectorProduction ? sectorProduction / totalSectorProduction : 1;
  const rawBaselineScope1 = dataset.metrics.scope1Tonnes * sectorRatio;
  const rawBaselineScope2 = dataset.metrics.scope2Tonnes * sectorRatio;
  const defaultBaselineValues = {
    productionTonnes: sectorProduction ?? dataset.metrics.productionTonnes,
    dispatchTonnes: sectorDispatch ?? dataset.metrics.dispatchTonnes,
    scope1Tonnes: Math.round(rawBaselineScope1),
    operationalEmissionTonnes: Math.round(rawBaselineScope1 + rawBaselineScope2),
    riskIndex: clamp(Math.round(
    38
      + (selectedSector?.properties.waterRisk ?? 40) * 0.3
      + Math.max(0, dataset.metrics.air.pm10 - dataset.metrics.air.limit) * 0.35
      + Math.max(0, dataset.metrics.water.turbidity - dataset.metrics.water.limit) * 0.45
    ), 0, 100),
  };
  const baselineValues = comparisonEntry?.baseline || defaultBaselineValues;
  const baselineScope1 = comparisonEntry ? baselineValues.scope1Tonnes : rawBaselineScope1;
  const baselineScope2 = comparisonEntry
    ? baselineValues.operationalEmissionTonnes - baselineValues.scope1Tonnes
    : rawBaselineScope2;
  const productionFactor = (1 + scenario.productionRate / 100)
    * (0.8 + (scenario.fleetActivity / 100) * 0.2);
  const calculatedProduction = Math.round(baselineValues.productionTonnes * productionFactor);
  const dispatchFactor = baselineValues.productionTonnes > 0
    ? calculatedProduction / baselineValues.productionTonnes
    : productionFactor;
  const calculatedDispatch = Math.round(baselineValues.dispatchTonnes * dispatchFactor);
  const simulatedScope1 = Math.round(
    baselineScope1
      * (1 + scenario.productionRate / 100)
      * (scenario.fleetActivity / 100)
      * (1 - scenario.lowCarbonFuel / 100 * 0.45)
  );
  const simulatedScope2 = Math.round(baselineScope2 * (1 + scenario.productionRate / 100) * (scenario.fleetActivity / 100));
  const simulatedRisk = clamp(Math.round(
    baselineValues.riskIndex
      + (scenario.weatherStress - initialScenario.weatherStress) * 0.25
      - (scenario.dustSuppression - initialScenario.dustSuppression) * 0.18
      + (scenario.productionRate > 20 ? 8 : scenario.productionRate < -10 ? -3 : 0)
  ), 0, 100);
  const calculatedSimulation = {
    productionTonnes: calculatedProduction,
    dispatchTonnes: calculatedDispatch,
    scope1Tonnes: simulatedScope1,
    scope2Tonnes: simulatedScope2,
    totalEmissionsTonnes: simulatedScope1 + simulatedScope2,
    riskIndex: simulatedRisk,
  };
  const simulation = comparisonEntry?.simulated
    ? {
      ...calculatedSimulation,
      productionTonnes: comparisonEntry.simulated.productionTonnes,
      dispatchTonnes: comparisonEntry.simulated.dispatchTonnes,
      scope1Tonnes: comparisonEntry.simulated.scope1Tonnes,
      scope2Tonnes: comparisonEntry.simulated.operationalEmissionTonnes
        - comparisonEntry.simulated.scope1Tonnes,
      totalEmissionsTonnes: comparisonEntry.simulated.operationalEmissionTonnes,
      riskIndex: comparisonEntry.simulated.riskIndex,
    }
    : calculatedSimulation;
  const simulatedValues = {
    productionTonnes: simulation.productionTonnes,
    dispatchTonnes: simulation.dispatchTonnes,
    scope1Tonnes: simulation.scope1Tonnes,
    operationalEmissionTonnes: simulation.totalEmissionsTonnes,
    riskIndex: simulation.riskIndex,
  };
  const warnings = [
    scenario.productionRate > 35 && scenario.fleetActivity < 90
      ? 'Extraction increase is high for the selected fleet activity; review equipment capacity.'
      : '',
    scenario.weatherStress > 70 && scenario.productionRate > 20
      ? 'High weather stress with increased extraction raises slope and runoff risk.'
      : '',
    simulation.totalEmissionsTonnes > baselineValues.operationalEmissionTonnes * 1.3
      ? 'Projected operational emissions exceed 130% of the selected baseline.'
      : '',
    simulation.riskIndex > 75 ? 'Projected environmental risk index is above the demo alert threshold (75).' : '',
  ].filter(Boolean);
  const comparisonSnapshots = snapshots.filter((snapshot) => comparisonIds.includes(snapshot.id));
  const scenarioMetrics = [
    { label: 'Production', key: 'productionTonnes', unit: 't' },
    { label: 'Dispatch', key: 'dispatchTonnes', unit: 't' },
    { label: 'Scope 1 emissions', key: 'scope1Tonnes', unit: 'tCO₂e' },
    { label: 'Total emissions', key: 'totalEmissionsTonnes', unit: 'tCO₂e' },
    { label: 'Environmental risk', key: 'riskIndex', unit: '/ 100' },
  ];

  const changeDataset = (nextId) => {
    setComparisonDraft(null);
    setComparisonValidationErrors({ baseline: {}, simulated: {} });
    setComparisonMessage('');
    onDatasetChange(nextId);
  };

  const selectSector = (sectorId) => {
    setComparisonDraft(null);
    setComparisonValidationErrors({ baseline: {}, simulated: {} });
    setComparisonMessage('');
    onSelectSector(sectorId);
  };

  const clearSimulatedOverride = () => {
    if (!comparisonEntry?.simulated) return;

    const nextValuesByScope = {
      ...comparisonValuesByScope,
      [comparisonScopeKey]: { ...comparisonEntry, simulated: null },
    };
    const error = persistScenarioComparisons(nextValuesByScope);
    setComparisonValuesByScope(nextValuesByScope);
    setComparisonStorageError(error);
    setComparisonMessage('');
  };

  const updateScenarioControl = (field, value) => {
    setScenario((current) => ({ ...current, [field]: value }));
    clearSimulatedOverride();
  };

  const resetScenarioControls = () => {
    setScenario(initialScenario);
    setSnapshotMessage('');
    clearSimulatedOverride();
  };

  const startEditingComparison = () => {
    if (!canWriteWhatIf) {
      setComparisonMessage('Your active role has read-only what-if access.');
      return;
    }
    setComparisonDraft(createComparisonDraft({
      baseline: baselineValues,
      simulated: simulatedValues,
    }, comparisonScopeKey));
    setComparisonValidationErrors({ baseline: {}, simulated: {} });
    setComparisonMessage('');
    setComparisonStorageError('');
  };

  const updateComparisonDraft = (group, key, value) => {
    setComparisonDraft((current) => ({
      ...current,
      [group]: { ...current[group], [key]: value },
    }));
    setComparisonValidationErrors((current) => ({
      baseline: group === 'baseline' ? {} : current.baseline,
      simulated: group === 'simulated' ? {} : current.simulated,
    }));
  };

  const saveComparisonChanges = () => {
    const { errors, values } = validateComparisonDraft(visibleDraft);
    setComparisonValidationErrors(errors);
    if (hasValidationErrors(errors)) return;

    const nextValuesByScope = {
      ...comparisonValuesByScope,
      [comparisonScopeKey]: values,
    };
    const error = persistScenarioComparisons(nextValuesByScope);
    if (error) {
      setComparisonStorageError(error);
      return;
    }

    setComparisonValuesByScope(nextValuesByScope);
    setComparisonDraft(null);
    setComparisonStorageError('');
    setComparisonMessage('Comparison values saved in this browser for the selected block and sector.');
  };

  const cancelComparisonChanges = () => {
    setComparisonDraft(null);
    setComparisonValidationErrors({ baseline: {}, simulated: {} });
    setComparisonMessage('');
  };

  const resetComparisonValues = () => {
    const confirmed = window.confirm(
      'Reset baseline and simulated values for this block and sector to the original sample values?',
    );
    if (!confirmed) return;

    const nextValuesByScope = { ...comparisonValuesByScope };
    delete nextValuesByScope[comparisonScopeKey];
    const error = persistScenarioComparisons(nextValuesByScope);
    setComparisonValuesByScope(nextValuesByScope);
    setComparisonStorageError(error);
    setComparisonDraft(null);
    setComparisonValidationErrors({ baseline: {}, simulated: {} });
    setScenario(initialScenario);
    setComparisonMessage(error
      ? 'Values were reset for this session, but browser storage could not be updated.'
      : 'Values reset to the original sample values.');
  };

  const saveSnapshot = () => {
    if (!canWriteWhatIf) {
      setSnapshotError('Your active role has read-only what-if access.');
      setSnapshotMessage('');
      return;
    }
    const simFn = hasFunction('simulateEmissionsImpact')
      ? 'simulateEmissionsImpact'
      : hasFunction('runExtractionSimulation')
        ? 'runExtractionSimulation'
        : hasFunction('simulateBlastImpact')
          ? 'simulateBlastImpact'
          : hasFunction('simulateSlopeStability')
            ? 'simulateSlopeStability'
            : hasFunction('simulateRecoveryRate')
              ? 'simulateRecoveryRate'
              : hasFunction('calculateReservePreview')
                ? 'calculateReservePreview'
                : null;
    if (simFn) {
      runRoleFunction(activeRole.id, simFn, {
        dustSuppressionPct: scenario.dustSuppression,
        datasetId: dataset.id,
        sectorId: selectedSector?.id || '',
      });
    }
    const snapshot = {
      id: `${Date.now()}`,
      name: snapshotName.trim() || `${dataset.name} · ${selectedSector?.properties.name || 'All sectors'}`,
      datasetId: dataset.id,
      sectorId: selectedSector?.id || '',
      timestamp: new Date().toISOString(),
      controls: { ...scenario },
      baseline: { ...baselineValues },
      outputs: { ...simulation },
    };
    const nextSnapshots = [snapshot, ...snapshots].slice(0, 10);
    const error = persistScenarioSnapshots(nextSnapshots);
    if (error) {
      setSnapshotError(error);
      setSnapshotMessage('');
    } else {
      setSnapshotError('');
      setSnapshots(nextSnapshots);
      setSnapshotName('');
      setSnapshotMessage('Scenario snapshot saved in this browser.');
    }
  };

  const loadSnapshot = (snapshot) => {
    setComparisonDraft(null);
    setComparisonValidationErrors({ baseline: {}, simulated: {} });
    if (snapshot.baseline) {
      const scopeKey = getComparisonScopeKey(snapshot.datasetId || dataset.id, snapshot.sectorId);
      const nextValuesByScope = {
        ...comparisonValuesByScope,
        [scopeKey]: {
          baseline: snapshot.baseline,
          simulated: {
            productionTonnes: snapshot.outputs.productionTonnes,
            dispatchTonnes: snapshot.outputs.dispatchTonnes,
            scope1Tonnes: snapshot.outputs.scope1Tonnes,
            operationalEmissionTonnes: snapshot.outputs.totalEmissionsTonnes,
            riskIndex: snapshot.outputs.riskIndex,
          },
        },
      };
      const error = persistScenarioComparisons(nextValuesByScope);
      setComparisonValuesByScope(nextValuesByScope);
      setComparisonStorageError(error);
    }
    if (snapshot.datasetId) onDatasetChange(snapshot.datasetId);
    if (snapshot.sectorId) onSelectSector(snapshot.sectorId);
    setScenario({ ...initialScenario, ...snapshot.controls });
    setSnapshotMessage(`Loaded “${snapshot.name}” into the simulation. Source datasets remain unchanged.`);
    setSnapshotError('');
  };

  const renameSnapshot = (event, snapshotId) => {
    event.preventDefault();
    const name = editingSnapshotName.trim();
    if (!name) {
      setSnapshotError('Enter a scenario name before saving.');
      return;
    }
    const nextSnapshots = snapshots.map((snapshot) => (
      snapshot.id === snapshotId ? { ...snapshot, name } : snapshot
    ));
    const error = persistScenarioSnapshots(nextSnapshots);
    if (error) {
      setSnapshotError(error);
      return;
    }
    setSnapshots(nextSnapshots);
    setEditingSnapshotId('');
    setEditingSnapshotName('');
    setSnapshotError('');
    setSnapshotMessage('Scenario renamed.');
  };

  const deleteSnapshot = (snapshotId) => {
    const nextSnapshots = snapshots.filter((snapshot) => snapshot.id !== snapshotId);
    const error = persistScenarioSnapshots(nextSnapshots);
    if (error) {
      setSnapshotError(error);
      return;
    }
    setSnapshots(nextSnapshots);
    setComparisonIds((current) => current.filter((id) => id !== snapshotId));
    if (editingSnapshotId === snapshotId) {
      setEditingSnapshotId('');
      setEditingSnapshotName('');
    }
    setSnapshotError('');
    setSnapshotMessage('Scenario removed.');
  };

  const toggleScenarioComparison = (snapshotId) => {
    setComparisonIds((current) => {
      if (current.includes(snapshotId)) return current.filter((id) => id !== snapshotId);
      return [...current.slice(-1), snapshotId];
    });
  };

  return (
    <main className="intelligence-page">
      <header className="intelligence-page-header intelligence-hero workspace-photo-hero">
        <div className="intelligence-hero-copy">
          <span className="intelligence-eyebrow"><Mountain size={14} /> CARBONEXA INTELLIGENCE</span>
          <h1>Mining intelligence</h1>
          <p>Review detected environmental risks and compare illustrative operational scenarios. Geological exploration and formal reporting live in their dedicated workspaces.</p>
        </div>
        <div className="intelligence-hero-controls">
          <span className="intelligence-control-kicker">ACTIVE DATASET</span>
          <label className="intelligence-dataset-picker">
            Mining block
            <select value={datasetId} onChange={(event) => changeDataset(event.target.value)}>
              {miningDatasets.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>
          <span className="intelligence-dataset-status"><span /> Sample data · local preview</span>
        </div>
      </header>

      <aside className="intelligence-demo-notice" role="note">
        <strong>DEMO DATA</strong>
        <span>Block boundaries, boreholes, production values, and telemetry are synthetic examples. {dataset.provenance}</span>
      </aside>

      <nav className="intelligence-module-nav" aria-label="Intelligence modules">
        <a href="#environmental-alerts">
          <ShieldAlert size={17} aria-hidden="true" />
          <span className="intelligence-module-index">01</span>
          <span className="intelligence-module-link-copy"><strong>Risk monitor</strong><small>Threshold alerts</small></span>
        </a>
        <a href="#what-if-simulation">
          <Activity size={17} aria-hidden="true" />
          <span className="intelligence-module-index">02</span>
          <span className="intelligence-module-link-copy"><strong>Scenario lab</strong><small>What-if forecasts</small></span>
        </a>
      </nav>

      <div id="environmental-alerts" className="intelligence-section-anchor">
        <IntelligenceErrorBoundary key={`environmental-alerts-${dataset.id}`}>
          <EnvironmentalAlertsPanel
            dataset={dataset}
            alerts={environmentalAlerts}
            onSelectSector={selectSector}
          />
        </IntelligenceErrorBoundary>
      </div>

      <IntelligenceErrorBoundary key={`simulation-${dataset.id}`}>
      <section id="what-if-simulation" className="intelligence-card simulation-panel" aria-labelledby="simulation-title">
        <header className="intelligence-card-heading">
          <div>
            <span className="intelligence-eyebrow"><Activity size={14} /> WHAT-IF SIMULATION</span>
            <h2 id="simulation-title">Operational and environmental forecast</h2>
            <p>Adjust controls to see immediate projections for {selectedSector?.properties.name || dataset.name}.</p>
          </div>
          <button
            type="button"
            className="simulation-reset"
            disabled={isEditingComparison}
            onClick={resetScenarioControls}
          ><RotateCcw size={14} /> Reset to baseline</button>
        </header>

        <div className="simulation-layout">
          <div className="simulation-controls">
            <SliderControl
              label="Extraction / production rate"
              icon={<TrendingUp size={15} />}
              min={-30}
              max={50}
              value={scenario.productionRate}
              unit="%"
              disabled={isEditingComparison}
              onChange={(value) => updateScenarioControl('productionRate', value)}
            />
            <SliderControl
              label="Fleet / haulage activity"
              icon={<Gauge size={15} />}
              min={60}
              max={120}
              value={scenario.fleetActivity}
              unit="%"
              disabled={isEditingComparison}
              onChange={(value) => updateScenarioControl('fleetActivity', value)}
            />
            <SliderControl
              label="Low-carbon fuel mix shift"
              icon={<Fuel size={15} />}
              min={0}
              max={60}
              value={scenario.lowCarbonFuel}
              unit="%"
              disabled={isEditingComparison}
              onChange={(value) => updateScenarioControl('lowCarbonFuel', value)}
            />
            <SliderControl
              label="Weather / monsoon stress"
              icon={<CloudRain size={15} />}
              min={0}
              max={100}
              value={scenario.weatherStress}
              unit="/ 100"
              disabled={isEditingComparison}
              onChange={(value) => updateScenarioControl('weatherStress', value)}
            />
            <SliderControl
              label="Dust-suppression efficiency"
              icon={<ShieldAlert size={15} />}
              min={0}
              max={100}
              value={scenario.dustSuppression}
              unit="/ 100"
              disabled={isEditingComparison}
              onChange={(value) => updateScenarioControl('dustSuppression', value)}
            />
          </div>

          <div className="simulation-results">
            <div className="simulation-comparison-toolbar">
              <div>
                <h3>Baseline vs Simulated</h3>
                <p>Direction shows change only; whether it is favorable depends on the metric and site context.</p>
              </div>
              {!isEditingComparison ? (
                <button type="button" className="simulation-edit-button" disabled={!canWriteWhatIf} onClick={startEditingComparison}>Edit</button>
              ) : (
                <div className="simulation-comparison-actions">
                  {comparisonHasUnsavedChanges && <span className="simulation-unsaved-indicator">Unsaved changes</span>}
                  <button type="button" className="simulation-save-button" onClick={saveComparisonChanges}>Save Changes</button>
                  <button type="button" className="simulation-cancel-button" onClick={cancelComparisonChanges}>Cancel</button>
                  <button type="button" className="simulation-reset-values-button" onClick={resetComparisonValues}>Reset</button>
                </div>
              )}
            </div>
            <p className="simulation-comparison-persistence">
              Saved in this browser for this block and sector · up to 2 decimal places.
            </p>
            {comparisonMessage && <p className="simulation-snapshot-feedback" role="status">{comparisonMessage}</p>}
            {comparisonStorageError && <p className="simulation-snapshot-feedback is-error" role="alert">{comparisonStorageError}</p>}
            {hasValidationErrors(comparisonValidationErrors) && (
              <p className="simulation-snapshot-feedback is-error" role="alert">
                Correct the highlighted comparison values before saving.
              </p>
            )}
            <div className="simulation-table">
              <div className="simulation-table-heading">
                <strong>Forecast metric</strong>
                <strong>Baseline</strong>
                <strong>Simulated</strong>
                <strong>Change</strong>
              </div>
              {editableScenarioMetrics.map((metric) => (
                <MetricRow
                  key={metric.key}
                  metric={metric}
                  baseline={baselineValues[metric.key]}
                  simulated={simulatedValues[metric.key]}
                  editing={isEditingComparison}
                  draft={visibleDraft}
                  errors={comparisonValidationErrors}
                  onChange={updateComparisonDraft}
                />
              ))}
            </div>
            {warnings.length > 0 && (
              <div className="simulation-warnings" role="status">
                <strong><ShieldAlert size={15} /> Review threshold warnings</strong>
                <ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
              </div>
            )}
            <div className="simulation-save-row">
              <label className="simulation-snapshot-name">
                Scenario name
                <input
                  value={snapshotName}
                  maxLength={70}
                  onChange={(event) => setSnapshotName(event.target.value)}
                  placeholder={`${dataset.name} · ${selectedSector?.properties.name || 'All sectors'}`}
                />
              </label>
              <button type="button" className="simulation-save-button" disabled={isEditingComparison || !canWriteWhatIf} onClick={saveSnapshot}>
                <Save size={14} /> Save scenario
              </button>
            </div>
            {snapshotError && <p className="simulation-snapshot-feedback is-error" role="alert">{snapshotError}</p>}
            {snapshotMessage && <p className="simulation-snapshot-feedback" role="status">{snapshotMessage}</p>}
            {snapshots.length > 0 && (
              <div className="simulation-snapshots">
                <div className="simulation-snapshots-heading">
                  <strong>Saved scenarios</strong>
                  <small>Select up to two to compare.</small>
                </div>
                {snapshots.map((snapshot) => (
                  <article className="simulation-snapshot-card" key={snapshot.id}>
                    <div className="simulation-snapshot-details">
                      <strong>{snapshot.name}</strong>
                      <small>{new Date(snapshot.timestamp).toLocaleString()} · {Number(snapshot.outputs.productionTonnes || 0).toLocaleString()} t · risk {snapshot.outputs.riskIndex}/100</small>
                    </div>
                    <div className="simulation-snapshot-actions">
                      <label>
                        <input
                          type="checkbox"
                          checked={comparisonIds.includes(snapshot.id)}
                          onChange={() => toggleScenarioComparison(snapshot.id)}
                          aria-label={`Compare ${snapshot.name}`}
                        />
                        Compare
                      </label>
                      <button type="button" onClick={() => loadSnapshot(snapshot)}>Load</button>
                      <button type="button" onClick={() => {
                        setEditingSnapshotId(snapshot.id);
                        setEditingSnapshotName(snapshot.name);
                        setSnapshotError('');
                      }}>Rename</button>
                      <button type="button" onClick={() => deleteSnapshot(snapshot.id)}>Delete</button>
                    </div>
                    {editingSnapshotId === snapshot.id && (
                      <form className="simulation-snapshot-rename" onSubmit={(event) => renameSnapshot(event, snapshot.id)}>
                        <label htmlFor={`scenario-name-${snapshot.id}`}>New scenario name</label>
                        <input
                          id={`scenario-name-${snapshot.id}`}
                          value={editingSnapshotName}
                          maxLength={70}
                          onChange={(event) => setEditingSnapshotName(event.target.value)}
                        />
                        <button type="submit">Save name</button>
                        <button type="button" onClick={() => setEditingSnapshotId('')}>Cancel</button>
                      </form>
                    )}
                  </article>
                ))}
              </div>
            )}
            {comparisonSnapshots.length === 2 && (
              <div className="simulation-comparison">
                <h3>{comparisonSnapshots[0].name} vs. {comparisonSnapshots[1].name}</h3>
                <div className="simulation-comparison-row is-heading">
                  <strong>Metric</strong>
                  <strong>{comparisonSnapshots[0].name}</strong>
                  <strong>{comparisonSnapshots[1].name}</strong>
                  <strong>Change</strong>
                </div>
                {scenarioMetrics.map((metric) => {
                  const firstValue = Number(comparisonSnapshots[0].outputs[metric.key]) || 0;
                  const secondValue = Number(comparisonSnapshots[1].outputs[metric.key]) || 0;
                  const difference = secondValue - firstValue;
                  const percentage = firstValue === 0 ? null : (difference / Math.abs(firstValue)) * 100;
                  return (
                    <div className="simulation-comparison-row" key={metric.key}>
                      <span>{metric.label}</span>
                      <span>{firstValue.toLocaleString()} {metric.unit}</span>
                      <span>{secondValue.toLocaleString()} {metric.unit}</span>
                      <strong>
                        {difference > 0 ? '+' : ''}{formatMetricValue(difference)} {metric.unit}
                        <small>
                          {difference > 0 ? 'Increased' : difference < 0 ? 'Decreased' : 'Unchanged'}
                          {' · '}
                          {percentage === null
                            ? '— (zero baseline)'
                            : `${percentage > 0 ? '+' : ''}${formatMetricValue(percentage)}%`}
                        </small>
                      </strong>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <p className="simulation-disclaimer">Illustrative scenario model only—not engineering, safety, financial, or environmental advice. Verify against approved site procedures and validated operational data.</p>
      </section>
      </IntelligenceErrorBoundary>

    </main>
  );
}

function SliderControl({ label, icon, min, max, value, unit, disabled, onChange }) {
  return (
    <label className="simulation-control">
      <span className="simulation-control-label">{icon}{label}<strong>{value}{unit}</strong></span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="simulation-range"><small>{min}{unit}</small><small>{max}{unit}</small></span>
    </label>
  );
}

function MetricRow({ metric, baseline, simulated, editing, draft, errors, onChange }) {
  const difference = Math.round((simulated - baseline) * 100) / 100;
  const percentChange = baseline === 0 ? null : (difference / Math.abs(baseline)) * 100;
  const direction = difference > 0 ? 'increased' : difference < 0 ? 'decreased' : 'unchanged';
  const formattedDifference = `${difference > 0 ? '+' : ''}${formatMetricValue(difference)} ${metric.changeUnit}`;
  const formattedPercent = percentChange === null
    ? 'Percent change unavailable (zero baseline)'
    : `${percentChange > 0 ? '+' : ''}${formatMetricValue(percentChange)}%`;

  return (
    <div className="simulation-metric-row">
      <span>{metric.label}</span>
      {['baseline', 'simulated'].map((group) => {
        const value = group === 'baseline' ? baseline : simulated;
        const error = errors[group][metric.key];
        const errorId = `comparison-${group}-${metric.key}-error`;
        return editing ? (
          <label className="simulation-value-editor" key={group}>
            <span className="visually-hidden">{metric.label} {group} value</span>
            <input
              type="number"
              min="0"
              max={metric.key === 'riskIndex' ? '100' : undefined}
              step="0.01"
              value={draft[group][metric.key]}
              aria-label={`${metric.label} ${group} value`}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => onChange(group, metric.key, event.target.value)}
            />
            <small>{metric.unit}</small>
            {error && <span className="simulation-value-error" id={errorId}>{error}</span>}
          </label>
        ) : (
          <strong key={group}>{formatMetricValue(value)} <small>{metric.unit}</small></strong>
        );
      })}
      <span className={`simulation-change is-${direction}`}>
        <strong>{formattedDifference}</strong>
        <small>{direction} · {formattedPercent}</small>
      </span>
    </div>
  );
}

export default Intelligence;
