const feature = (id, properties, coordinates) => ({
  type: 'Feature',
  id,
  properties,
  geometry: { type: 'Polygon', coordinates: [coordinates] },
});

export const miningDatasets = [
  {
    id: 'open-cast-a',
    name: 'Open-Cast Ore Block A',
    mineral: 'Iron ore',
    provenance: 'Illustrative CARBONEXA demo dataset · synthetic survey and telemetry values',
    geojson: {
      type: 'FeatureCollection',
      features: [
        feature('sector-a1', { name: 'Sector A1 · North Ridge', grade: 3.4, waterRisk: 22, dust: 74, dustLimit: 80, emissions: 86, emissionsLimit: 90, anomaly: false, production: 4200, dispatch: 3980 }, [[85.12, 22.82], [85.16, 22.83], [85.17, 22.79], [85.13, 22.77], [85.12, 22.82]]),
        feature('sector-a2', { name: 'Sector A2 · East Bench', grade: 2.1, waterRisk: 68, dust: 93, dustLimit: 80, emissions: 102, emissionsLimit: 90, anomaly: true, production: 3650, dispatch: 3400 }, [[85.18, 22.81], [85.22, 22.82], [85.23, 22.78], [85.19, 22.76], [85.18, 22.81]]),
        feature('sector-a3', { name: 'Sector A3 · South Cut', grade: 2.8, waterRisk: 41, dust: 79, dustLimit: 80, emissions: 88, emissionsLimit: 90, anomaly: true, production: 2980, dispatch: 2840 }, [[85.14, 22.76], [85.18, 22.77], [85.19, 22.73], [85.15, 22.72], [85.14, 22.76]]),
        feature('sector-a4', { name: 'Sector A4 · West Spur', grade: 1.7, waterRisk: 31, dust: 69, dustLimit: 80, emissions: 77, emissionsLimit: 90, anomaly: false, production: 2210, dispatch: 2090 }, [[85.08, 22.79], [85.12, 22.80], [85.13, 22.76], [85.09, 22.75], [85.08, 22.79]]),
      ],
    },
    boreholes: [
      { id: 'BH-A-104', sectorId: 'sector-a1', name: 'BH-A-104', longitude: 85.143, latitude: 22.802, depth: 148, strata: 'Laterite / Banded iron formation / Shale', grade: 3.6, anomaly: false, verified: true },
      { id: 'BH-A-117', sectorId: 'sector-a2', name: 'BH-A-117', longitude: 85.207, latitude: 22.795, depth: 126, strata: 'Soil / Ferruginous shale / Ore horizon', grade: 2.4, anomaly: true, verified: true },
      { id: 'BH-A-122', sectorId: 'sector-a3', name: 'BH-A-122', longitude: 85.166, latitude: 22.746, depth: 113, strata: 'Laterite / Quartzite / Ore horizon', grade: 2.9, anomaly: true, verified: false },
      { id: 'BH-A-131', sectorId: 'sector-a4', name: 'BH-A-131', longitude: 85.101, latitude: 22.777, depth: 96, strata: 'Soil / Shale / Quartzite', grade: 1.8, anomaly: false, verified: true },
    ],
    environmentalReadings: [
      { id: 'ENV-A1-PM25-01', sectorId: 'sector-a1', parameter: 'pm25', value: 48, unit: 'µg/m³', verified: true, recordedAt: '2026-11-28T08:30:00Z' },
      { id: 'ENV-A1-PM10-01', sectorId: 'sector-a1', parameter: 'pm10', value: 76, unit: 'µg/m³', verified: true, recordedAt: '2026-11-28T08:30:00Z' },
      { id: 'ENV-A2-PM25-01', sectorId: 'sector-a2', parameter: 'pm25', value: 64, unit: 'µg/m³', verified: true, recordedAt: '2026-11-28T08:35:00Z' },
      { id: 'ENV-A2-PM10-01', sectorId: 'sector-a2', parameter: 'pm10', value: 93, unit: 'µg/m³', verified: true, recordedAt: '2026-11-28T08:35:00Z' },
      { id: 'ENV-A2-SO2-01', sectorId: 'sector-a2', parameter: 'so2', value: 86, unit: 'µg/m³', verified: false, recordedAt: '2026-11-28T08:35:00Z' },
      { id: 'ENV-A3-NO2-01', sectorId: 'sector-a3', parameter: 'no2', value: 84, unit: 'µg/m³', verified: true, recordedAt: '2026-11-28T08:40:00Z' },
      { id: 'ENV-A3-WATER-01', sectorId: 'sector-a3', parameter: 'waterTurbidity', value: 34, unit: 'NTU', verified: false, recordedAt: '2026-11-28T08:40:00Z' },
    ],
    metrics: {
      productionTonnes: 13040, dispatchTonnes: 12310, closingStockTonnes: 6840,
      scope1Tonnes: 1280, scope2Tonnes: 310, fleetUtilization: 82,
      reclamationPercent: 63, safeguardsComplete: 8, safeguardsTotal: 10,
      communityPrograms: 4, safetyIncidents: 1,
      air: { pm25: 48, pm25Limit: 60, pm10: 76, pm10Limit: 80, limit: 80, unit: 'µg/m³' },
      water: { turbidity: 26, limit: 30, unit: 'NTU' },
      noise: { db: 72, limit: 75, unit: 'dB(A)' },
      rainfallMm: 42, fuelMix: 'diesel',
      dataQuality: { production: true, dispatch: true, stock: false, emissions: true, safeguards: true },
    },
  },
  {
    id: 'multi-seam-b',
    name: 'Multi-Seam Block B',
    mineral: 'Thermal coal',
    provenance: 'Illustrative CARBONEXA demo dataset · synthetic survey and telemetry values',
    geojson: {
      type: 'FeatureCollection',
      features: [
        feature('sector-b1', { name: 'Seam B1 · Upper Bench', grade: 2.9, waterRisk: 58, dust: 82, dustLimit: 80, emissions: 91, emissionsLimit: 90, anomaly: true, production: 5120, dispatch: 4860 }, [[85.34, 22.96], [85.39, 22.97], [85.40, 22.93], [85.35, 22.92], [85.34, 22.96]]),
        feature('sector-b2', { name: 'Seam B2 · Central Panel', grade: 2.5, waterRisk: 29, dust: 71, dustLimit: 80, emissions: 84, emissionsLimit: 90, anomaly: false, production: 4730, dispatch: 4550 }, [[85.41, 22.95], [85.46, 22.96], [85.47, 22.92], [85.42, 22.91], [85.41, 22.95]]),
        feature('sector-b3', { name: 'Seam B3 · South Extension', grade: 1.9, waterRisk: 76, dust: 96, dustLimit: 80, emissions: 108, emissionsLimit: 90, anomaly: true, production: 3380, dispatch: 3090 }, [[85.37, 22.90], [85.42, 22.91], [85.43, 22.87], [85.38, 22.86], [85.37, 22.90]]),
      ],
    },
    boreholes: [
      { id: 'BH-B-204', sectorId: 'sector-b1', name: 'BH-B-204', longitude: 85.372, latitude: 22.944, depth: 184, strata: 'Alluvium / Sandstone / Upper coal seam / Shale', grade: 3.1, anomaly: true, verified: true },
      { id: 'BH-B-219', sectorId: 'sector-b2', name: 'BH-B-219', longitude: 85.445, latitude: 22.936, depth: 132, strata: 'Soil / Sandstone / Middle coal seam', grade: 2.7, anomaly: false, verified: true },
      { id: 'BH-B-226', sectorId: 'sector-b3', name: 'BH-B-226', longitude: 85.401, latitude: 22.886, depth: 121, strata: 'Alluvium / Shale / Lower coal seam', grade: 2.0, anomaly: true, verified: false },
    ],
    environmentalReadings: [
      { id: 'ENV-B1-PM25-01', sectorId: 'sector-b1', parameter: 'pm25', value: 56, unit: 'µg/m³', verified: true, recordedAt: '2026-11-28T09:10:00Z' },
      { id: 'ENV-B1-SO2-01', sectorId: 'sector-b1', parameter: 'so2', value: 73, unit: 'µg/m³', verified: true, recordedAt: '2026-11-28T09:10:00Z' },
      { id: 'ENV-B2-WATER-01', sectorId: 'sector-b2', parameter: 'waterTurbidity', value: 24, unit: 'NTU', verified: true, recordedAt: '2026-11-28T09:15:00Z' },
      { id: 'ENV-B3-PM10-01', sectorId: 'sector-b3', parameter: 'pm10', value: 96, unit: 'µg/m³', verified: true, recordedAt: '2026-11-28T09:20:00Z' },
      { id: 'ENV-B3-NO2-01', sectorId: 'sector-b3', parameter: 'no2', value: 91, unit: 'µg/m³', verified: true, recordedAt: '2026-11-28T09:20:00Z' },
      { id: 'ENV-B3-WATER-01', sectorId: 'sector-b3', parameter: 'waterTurbidity', value: 38, unit: 'NTU', verified: false, recordedAt: '2026-11-28T09:20:00Z' },
    ],
    metrics: {
      productionTonnes: 13230, dispatchTonnes: 12500, closingStockTonnes: 7310,
      scope1Tonnes: 1760, scope2Tonnes: 420, fleetUtilization: 88,
      reclamationPercent: 48, safeguardsComplete: 7, safeguardsTotal: 10,
      communityPrograms: 3, safetyIncidents: 2,
      air: { pm25: 56, pm25Limit: 60, pm10: 84, pm10Limit: 80, limit: 80, unit: 'µg/m³' },
      water: { turbidity: 33, limit: 30, unit: 'NTU' },
      noise: { db: 74, limit: 75, unit: 'dB(A)' },
      rainfallMm: 68, fuelMix: 'diesel',
      dataQuality: { production: true, dispatch: true, stock: true, emissions: false, safeguards: true },
    },
  },
];

export const getMiningDataset = (datasetId) => (
  miningDatasets.find((dataset) => dataset.id === datasetId) || miningDatasets[0]
);