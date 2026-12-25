import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookmarkPlus, ChevronDown, Download, FileUp, Layers3, LoaderCircle, MapPin, MapPinned, Pencil, Play, RotateCcw, Search, Sparkles, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getGeminiGISStatus, matchesGeologyFeature, queryGeospatialData } from '../services/geospatialQueryService';
import { rolePermissions, roles } from '../services/rbac';
import useActiveRole from '../hooks/useActiveRole';
import { runRoleFunction } from '../services/roleFunctionRegistry';
import { GIS_QUICK_PROMPTS } from '../services/intelligencePreferences';
import {
  buildGISQueryResultsCsv,
  GIS_PRESET_CATEGORIES,
  loadGISQueryPresets,
  persistGISQueryPresets,
} from '../services/gisQueryPresetService';
import OpenStreetMapMineMap from './OpenStreetMapMineMap';
import './MiningIntelligenceWorkbench.css';

const pointMatches = (point, criteria) => (
  (criteria.minGrade === undefined || point.grade >= criteria.minGrade)
  && (criteria.minDepth === undefined || point.depth >= criteria.minDepth)
  && (!criteria.anomaliesOnly || point.anomaly)
);

function MiningIntelligenceWorkbench({
  dataset,
  role,
  selectedSectorId,
  onSelectSector,
  showGeologySectors = true,
  showBoreholeMarkers = true,
  defaultGISQuery = '',
  environmentalAlertSectorIds = [],
}) {
  const [query, setQuery] = useState(defaultGISQuery);
  const [result, setResult] = useState(null);
  const [queryError, setQueryError] = useState('');
  const [presetLoadState] = useState(loadGISQueryPresets);
  const [presets, setPresets] = useState(presetLoadState.presets);
  const [presetName, setPresetName] = useState('');
  const [presetCategory, setPresetCategory] = useState('Geology');
  const [presetQuery, setPresetQuery] = useState('');
  const [editingPresetId, setEditingPresetId] = useState('');
  const [presetCategoryFilter, setPresetCategoryFilter] = useState('All');
  const [presetError, setPresetError] = useState(presetLoadState.error);
  const [presetMessage, setPresetMessage] = useState('');
  const [exportMessage, setExportMessage] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [loading, setLoading] = useState(false);
  const [geminiStatus, setGeminiStatus] = useState('checking');
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [uploadPreview, setUploadPreview] = useState('');
  const [annotations, setAnnotations] = useState([]);
  const [annotationDraft, setAnnotationDraft] = useState('');
  const [mapZoom, setMapZoom] = useState(1);
  const [boreholeSearch, setBoreholeSearch] = useState('');
  const [selectedBoreholeId, setSelectedBoreholeId] = useState('');
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [mobileResultsOpen, setMobileResultsOpen] = useState(false);
  const [layerOverrides, setLayerOverrides] = useState({});
  const layers = {
    geology: layerOverrides.geology ?? showGeologySectors,
    boreholes: layerOverrides.boreholes ?? showBoreholeMarkers,
    environmentalAlerts: layerOverrides.environmentalAlerts ?? true,
  };
  const { activeRole, canAccess, hasFunction } = useActiveRole(role);
  const canAnnotate = canAccess('gis', 'write');
  const canUploadGeology = canAccess('gis', 'write') && (
    rolePermissions[role]?.uploadGeology
    || hasFunction('uploadSurveyBoundary')
    || hasFunction('uploadGeotechInspection')
    || hasFunction('saveOreBodyLayer')
  );

  useEffect(() => {
    let active = true;
    getGeminiGISStatus()
      .then((configured) => {
        if (active) setGeminiStatus(configured ? 'configured' : 'unavailable');
      })
      .catch(() => {
        if (active) setGeminiStatus('unavailable');
      });

    return () => {
      active = false;
    };
  }, []);

  const criteria = result?.status === 'matched' ? result.criteria : null;
  const filteredBoreholes = useMemo(() => {
    if (!criteria) return dataset.boreholes;
    return dataset.boreholes.filter((hole) => pointMatches(hole, criteria));
  }, [criteria, dataset.boreholes]);
  const matchedSectors = useMemo(() => {
    const features = dataset.geojson.features;
    if (!criteria) return features;
    const boreholeCriteria = criteria.minDepth !== undefined
      || criteria.minGrade !== undefined
      || criteria.anomaliesOnly;
    return features.filter((item) => {
      const sectorPass = matchesGeologyFeature(item, { ...criteria, anomaliesOnly: false });
      if (!sectorPass) return false;
      if (!boreholeCriteria) return true;
      return dataset.boreholes.some((hole) => (
        hole.sectorId === item.id && pointMatches(hole, criteria)
      )) || (criteria.minDepth === undefined && item.properties.anomaly && criteria.anomaliesOnly);
    });
  }, [criteria, dataset]);
  const matchedBoreholes = useMemo(() => (
    filteredBoreholes.filter((hole) => (
      !criteria || matchedSectors.some((sector) => sector.id === hole.sectorId)
    ))
  ), [criteria, filteredBoreholes, matchedSectors]);
  const selectedBorehole = useMemo(
    () => dataset.boreholes.find((hole) => hole.id === selectedBoreholeId) || null,
    [dataset.boreholes, selectedBoreholeId],
  );
  const selectedSector = useMemo(
    () => dataset.geojson.features.find((feature) => feature.id === selectedSectorId) || null,
    [dataset.geojson.features, selectedSectorId],
  );
  const boreholeCountsBySector = useMemo(() => dataset.boreholes.reduce((counts, hole) => {
    counts.set(hole.sectorId, (counts.get(hole.sectorId) || 0) + 1);
    return counts;
  }, new Map()), [dataset.boreholes]);
  const filteredBoreholeRecords = useMemo(() => {
    const searchTerm = boreholeSearch.trim().toLocaleLowerCase();
    if (!searchTerm) return dataset.boreholes;
    return dataset.boreholes.filter((hole) => {
      const sector = dataset.geojson.features.find((feature) => feature.id === hole.sectorId);
      return [
        hole.id,
        hole.name,
        hole.latitude,
        hole.longitude,
        hole.depth,
        hole.strata,
        sector?.properties.name,
      ].some((value) => String(value ?? '').toLocaleLowerCase().includes(searchTerm));
    });
  }, [boreholeSearch, dataset.boreholes, dataset.geojson.features]);
  const mapBoreholes = useMemo(() => {
    const visibleQueryMatches = criteria ? matchedBoreholes : dataset.boreholes;
    if (!selectedBorehole || visibleQueryMatches.some((hole) => hole.id === selectedBorehole.id)) {
      return visibleQueryMatches;
    }
    return [...visibleQueryMatches, selectedBorehole];
  }, [criteria, dataset.boreholes, matchedBoreholes, selectedBorehole]);
  const matchedSectorIds = useMemo(() => matchedSectors.map((item) => item.id), [matchedSectors]);
  const focusSectorIds = useMemo(
    () => criteria && matchedSectorIds.length ? matchedSectorIds : [],
    [criteria, matchedSectorIds]
  );
  const mapFocusSectorIds = selectedBorehole ? [selectedBorehole.sectorId] : focusSectorIds;
  const sectorCount = dataset.geojson.features.length;
  const flaggedSectorCount = dataset.geojson.features.filter((feature) => feature.properties.anomaly).length;
  const averageGrade = sectorCount
    ? dataset.geojson.features.reduce((sum, feature) => sum + Number(feature.properties.grade || 0), 0) / sectorCount
    : 0;

  const selectSector = (sectorId) => {
    setSelectedBoreholeId('');
    onSelectSector(sectorId);
  };

  const selectBorehole = (hole) => {
    setSelectedBoreholeId(hole.id);
    setLayerOverrides((current) => ({ ...current, boreholes: true }));
    onSelectSector(hole.sectorId);
  };

  const updateLayer = (layer, visible) => {
    setLayerOverrides((current) => ({ ...current, [layer]: visible }));
  };

  const executeQuery = async (queryText) => {
    const normalizedQuery = queryText.trim();
    if (!normalizedQuery) return;
    setQuery(normalizedQuery);
    setLoading(true);
    setQueryError('');
    try {
      const parsed = await queryGeospatialData(normalizedQuery, role);
      setResult(parsed);
      if (parsed.status === 'matched') {
        const depthOnly = parsed.criteria.minDepth !== undefined
          || parsed.criteria.anomaliesOnly;
        const matchingSector = dataset.geojson.features.find((item) => (
          matchesGeologyFeature(item, { ...parsed.criteria, anomaliesOnly: false })
            && (depthOnly
              ? dataset.boreholes.some((hole) => hole.sectorId === item.id && pointMatches(hole, parsed.criteria))
                || (parsed.criteria.minDepth === undefined && parsed.criteria.anomaliesOnly && item.properties.anomaly)
              : true)
        ));
        if (matchingSector) selectSector(matchingSector.id);
      }
    } catch (error) {
      setQueryError(error.message || 'The GIS query could not be completed. Try one of the sample prompts.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const submitQuery = (event) => {
    event.preventDefault();
    executeQuery(query);
  };

  const persistPresets = (nextPresets, successMessage) => {
    const error = persistGISQueryPresets(nextPresets);
    if (error) {
      setPresetError(error);
      setPresetMessage('');
      return false;
    }
    setPresets(nextPresets);
    setPresetError('');
    setPresetMessage(successMessage);
    return true;
  };

  const savePreset = (event) => {
    event.preventDefault();
    const normalizedName = presetName.trim();
    const normalizedQuery = presetQuery.trim();
    if (!normalizedName || !normalizedQuery) {
      setPresetError('Enter a preset name and a GIS query before saving.');
      setPresetMessage('');
      return;
    }
    const timestamp = new Date().toISOString();
    const preset = {
      id: editingPresetId || `${Date.now()}-${presets.length}`,
      name: normalizedName,
      category: presetCategory,
      query: normalizedQuery,
      updatedAt: timestamp,
    };
    const nextPresets = editingPresetId
      ? presets.map((item) => item.id === editingPresetId ? preset : item)
      : [preset, ...presets].slice(0, 100);
    if (persistPresets(nextPresets, editingPresetId ? 'GIS preset updated.' : 'GIS preset saved.')) {
      setEditingPresetId('');
      setPresetName('');
      setPresetQuery('');
    }
  };

  const editPreset = (preset) => {
    setEditingPresetId(preset.id);
    setPresetName(preset.name);
    setPresetCategory(preset.category);
    setPresetQuery(preset.query);
    setPresetError('');
    setPresetMessage('');
  };

  const deletePreset = (presetId) => {
    if (persistPresets(presets.filter((item) => item.id !== presetId), 'GIS preset deleted.')) {
      if (editingPresetId === presetId) {
        setEditingPresetId('');
        setPresetName('');
        setPresetQuery('');
      }
    }
  };

  const exportResults = () => {
    if (result?.status !== 'matched') return;
    try {
      const csv = buildGISQueryResultsCsv({
        dataset,
        query,
        result,
        sectors: matchedSectors,
        boreholes: matchedBoreholes,
      });
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `carbonexa-gis-results-${dataset.id}-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setExportMessage('Filtered GIS results exported as CSV.');
    } catch (error) {
      setExportMessage(error.message || 'The GIS results could not be exported.');
    }
  };

  const handleUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    if (!canAccess('gis', 'write')) {
      setUploadError('Your active role has read-only GIS access.');
      event.target.value = '';
      return;
    }
    const uploadFn = hasFunction('uploadSurveyBoundary')
      ? 'uploadSurveyBoundary'
      : hasFunction('uploadGeotechInspection')
        ? 'uploadGeotechInspection'
        : hasFunction('uploadAssayOrCorePdf')
          ? 'uploadAssayOrCorePdf'
          : 'uploadSurveyBoundary';
    const roleResult = runRoleFunction(activeRole.id, uploadFn, {
      file: files[0],
      format: files[0].name.split('.').pop()?.toLowerCase() || 'csv',
    });
    if (!roleResult.ok) {
      setUploadError(roleResult.error || 'Upload is not authorized for this role.');
      event.target.value = '';
      return;
    }
    setUploadedFiles((current) => [...files.map((file) => file.name), ...current].slice(0, 5));
    setUploadError('');
    try {
      const preview = (await files[0].text()).split(/\r?\n/).slice(0, 5).join('\n');
      setUploadPreview(`${files[0].name}\n${preview}`);
    } catch (error) {
      setUploadError(error.message || 'The selected geology log could not be read.');
    } finally {
      event.target.value = '';
    }
  };

  const addAnnotation = (event) => {
    event.preventDefault();
    if (!canAnnotate) return;
    const value = annotationDraft.trim();
    if (!value) return;
    if (hasFunction('saveOreBodyLayer')) {
      runRoleFunction(activeRole.id, 'saveOreBodyLayer', {
        name: value,
        geoJsonFeature: {
          type: 'Feature',
          properties: { sectorId: selectedSectorId, note: value },
          geometry: null,
        },
      });
    }
    setAnnotations((current) => [...current, {
      id: `${Date.now()}-${current.length}`,
      sectorId: selectedSectorId,
      text: value,
    }]);
    setAnnotationDraft('');
  };

  const roleName = roles[role].label;
  return (
    <section className="intelligence-card gis-workbench" aria-labelledby="gis-workbench-title">
      <header className="intelligence-card-heading">
        <div>
          <span className="intelligence-eyebrow"><MapPinned size={14} /> TALK TO YOUR MINE</span>
          <h2 id="gis-workbench-title">Geospatial query workbench</h2>
          <p>Gemini translates your question into map filters; results use illustrative sample data.</p>
        </div>
        <div className="gis-heading-tags">
          <span className={`gis-ai-status is-${geminiStatus}`} role="status" aria-live="polite">
            <Sparkles size={12} />
            {geminiStatus === 'checking' ? 'Checking Gemini' : geminiStatus === 'configured' ? 'Gemini configured' : 'Gemini unavailable'}
          </span>
          <span className="intelligence-role-tag">{roles[role].shortLabel} view</span>
        </div>
      </header>

      <div className="gis-context-summary" aria-label="Sample geology overview">
        <article><i><Layers3 size={16} /></i><span><small>Mapped sectors</small><strong>{sectorCount}</strong></span></article>
        <article><i><MapPin size={16} /></i><span><small>Borehole points</small><strong>{dataset.boreholes.length}</strong></span></article>
        <article><i><AlertTriangle size={16} /></i><span><small>Flagged for review</small><strong>{flaggedSectorCount}</strong></span></article>
        <article><i><MapPinned size={16} /></i><span><small>Mean sample grade</small><strong>{averageGrade.toFixed(1)}%</strong></span></article>
      </div>

      <form className="gis-query-form" onSubmit={submitQuery}>
        <label className="visually-hidden" htmlFor="gis-natural-language-query">Ask a question about this mine</label>
        <Search size={17} aria-hidden="true" />
        <input
          id="gis-natural-language-query"
          value={query}
          maxLength={500}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ask a spatial question, e.g. high-grade zones with low water risk"
        />
        <button type="submit" disabled={loading || !query.trim()}>
          {loading ? <LoaderCircle size={16} className="intelligence-spinner" /> : <Sparkles size={16} />}
          {loading ? 'Asking Gemini' : 'Run query'}
        </button>
      </form>

      <div className="gis-quick-prompts" aria-label="Sample GIS queries">
        {GIS_QUICK_PROMPTS.map((prompt) => (
          <button type="button" key={prompt} onClick={() => setQuery(prompt)}>{prompt}</button>
        ))}
      </div>

      <details className="gis-preset-manager">
        <summary><BookmarkPlus size={15} /> Saved GIS query presets <span>{presets.length}</span></summary>
        <p>Save deterministic GIS prompts by topic and rerun them against the active block.</p>
        <form className="gis-preset-editor" onSubmit={savePreset}>
          <div className="gis-preset-editor-fields">
            <label>
              Preset name
              <input value={presetName} maxLength={70} onChange={(event) => setPresetName(event.target.value)} placeholder="e.g. High-grade, low-water sectors" />
            </label>
            <label>
              Category
              <select value={presetCategory} onChange={(event) => setPresetCategory(event.target.value)}>
                {GIS_PRESET_CATEGORIES.map((category) => <option value={category} key={category}>{category}</option>)}
              </select>
            </label>
          </div>
          <label>
            GIS query
            <input value={presetQuery} maxLength={500} onChange={(event) => setPresetQuery(event.target.value)} placeholder="Enter a supported spatial query" />
          </label>
          <div className="gis-preset-editor-actions">
            <button type="button" className="gis-preset-secondary" onClick={() => setPresetQuery(query)}>Use current query</button>
            <button type="submit"><BookmarkPlus size={13} /> {editingPresetId ? 'Update preset' : 'Save preset'}</button>
            {editingPresetId && <button type="button" className="gis-preset-secondary" onClick={() => {
              setEditingPresetId('');
              setPresetName('');
              setPresetQuery('');
              setPresetError('');
            }}>Cancel edit</button>}
          </div>
        </form>
        {presetError && <p className="gis-preset-feedback is-error" role="alert">{presetError}</p>}
        {presetMessage && <p className="gis-preset-feedback" role="status">{presetMessage}</p>}
        <div className="gis-preset-list-toolbar">
          <strong>Your saved queries</strong>
          <label>
            Filter category
            <select value={presetCategoryFilter} onChange={(event) => setPresetCategoryFilter(event.target.value)}>
              <option value="All">All categories</option>
              {GIS_PRESET_CATEGORIES.map((category) => <option value={category} key={category}>{category}</option>)}
            </select>
          </label>
        </div>
        {presets.length ? (
          <ul className="gis-preset-list">
            {presets
              .filter((preset) => presetCategoryFilter === 'All' || preset.category === presetCategoryFilter)
              .map((preset) => (
                <li key={preset.id}>
                  <div>
                    <span className="gis-preset-category">{preset.category}</span>
                    <strong>{preset.name}</strong>
                    <small>{preset.query}</small>
                  </div>
                  <div className="gis-preset-actions">
                    <button type="button" onClick={() => executeQuery(preset.query)} disabled={loading}><Play size={13} /> Run</button>
                    <button type="button" aria-label={`Edit ${preset.name}`} onClick={() => editPreset(preset)}><Pencil size={13} /> Edit</button>
                    <button type="button" aria-label={`Delete ${preset.name}`} onClick={() => deletePreset(preset.id)}><Trash2 size={13} /> Delete</button>
                  </div>
                </li>
              ))}
          </ul>
        ) : (
          <p className="gis-preset-empty">No saved presets yet. Use a sample prompt or enter a query, then save it here.</p>
        )}
      </details>

      {queryError && <p className="intelligence-alert error" role="alert">{queryError}</p>}
      {result?.status === 'needs-clarification' && (
        <div className="intelligence-alert notice" role="status">
          <strong>Could you be more specific?</strong>
          <p>{result.message}</p>
          <div className="gis-quick-prompts">
            {result.suggestions.map((suggestion) => (
              <button type="button" key={suggestion} onClick={() => setQuery(suggestion)}>{suggestion}</button>
            ))}
          </div>
        </div>
      )}

      <div className="gis-map-layout">
        <div className="gis-map-region">
          <button
            type="button"
            className="gis-mobile-layer-toggle"
            aria-controls={`gis-layer-options-${dataset.id}`}
            aria-expanded={mobileLayersOpen}
            onClick={() => setMobileLayersOpen((open) => !open)}
          >
            <span><Layers3 size={15} aria-hidden="true" /> Map layers</span>
            <ChevronDown size={15} aria-hidden="true" />
          </button>
          <div
            id={`gis-layer-options-${dataset.id}`}
            className={`gis-layer-manager${mobileLayersOpen ? ' is-mobile-open' : ''}`}
            role="group"
            aria-label="Geological map layers"
          >
            <div className="gis-layer-manager-heading">
              <strong>Map layers</strong>
              <small>{dataset.geojson.features.length} sectors · {dataset.boreholes.length} boreholes</small>
            </div>
            <label>
              <input
                type="checkbox"
                checked={layers.geology}
                onChange={(event) => updateLayer('geology', event.target.checked)}
              />
              Geological sectors
            </label>
            <label>
              <input
                type="checkbox"
                checked={layers.boreholes}
                onChange={(event) => updateLayer('boreholes', event.target.checked)}
              />
              Borehole locations
            </label>
            {environmentalAlertSectorIds.length > 0 && (
              <label>
                <input
                  type="checkbox"
                  checked={layers.environmentalAlerts}
                  onChange={(event) => updateLayer('environmentalAlerts', event.target.checked)}
                />
                Environmental alerts
              </label>
            )}
            <small className="gis-layer-note">No separate mine-boundary layer is available in this dataset.</small>
          </div>
          <div className="gis-map-legend">
            {layers.geology && <><span className="legend-grade" /> Geological sector</>}
            {layers.boreholes && <><span className="legend-borehole" /> Borehole location</>}
            {layers.environmentalAlerts && environmentalAlertSectorIds.length > 0 && <><span className="legend-environment" /> Environmental alert</>}
          </div>
          <div className="gis-map-live-canvas">
            <OpenStreetMapMineMap
              key={`${dataset.id}-${mapFocusSectorIds.join('|')}`}
              zoom={mapZoom}
              showLabels={false}
              features={dataset.geojson.features}
              showSectorBoundaries={layers.geology}
              boreholes={layers.boreholes ? mapBoreholes : []}
              environmentalAlertSectorIds={layers.environmentalAlerts ? environmentalAlertSectorIds : []}
              matchedSectorIds={matchedSectorIds}
              focusSectorIds={mapFocusSectorIds}
              selectedSectorId={selectedSectorId}
              selectedBoreholeId={selectedBoreholeId}
              onSelectSector={selectSector}
              onSelectBorehole={selectBorehole}
            />
            <div className="mine-map-controls" aria-label="Map controls">
              <button type="button" aria-label="Zoom in" disabled={mapZoom >= 1.5} onClick={() => setMapZoom((zoom) => Math.min(1.5, Number((zoom + 0.1).toFixed(1))))}><ZoomIn size={16} /></button>
              <button type="button" aria-label="Zoom out" disabled={mapZoom <= 0.8} onClick={() => setMapZoom((zoom) => Math.max(0.8, Number((zoom - 0.1).toFixed(1))))}><ZoomOut size={16} /></button>
              <button type="button" aria-label="Reset map zoom" onClick={() => setMapZoom(1)}><RotateCcw size={15} /></button>
            </div>
            <span className="mine-map-scale">OpenStreetMap live tiles · synthetic mine data</span>
          </div>
          {criteria && matchedSectors.length > 0 && <span className="gis-map-zoom-status" role="status">Map focused on {matchedSectors.length} matching sector{matchedSectors.length === 1 ? '' : 's'}</span>}
          <p className="gis-map-provenance">{dataset.provenance}</p>
        </div>

        <aside className={`gis-result-panel${mobileResultsOpen ? ' is-mobile-open' : ''}`}>
          <button
            type="button"
            className="gis-mobile-result-toggle"
            aria-controls={`gis-result-content-${dataset.id}`}
            aria-expanded={mobileResultsOpen}
            onClick={() => setMobileResultsOpen((open) => !open)}
          >
            <span>
              <strong>Map details</strong>
              <small>{dataset.geojson.features.length} sectors · {dataset.boreholes.length} boreholes</small>
            </span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          <div className="gis-result-content" id={`gis-result-content-${dataset.id}`}>
          <h3>Query summary</h3>
          {result?.status === 'matched' ? (
            <>
              <strong className="gis-match-count">{matchedSectors.length} <small>of {dataset.geojson.features.length} sectors</small></strong>
              <p>{result.summary || 'Matching spatial records highlighted.'}</p>
              <ul className="gis-match-list">
                {matchedSectors.map((item) => (
                  <li key={item.id}>
                    <button type="button" className={selectedSectorId === item.id ? 'is-selected' : ''} onClick={() => onSelectSector(item.id)}>
                      <span>{item.properties.name}</span>
                      <small>{item.properties.grade}% grade · {item.properties.waterRisk}% water risk</small>
                    </button>
                  </li>
                ))}
              </ul>
              <small className="gis-provenance-note">{result.provenance}</small>
              <button type="button" className="gis-export-results" onClick={exportResults}><Download size={13} /> Export matching records CSV</button>
              {exportMessage && <small className="gis-export-feedback" role="status">{exportMessage}</small>}
              {!matchedSectors.length && <p className="gis-empty-result">No sample sectors match. Try a broader query or switch blocks.</p>}
            </>
          ) : (
            <p className="gis-empty-result">No active query. Choose a quick prompt or describe a filter.</p>
          )}

          <section className="gis-borehole-explorer" aria-labelledby="gis-borehole-explorer-title">
            <div className="gis-panel-section-heading">
              <h3 id="gis-borehole-explorer-title">Borehole explorer</h3>
              <small>{dataset.boreholes.length} records</small>
            </div>
            <label className="gis-borehole-search" htmlFor="gis-borehole-search">
              <Search size={14} aria-hidden="true" />
              <input
                id="gis-borehole-search"
                type="search"
                value={boreholeSearch}
                onChange={(event) => setBoreholeSearch(event.target.value)}
                placeholder="Search ID, strata or location"
              />
            </label>
            {filteredBoreholeRecords.length > 0 ? (
              <ul className="gis-borehole-list">
                {filteredBoreholeRecords.map((hole) => {
                  const sectorName = dataset.geojson.features.find((feature) => feature.id === hole.sectorId)?.properties.name;
                  return (
                    <li key={hole.id}>
                      <button
                        type="button"
                        className={selectedBoreholeId === hole.id ? 'is-selected' : ''}
                        aria-pressed={selectedBoreholeId === hole.id}
                        onClick={() => selectBorehole(hole)}
                      >
                        <span>{hole.name}</span>
                        <small>{sectorName || hole.sectorId} · {hole.depth} m · {hole.latitude.toFixed(4)}, {hole.longitude.toFixed(4)}</small>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="gis-empty-result">No borehole records match that search.</p>
            )}
          </section>

          <section className="gis-selected-record" aria-labelledby="gis-selected-record-title" aria-live="polite">
            <div className="gis-panel-section-heading">
              <h3 id="gis-selected-record-title">{selectedBorehole ? 'Selected borehole' : 'Selected geological sector'}</h3>
              {selectedBorehole && (
                <button type="button" className="gis-clear-selection" onClick={() => setSelectedBoreholeId('')}>
                  Clear selection
                </button>
              )}
            </div>
            {selectedBorehole ? (
              <>
                <dl className="gis-record-details">
                  <div><dt>Borehole</dt><dd>{selectedBorehole.name}</dd></div>
                  <div><dt>Sector</dt><dd>{selectedSector?.properties.name || selectedBorehole.sectorId}</dd></div>
                  <div><dt>Location</dt><dd>{selectedBorehole.latitude.toFixed(5)}, {selectedBorehole.longitude.toFixed(5)}</dd></div>
                  <div><dt>Depth</dt><dd>{selectedBorehole.depth} m</dd></div>
                  <div><dt>Grade</dt><dd>{selectedBorehole.grade}%</dd></div>
                  <div><dt>Strata</dt><dd>{selectedBorehole.strata}</dd></div>
                  <div><dt>Quality</dt><dd>{selectedBorehole.verified ? 'Verified sample' : 'Unverified sample'}</dd></div>
                  <div><dt>Anomaly</dt><dd>{selectedBorehole.anomaly ? 'Flagged for review' : 'No anomaly flag'}</dd></div>
                </dl>
                <p className="gis-source-note">No source-document reference is attached to this sample record. <Link to="/documents">Browse Documents</Link></p>
              </>
            ) : selectedSector ? (
              <>
                <dl className="gis-record-details">
                  <div><dt>Sector</dt><dd>{selectedSector.properties.name}</dd></div>
                  <div><dt>Grade</dt><dd>{selectedSector.properties.grade}%</dd></div>
                  <div><dt>Water risk</dt><dd>{selectedSector.properties.waterRisk}%</dd></div>
                  <div><dt>Borehole records</dt><dd>{boreholeCountsBySector.get(selectedSector.id) || 0}</dd></div>
                  <div><dt>Geological anomaly</dt><dd>{selectedSector.properties.anomaly ? 'Flagged for review' : 'No anomaly flag'}</dd></div>
                </dl>
              </>
            ) : (
              <p className="gis-empty-result">Select a sector or borehole on the map to inspect its available details.</p>
            )}
          </section>

          <div className="gis-role-priority">
            <strong>{roleName} focus</strong>
            <p>{role === 'geologist'
              ? 'Grade, strata, borehole depth, and spatial anomalies.'
              : role === 'operational_manager'
                ? 'Site risk, production, dispatch, and safe operating thresholds.'
                : 'Threshold exceptions, verification, and reporting provenance.'}</p>
          </div>

          {canUploadGeology && (
            <div className="gis-upload-tools">
              <label htmlFor="geology-log-upload"><FileUp size={15} /> Upload geology log</label>
              <input id="geology-log-upload" type="file" accept=".csv,.txt,.las,.json" onChange={handleUpload} />
              {uploadedFiles.length > 0 && <small>Local demo preview: {uploadedFiles.join(', ')}</small>}
              {uploadError && <small role="alert">{uploadError}</small>}
              {uploadPreview && <pre>{uploadPreview}</pre>}
            </div>
          )}
          </div>
        </aside>
      </div>

      {canAnnotate && (
        <form className="gis-annotation-form" onSubmit={addAnnotation}>
          <label htmlFor="gis-annotation">Layer annotation for selected sector</label>
          <input id="gis-annotation" value={annotationDraft} onChange={(event) => setAnnotationDraft(event.target.value)} placeholder="Add a geology field note" />
          <button type="submit" disabled={!annotationDraft.trim()}>Add annotation</button>
          {annotations.filter((item) => item.sectorId === selectedSectorId).map((item) => (
            <span className="gis-annotation-chip" key={item.id}><AlertTriangle size={13} /> {item.text}</span>
          ))}
        </form>
      )}
    </section>
  );
}

export default MiningIntelligenceWorkbench;
