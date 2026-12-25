import { useEffect, useSyncExternalStore } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, MapPin } from 'lucide-react';
import {
  loadEnvironmentalAlertHistory,
  persistEnvironmentalAlertHistory,
  reconcileEnvironmentalAlertHistory,
} from '../services/environmentalMonitoringService';
import './EnvironmentalAlertsPanel.css';

let historySnapshot;
const historyListeners = new Set();

const getHistorySnapshot = () => {
  if (!historySnapshot) historySnapshot = loadEnvironmentalAlertHistory();
  return historySnapshot;
};

const subscribeToHistory = (listener) => {
  historyListeners.add(listener);
  return () => historyListeners.delete(listener);
};

const publishHistory = (nextSnapshot) => {
  historySnapshot = nextSnapshot;
  historyListeners.forEach((listener) => listener());
};

const syncAlertHistory = (dataset, alerts) => {
  const current = getHistorySnapshot();
  const updatedHistory = reconcileEnvironmentalAlertHistory(
    current.history,
    dataset.id,
    dataset.name,
    alerts,
  );
  if (updatedHistory === current.history) return;

  const error = persistEnvironmentalAlertHistory(updatedHistory);
  publishHistory({
    history: error ? current.history : updatedHistory,
    error,
  });
};

function EnvironmentalAlertsPanel({ dataset, alerts, onSelectSector }) {
  const historyState = useSyncExternalStore(
    subscribeToHistory,
    getHistorySnapshot,
    getHistorySnapshot,
  );

  useEffect(() => {
    syncAlertHistory(dataset, alerts);
  }, [alerts, dataset]);

  return (
    <section className="intelligence-card environmental-alert-panel" aria-labelledby="environmental-alert-title">
      <header className="environmental-alert-heading">
        <div>
          <span className="intelligence-eyebrow"><AlertTriangle size={14} /> ENVIRONMENTAL MONITORING</span>
          <h2 id="environmental-alert-title">Threshold alerts</h2>
          <p>Configured limits compared with sample readings for {dataset.name}. Select an alert to focus its sector in Scenario Lab.</p>
        </div>
        <strong className={alerts.length ? 'environmental-alert-count has-alerts' : 'environmental-alert-count'}>
          {alerts.length} active
        </strong>
      </header>

      <p className="environmental-alert-disclaimer">
        Demo telemetry only. Alerts use the limits in Settings and do not represent live monitoring or regulatory determinations.
      </p>

      {alerts.length ? (
        <ul className="environmental-alert-list">
          {alerts.map((alert) => (
            <li key={alert.id}>
              <button
                type="button"
                aria-label={`Focus ${alert.sectorName} in Scenario Lab`}
                onClick={() => onSelectSector(alert.sectorId)}
              >
                <span className={`environmental-alert-severity is-${alert.severity.toLowerCase()}`}>
                  <AlertTriangle size={14} /> {alert.severity}
                </span>
                <span className="environmental-alert-detail">
                  <strong>{alert.parameterLabel} · {alert.sectorName}</strong>
                  <small>{alert.value} {alert.unit} measured · {alert.threshold} {alert.thresholdUnit} limit · +{alert.exceedancePercent}%</small>
                  <small>Source {alert.id} · {alert.verified ? 'sample reading marked verified' : 'unverified sample reading'}</small>
                </span>
                <MapPin size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="environmental-alert-empty"><CheckCircle2 size={16} /> No sample readings exceed the configured thresholds.</p>
      )}

      <details className="environmental-alert-history">
        <summary><Clock3 size={14} /> Alert history <span>{historyState.history.length}</span></summary>
        {historyState.error && <p role="alert">{historyState.error}</p>}
        {historyState.history.length ? (
          <ul>
            {historyState.history.slice(0, 8).map((entry) => (
              <li key={entry.id}>
                <span className={entry.status === 'active' ? 'history-active' : 'history-resolved'}>
                  {entry.status === 'active' ? 'Triggered' : 'Resolved'}
                </span>
                <span>{entry.parameterLabel} · {entry.sectorName} · {entry.value} {entry.unit} (limit {entry.threshold} {entry.unit})</span>
                <time dateTime={entry.timestamp}>{new Date(entry.timestamp).toLocaleString()}</time>
              </li>
            ))}
          </ul>
        ) : <p>No threshold changes have been recorded in this browser.</p>}
      </details>
    </section>
  );
}

export default EnvironmentalAlertsPanel;
