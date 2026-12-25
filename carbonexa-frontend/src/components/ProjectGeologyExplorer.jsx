import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers3, MapPin, MapPinned, RotateCcw, Search, ZoomIn, ZoomOut } from 'lucide-react';
import { useProjectResource } from '../hooks/useProjectResource';
import { geologicalService } from '../services/geologicalService';
import { gisService } from '../services/gisService';
import OpenStreetMapMineMap from './OpenStreetMapMineMap';
import './ProjectGeologyExplorer.css';

const parseCoordinatePair = (value) => {
  if (typeof value !== 'string') return null;
  const parts = value.trim().replace(/[()[\]]/g, '').split(/[\s,]+/).filter(Boolean);
  if (parts.length < 2) return null;
  const [latitude, longitude] = parts.slice(0, 2).map(Number);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
};

const isCoordinate = (value, min, max) => {
  if (value === '' || value === null || value === undefined) return false;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max;
};

const present = (value) => value !== '' && value !== null && value !== undefined;
const formatCoordinate = (value) => Number(value).toFixed(5);

function ProjectGeologyExplorer({ project }) {
  const geologyState = useProjectResource(geologicalService, project.id);
  const gisState = useProjectResource(gisService, project.id);
  const [search, setSearch] = useState('');
  const [recordType, setRecordType] = useState('all');
  const [selectedRecordKey, setSelectedRecordKey] = useState('');
  const [mapZoom, setMapZoom] = useState(1);
  const [mapRevision, setMapRevision] = useState(0);
  const [visibleLayers, setVisibleLayers] = useState({ project: true, geology: true, gis: true });

  const records = useMemo(() => ([
    ...(isCoordinate(project.latitude, -90, 90) && isCoordinate(project.longitude, -180, 180)
      ? [{
        id: `project:${project.id}`,
        kind: 'project',
        name: String(project.name || 'Mine location'),
        record: project,
        coordinates: { latitude: Number(project.latitude), longitude: Number(project.longitude) },
      }]
      : []),
    ...geologyState.records.map((record, index) => {
      const coordinates = parseCoordinatePair(record.coordinates);
      const id = String(record.id || record.boreholeId || `geology-${index}`);
      return {
        id: `geology:${id}`,
        kind: 'geology',
        name: String(record.boreholeId || 'Geological record'),
        record,
        coordinates,
      };
    }),
    ...gisState.records.map((record, index) => {
      const coordinates = isCoordinate(record.latitude, -90, 90)
        && isCoordinate(record.longitude, -180, 180)
        ? { latitude: Number(record.latitude), longitude: Number(record.longitude) }
        : null;
      const id = String(record.id || record.layerName || `gis-${index}`);
      return {
        id: `gis:${id}`,
        kind: 'gis',
        name: String(record.layerName || 'GIS location'),
        record,
        coordinates,
      };
    }),
  ]), [geologyState.records, gisState.records, project]);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return records.filter((item) => {
      if (recordType !== 'all' && item.kind !== recordType) return false;
      return !term || [item.name, item.kind, ...Object.values(item.record)]
        .some((value) => String(value ?? '').toLocaleLowerCase().includes(term));
    });
  }, [recordType, records, search]);
  const selectedRecord = records.find((item) => item.id === selectedRecordKey) || null;
  const hasProjectLocation = records.some((item) => item.kind === 'project');
  const mapLocations = useMemo(() => filteredRecords
    .filter((item) => item.coordinates && visibleLayers[item.kind])
    .map((item) => ({
      id: item.id,
      kind: item.kind,
      name: item.name,
      latitude: item.coordinates.latitude,
      longitude: item.coordinates.longitude,
    })), [filteredRecords, visibleLayers]);
  const errorMessage = [geologyState.error, gisState.error].filter(Boolean).join(' ');
  const isLoading = geologyState.loading || gisState.loading;
  const geologySummary = isLoading || geologyState.error ? '—' : geologyState.records.length;
  const gisSummary = isLoading || gisState.error ? '—' : gisState.records.length;
  const mappedRecordSummary = isLoading || errorMessage ? '—' : records.filter((item) => item.coordinates).length;

  const toggleLayer = (layer, visible) => {
    setVisibleLayers((current) => ({ ...current, [layer]: visible }));
  };

  const selectRecord = (item) => {
    if (!item) return;
    setSelectedRecordKey(item.id);
    if (item.coordinates) {
      setVisibleLayers((current) => ({ ...current, [item.kind]: true }));
    }
  };

  const selectMapLocation = (recordId) => {
    selectRecord(records.find((item) => item.id === recordId));
  };

  const resetMap = () => {
    setSelectedRecordKey('');
    setMapZoom(1);
    setMapRevision((revision) => revision + 1);
  };

  const recordFields = selectedRecord?.kind === 'project'
    ? [
      ['Project', selectedRecord.record.name],
      ['Project ID', selectedRecord.record.projectId],
      ['Location', [selectedRecord.record.site, selectedRecord.record.region].filter(Boolean).join(', ')],
      ['Coordinates', `${formatCoordinate(selectedRecord.record.latitude)}, ${formatCoordinate(selectedRecord.record.longitude)}`],
      ['Commodity', selectedRecord.record.commodity],
      ['Mine type', selectedRecord.record.mineType],
      ['Operator', selectedRecord.record.operator],
    ]
    : selectedRecord?.kind === 'geology' ? [
      ['Borehole ID', selectedRecord.record.boreholeId],
      ['Coordinates', selectedRecord.record.coordinates],
      ['Depth', present(selectedRecord.record.depthM) ? `${selectedRecord.record.depthM} m` : undefined],
      ['Strata', selectedRecord.record.strata],
      ['Seam thickness', present(selectedRecord.record.seamThicknessM) ? `${selectedRecord.record.seamThicknessM} m` : undefined],
      ['Mineral grade / quality', selectedRecord.record.gradeQuality],
      ['Resource estimate', present(selectedRecord.record.resourceMt) ? `${selectedRecord.record.resourceMt} MT` : undefined],
      ['Reserve estimate', present(selectedRecord.record.reserveMt) ? `${selectedRecord.record.reserveMt} MT` : undefined],
      ['Source reference', selectedRecord.record.sourceDocument || selectedRecord.record.documentRef || selectedRecord.record.sourceDocumentId],
    ]
    : selectedRecord?.kind === 'gis'
      ? [
        ['Map layer / survey', selectedRecord.record.layerName],
        ['Latitude', present(selectedRecord.record.latitude) ? formatCoordinate(selectedRecord.record.latitude) : undefined],
        ['Longitude', present(selectedRecord.record.longitude) ? formatCoordinate(selectedRecord.record.longitude) : undefined],
        ['Reference / notes', selectedRecord.record.reference],
        ['Source document', selectedRecord.record.sourceDocument || selectedRecord.record.documentRef || selectedRecord.record.sourceDocumentId],
      ]
      : [];

  return (
    <section className="intelligence-card gis-workbench project-geology-explorer" aria-labelledby="project-geology-title">
      <header className="intelligence-card-heading">
        <div>
          <span className="intelligence-eyebrow"><MapPinned size={14} /> PROJECT GEOLOGY &amp; GIS</span>
          <h2 id="project-geology-title">{project.name}</h2>
          <p>Explore the geology and GIS records saved to this project. Only recorded coordinates appear on the map.</p>
        </div>
        <span className="project-geology-project-id">{project.projectId}</span>
      </header>

      <div className="project-geology-overview" aria-label="Project geology record summary">
        <span><i><Layers3 size={16} /></i><span><small>Geology records</small><strong>{geologySummary}</strong></span></span>
        <span><i><MapPinned size={16} /></i><span><small>GIS records</small><strong>{gisSummary}</strong></span></span>
        <span><i><MapPin size={16} /></i><span><small>Mapped locations</small><strong>{mappedRecordSummary}</strong></span></span>
      </div>

      <div className="project-geology-search-row">
        <label className="gis-borehole-search" htmlFor="project-geology-search">
          <Search size={15} aria-hidden="true" />
          <input
            id="project-geology-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search mine, borehole ID, strata, reference or location"
          />
        </label>
        <label className="project-geology-type-filter">
          Record type
          <select value={recordType} onChange={(event) => setRecordType(event.target.value)}>
            <option value="all">All records</option>
            <option value="project">Mine location</option>
            <option value="geology">Geology</option>
            <option value="gis">GIS</option>
          </select>
        </label>
      </div>

      {errorMessage && (
        <p className="project-geology-error" role="alert">
          Project records could not be loaded. {errorMessage}
        </p>
      )}

      <div className="gis-map-layout project-geology-map-layout">
        <div className="gis-map-region">
          <div className="project-geology-map-heading">
            <div><span>SPATIAL VIEW</span><strong>{mapLocations.length} location{mapLocations.length === 1 ? '' : 's'} visible</strong></div>
            <span><i /> Project map</span>
          </div>
          <div className="gis-layer-manager" role="group" aria-label="Project map layers">
            <div className="gis-layer-manager-heading">
              <strong>Map layers</strong>
              <small>{mapLocations.length} mapped record{mapLocations.length === 1 ? '' : 's'}</small>
            </div>
            <label>
              <input type="checkbox" checked={visibleLayers.project} disabled={!hasProjectLocation} onChange={(event) => toggleLayer('project', event.target.checked)} />
              Mine location
            </label>
            <label>
              <input type="checkbox" checked={visibleLayers.geology} onChange={(event) => toggleLayer('geology', event.target.checked)} />
              Geological / borehole records
            </label>
            <label>
              <input type="checkbox" checked={visibleLayers.gis} onChange={(event) => toggleLayer('gis', event.target.checked)} />
              GIS locations
            </label>
            <small className="gis-layer-note">No project boundary geometry is available in the saved record fields.</small>
          </div>
          <div className="gis-map-legend project-geology-legend">
            {visibleLayers.project && hasProjectLocation && <><span className="project-geology-legend-mine" /> Mine location</>}
            {visibleLayers.geology && <><span className="project-geology-legend-borehole" /> Geological / borehole record</>}
            {visibleLayers.gis && <><span className="project-geology-legend-gis" /> GIS location</>}
          </div>
          <div className="gis-map-live-canvas project-geology-map-canvas">
            <OpenStreetMapMineMap
              key={`${project.id}-${mapRevision}`}
              zoom={mapZoom}
              showLabels
              locations={mapLocations}
              selectedLocationId={selectedRecordKey}
              focusLocationId={selectedRecord?.coordinates ? selectedRecord.id : ''}
              onSelectLocation={selectMapLocation}
            />
            <div className="mine-map-controls" role="group" aria-label="Project map controls">
              <button type="button" aria-label="Zoom in" disabled={mapZoom >= 1.5} onClick={() => setMapZoom((zoom) => Math.min(1.5, Number((zoom + 0.1).toFixed(1))))}><ZoomIn size={16} /></button>
              <button type="button" aria-label="Zoom out" disabled={mapZoom <= 0.8} onClick={() => setMapZoom((zoom) => Math.max(0.8, Number((zoom - 0.1).toFixed(1))))}><ZoomOut size={16} /></button>
              <button type="button" aria-label="Return to full project map" onClick={resetMap}><RotateCcw size={15} /></button>
            </div>
            <span className="mine-map-scale">OpenStreetMap live tiles · project records</span>
          </div>
          {!isLoading && !mapLocations.length && (
            <p className="project-geology-map-empty">No matching project records have usable coordinates. Add coordinates in the project’s Geological intelligence or GIS module to map them.</p>
          )}
        </div>

        <aside className="gis-result-panel project-geology-record-panel">
          <div className="gis-panel-section-heading">
            <h3>Project records</h3>
            <small>{isLoading ? 'Loading…' : `${filteredRecords.length} records`}</small>
          </div>
          {isLoading ? (
            <p className="gis-empty-result" role="status" aria-busy="true">Loading geology and GIS records…</p>
          ) : filteredRecords.length ? (
            <ul className="gis-borehole-list project-geology-record-list">
              {filteredRecords.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={selectedRecordKey === item.id ? 'is-selected' : ''}
                    aria-pressed={selectedRecordKey === item.id}
                    onClick={() => selectRecord(item)}
                  >
                    <span><i className={`project-geology-record-kind is-${item.kind}`}>{item.kind === 'project' ? 'MINE' : item.kind === 'geology' ? 'BH' : 'GIS'}</i>{item.name}</span>
                    <small>{item.coordinates
                      ? `${formatCoordinate(item.coordinates.latitude)}, ${formatCoordinate(item.coordinates.longitude)}`
                      : item.kind === 'gis' ? item.record.reference || 'No usable coordinates' : 'No usable coordinates'}</small>
                  </button>
                </li>
              ))}
            </ul>
          ) : errorMessage ? (
            <p className="gis-empty-result">Records are unavailable until the project geology and GIS endpoints respond.</p>
          ) : (
            <p className="gis-empty-result">No saved geology or GIS records match this search. Add a record in this project to see it here.</p>
          )}

          <section className="gis-selected-record" aria-labelledby="project-geology-detail-title" aria-live="polite">
            <div className="gis-panel-section-heading">
              <h3 id="project-geology-detail-title">{selectedRecord ? selectedRecord.name : 'Record details'}</h3>
              {selectedRecord && <button type="button" className="gis-clear-selection" onClick={() => setSelectedRecordKey('')}>Clear selection</button>}
            </div>
            {selectedRecord ? (
              <>
                <p className="project-geology-kind-label">{selectedRecord.kind === 'project' ? 'Mine location' : selectedRecord.kind === 'geology' ? 'Geological record' : 'GIS record'}</p>
                <dl className="gis-record-details">
                  {recordFields.filter(([, value]) => present(value)).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                  {selectedRecord.coordinates && !recordFields.some(([label]) => label === 'Latitude') && (
                    <div><dt>Map location</dt><dd>{formatCoordinate(selectedRecord.coordinates.latitude)}, {formatCoordinate(selectedRecord.coordinates.longitude)}</dd></div>
                  )}
                </dl>
                {selectedRecord.record.createdAt && <small className="project-geology-created">Saved {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(selectedRecord.record.createdAt))}</small>}
                <p className="gis-source-note">
                  {recordFields.some(([label, value]) => label.toLowerCase().includes('source') && present(value))
                    ? 'A source reference is recorded above.'
                    : 'No linked source document is recorded for this entry.'}{' '}
                  <Link to="/documents">Open Documents</Link>
                </p>
              </>
            ) : (
              <p className="gis-empty-result">Select a list entry or mapped point to inspect its available project fields.</p>
            )}
          </section>
        </aside>
      </div>

      {!errorMessage && !isLoading && geologyState.records.length === 0 && gisState.records.length === 0 && (
        <p className="project-geology-project-empty"><Layers3 size={15} /> This project has no saved geology or GIS records yet. Use the project’s existing Geological intelligence and GIS modules to add records.</p>
      )}
    </section>
  );
}

export default ProjectGeologyExplorer;
