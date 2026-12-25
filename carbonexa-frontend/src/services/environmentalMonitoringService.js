export const ENVIRONMENTAL_PARAMETERS = [
  { id: 'pm25', label: 'PM2.5', unit: 'µg/m³', defaultThreshold: 60 },
  { id: 'pm10', label: 'PM10', unit: 'µg/m³', defaultThreshold: 80 },
  { id: 'so2', label: 'SO₂', unit: 'µg/m³', defaultThreshold: 80 },
  { id: 'no2', label: 'NO₂', unit: 'µg/m³', defaultThreshold: 80 },
  { id: 'waterTurbidity', label: 'Water turbidity', unit: 'NTU', defaultThreshold: 30 },
];

export const DEFAULT_ENVIRONMENTAL_THRESHOLDS = Object.fromEntries(
  ENVIRONMENTAL_PARAMETERS.map(({ id, defaultThreshold }) => [id, defaultThreshold]),
);
export const ENVIRONMENTAL_ALERT_HISTORY_KEY = 'carbonexa-environmental-alert-history';

export function normalizeEnvironmentalThresholds(value) {
  return Object.fromEntries(ENVIRONMENTAL_PARAMETERS.map(({ id, defaultThreshold }) => {
    const rawThreshold = value?.[id];
    const threshold = Number(rawThreshold);
    const hasValue = typeof rawThreshold === 'number'
      || (typeof rawThreshold === 'string' && rawThreshold.trim() !== '');
    return [id, hasValue && Number.isFinite(threshold) && threshold >= 0 && threshold <= 1_000_000
      ? threshold
      : defaultThreshold];
  }));
}

export function evaluateEnvironmentalAlerts(dataset, thresholds = DEFAULT_ENVIRONMENTAL_THRESHOLDS) {
  const sectorNames = new Map(
    dataset.geojson.features.map((feature) => [feature.id, feature.properties.name]),
  );
  const normalizedThresholds = normalizeEnvironmentalThresholds(thresholds);

  return (dataset.environmentalReadings || []).flatMap((reading) => {
    const parameter = ENVIRONMENTAL_PARAMETERS.find((item) => item.id === reading.parameter);
    const threshold = normalizedThresholds[reading.parameter];
    if (!parameter || !Number.isFinite(reading.value) || reading.value <= threshold) return [];

    return [{
      ...reading,
      parameterLabel: parameter.label,
      threshold,
      thresholdUnit: parameter.unit,
      sectorName: sectorNames.get(reading.sectorId) || 'Unknown sector',
      exceedancePercent: threshold === 0 ? 100 : Math.round(((reading.value - threshold) / threshold) * 100),
      severity: reading.value >= threshold * 1.25 ? 'High' : 'Review',
      source: `${dataset.name} · synthetic environmental telemetry`,
    }];
  });
}

export function loadEnvironmentalAlertHistory(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(ENVIRONMENTAL_ALERT_HISTORY_KEY) || '[]');
    if (!Array.isArray(saved)) {
      return { history: [], error: 'Saved alert history has an invalid format.' };
    }
    return {
      history: saved.filter((entry) => entry && typeof entry.alertId === 'string' && typeof entry.timestamp === 'string').slice(0, 100),
      error: '',
    };
  } catch {
    return { history: [], error: 'Alert history could not be read from this browser.' };
  }
}

export function persistEnvironmentalAlertHistory(history, storage = globalThis.localStorage) {
  try {
    storage.setItem(ENVIRONMENTAL_ALERT_HISTORY_KEY, JSON.stringify(history));
    return '';
  } catch {
    return 'Alert history could not be saved in this browser.';
  }
}

export function reconcileEnvironmentalAlertHistory(history, datasetId, datasetName, activeAlerts, timestamp = new Date().toISOString()) {
  const latestStatusByAlert = new Map();
  history
    .filter((entry) => entry.datasetId === datasetId)
    .slice()
    .reverse()
    .forEach((entry) => latestStatusByAlert.set(entry.alertId, entry.status));

  const next = [...history];
  let changed = false;
  const activeById = new Map(activeAlerts.map((alert) => [alert.id, alert]));

  activeAlerts.forEach((alert) => {
    if (latestStatusByAlert.get(alert.id) === 'active') return;
    next.unshift({
      id: `${alert.id}:${timestamp}`,
      alertId: alert.id,
      datasetId,
      datasetName,
      sectorName: alert.sectorName,
      parameterLabel: alert.parameterLabel,
      value: alert.value,
      threshold: alert.threshold,
      unit: alert.unit,
      status: 'active',
      timestamp,
    });
    changed = true;
  });

  latestStatusByAlert.forEach((status, alertId) => {
    if (status !== 'active' || activeById.has(alertId)) return;
    const previous = history.find((entry) => entry.datasetId === datasetId && entry.alertId === alertId);
    if (!previous) return;
    next.unshift({
      ...previous,
      id: `${alertId}:resolved:${timestamp}`,
      status: 'resolved',
      timestamp,
    });
    changed = true;
  });

  return changed ? next.slice(0, 100) : history;
}
