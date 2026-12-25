export function parseGeospatialQuery(query, role) {
  const text = query.trim();
  const criteria = {};
  const reasons = [];
  if (/\b(high[- ]grade|rich ore|grade above)\b/i.test(text)) {
    criteria.minGrade = 2.5;
    reasons.push('grade ≥ 2.5%');
  }
  if (/\b(low[- ]water|low water|water risk)\b/i.test(text)) {
    criteria.maxWaterRisk = 35;
    reasons.push('water risk ≤ 35');
  }
  if (/\b(dust|pm2?\.?5|pm10)\b/i.test(text) && /\b(exceed(?:s|ed|ing)?|above|over|high|thresholds?|alert)\b/i.test(text)) {
    criteria.dustExceeded = true;
    reasons.push('dust above its sample threshold');
  }
  if (/\b(emission|emissions|scope 1|scope 2|carbon)\b/i.test(text) && /\b(exceed(?:s|ed|ing)?|above|over|high|thresholds?|alert)\b/i.test(text)) {
    criteria.emissionsExceeded = true;
    reasons.push('emissions above the sample threshold');
  }
  const depthMatch = text.match(/\b(?:deeper|depth)\s+(?:than|over|above)?\s*(\d{2,4})\s*m?\b/i);
  if (depthMatch) {
    criteria.minDepth = Number(depthMatch[1]);
    reasons.push(`borehole depth ≥ ${criteria.minDepth} m`);
  }
  if (/\b(anomal(?:y|ies|ous)|alert)\b/i.test(text)) {
    criteria.anomaliesOnly = true;
    reasons.push('anomaly flagged');
  }

  if (!text || !Object.keys(criteria).length) {
    return {
      status: 'needs-clarification',
      criteria: {},
      message: 'I could not identify a clear spatial filter. Try specifying grade, water risk, dust/emissions thresholds, borehole depth, or anomaly status.',
      suggestions: [
        'Highlight high-grade ore zones with low water risk',
        'Show sectors exceeding dust or emission thresholds',
        'Filter boreholes deeper than 120m with anomaly alerts',
      ],
      provenance: 'Prompt parser · demonstration data',
      role,
    };
  }

  return {
    status: 'matched',
    criteria,
    summary: reasons.join(' · '),
    provenance: 'Deterministic prompt parser · illustrative block GeoJSON and synthetic telemetry',
    role,
  };
}

const validGISCriteria = {
  minGrade: (value) => Number.isFinite(value) && value >= 0 && value <= 100,
  maxWaterRisk: (value) => Number.isFinite(value) && value >= 0 && value <= 100,
  minDepth: (value) => Number.isFinite(value) && value >= 0 && value <= 10000,
  dustExceeded: (value) => typeof value === 'boolean',
  emissionsExceeded: (value) => typeof value === 'boolean',
  anomaliesOnly: (value) => typeof value === 'boolean',
};

const clarificationSuggestions = [
  'Highlight high-grade ore zones with low water risk',
  'Show sectors exceeding dust or emission thresholds',
  'Filter boreholes deeper than 120m with anomaly alerts',
];

export function parseGeminiGISResponse(text, role) {
  const trimmedText = typeof text === 'string' ? text.trim() : '';
  const fencedJSON = trimmedText.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  let response;
  try {
    response = JSON.parse(fencedJSON ? fencedJSON[1] : trimmedText);
  } catch {
    throw new Error('Gemini returned an unreadable GIS query. Please rephrase it and try again.');
  }

  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    throw new Error('Gemini returned an invalid GIS query response. Please try again.');
  }

  if (response.status === 'needs-clarification') {
    if (
      !response.criteria
      || typeof response.criteria !== 'object'
      || Array.isArray(response.criteria)
      || Object.keys(response.criteria).length
    ) {
      throw new Error('Gemini returned invalid clarification details. Please try again.');
    }
    return {
      status: 'needs-clarification',
      criteria: {},
      message: typeof response.message === 'string' && response.message.trim()
        ? response.message.trim().slice(0, 300)
        : 'I could not identify a clear spatial filter. Try specifying grade, water risk, dust/emissions thresholds, borehole depth, or anomaly status.',
      suggestions: Array.isArray(response.suggestions)
        ? response.suggestions
          .filter((item) => typeof item === 'string' && item.trim())
          .slice(0, 3)
          .map((item) => item.trim().slice(0, 160))
        : clarificationSuggestions,
      provenance: 'Gemini AI query interpretation · illustrative dataset',
      role,
    };
  }

  if (response.status !== 'matched' || !response.criteria || typeof response.criteria !== 'object' || Array.isArray(response.criteria)) {
    throw new Error('Gemini returned an invalid GIS query response. Please try again.');
  }

  const criteriaEntries = Object.entries(response.criteria);
  if (!criteriaEntries.length || criteriaEntries.some(([key, value]) => (
    !Object.hasOwn(validGISCriteria, key) || !validGISCriteria[key](value)
  ))) {
    throw new Error('Gemini returned unsupported GIS filters. Please rephrase your query and try again.');
  }

  if (typeof response.summary !== 'string' || !response.summary.trim()) {
    throw new Error('Gemini did not provide a valid summary for the GIS filters. Please try again.');
  }

  return {
    status: 'matched',
    criteria: Object.fromEntries(criteriaEntries),
    summary: response.summary.trim().slice(0, 300),
    provenance: 'Gemini AI interpreted the request · filters applied to illustrative block data and synthetic telemetry',
    role,
  };
}

export function matchesGeologyFeature(feature, criteria) {
  const properties = feature.properties;
  return (criteria.minGrade === undefined || properties.grade >= criteria.minGrade)
    && (criteria.maxWaterRisk === undefined || properties.waterRisk <= criteria.maxWaterRisk)
    && (!criteria.dustExceeded || properties.dust > properties.dustLimit)
    && (!criteria.emissionsExceeded || properties.emissions > properties.emissionsLimit)
    && (!criteria.anomaliesOnly || properties.anomaly);
}
