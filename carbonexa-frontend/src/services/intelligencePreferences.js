import { miningDatasets } from '../data/miningIntelligenceData.js';
import { DEFAULT_ENVIRONMENTAL_THRESHOLDS, normalizeEnvironmentalThresholds } from './environmentalMonitoringService.js';

export const INTELLIGENCE_SETTINGS_UPDATED_EVENT = 'carbonexa-intelligence-settings-updated';

export const GIS_QUICK_PROMPTS = [
  'Highlight high-grade ore zones with low water risk',
  'Show sectors exceeding dust or emission thresholds',
  'Filter boreholes deeper than 120m with anomaly alerts',
];

export const loadIntelligencePreferences = () => {
  const fallbackDatasetId = miningDatasets[0].id;
  const defaults = {
    defaultMiningDatasetId: fallbackDatasetId,
    showGeologySectors: true,
    showBoreholeMarkers: true,
    defaultGISQuery: '',
    environmentalThresholds: DEFAULT_ENVIRONMENTAL_THRESHOLDS,
  };

  try {
    const savedSettings = JSON.parse(localStorage.getItem('carbonexa-settings') || '{}');
    if (!savedSettings || typeof savedSettings !== 'object' || Array.isArray(savedSettings)) return defaults;

    return {
      defaultMiningDatasetId: miningDatasets.some((dataset) => dataset.id === savedSettings.defaultMiningDatasetId)
        ? savedSettings.defaultMiningDatasetId
        : fallbackDatasetId,
      showGeologySectors: typeof savedSettings.showGeologySectors === 'boolean'
        ? savedSettings.showGeologySectors
        : defaults.showGeologySectors,
      showBoreholeMarkers: typeof savedSettings.showBoreholeMarkers === 'boolean'
        ? savedSettings.showBoreholeMarkers
        : defaults.showBoreholeMarkers,
      defaultGISQuery: GIS_QUICK_PROMPTS.includes(savedSettings.defaultGISQuery)
        ? savedSettings.defaultGISQuery
        : defaults.defaultGISQuery,
      environmentalThresholds: normalizeEnvironmentalThresholds(savedSettings.environmentalThresholds),
    };
  } catch {
    return defaults;
  }
};
