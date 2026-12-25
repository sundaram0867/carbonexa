import { useEffect, useMemo, useRef, useState } from "react";

const TILE_SIZE = 256;
const DEFAULT_CENTER = { lat: 22.7, lng: 85 };
const MAX_LATITUDE = 85.05112878;
const EMPTY_LIST = [];
const defaultStatusColors = {
  Operating: '#168a78',
  Monitoring: '#e5a331',
  Maintenance: '#d16d58',
};
const noop = () => {};

function project({ lat, lng }, zoom) {
  const safeLatitude = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, lat));
  const worldSize = TILE_SIZE * (2 ** zoom);
  const sinLatitude = Math.sin((safeLatitude * Math.PI) / 180);

  return {
    x: ((lng + 180) / 360) * worldSize,
    y: (0.5 - Math.log((1 + sinLatitude) / (1 - sinLatitude)) / (4 * Math.PI)) * worldSize,
  };
}

function unproject({ x, y }, zoom) {
  const worldSize = TILE_SIZE * (2 ** zoom);
  const wrappedX = ((x % worldSize) + worldSize) % worldSize;
  const lng = (wrappedX / worldSize) * 360 - 180;
  const latitudeRadians = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / worldSize)));

  return {
    lat: (latitudeRadians * 180) / Math.PI,
    lng,
  };
}

function centerOfSites(sites, features, focusSectorIds, locations = EMPTY_LIST) {
  if (sites.length) {
    return {
      lat: sites.reduce((sum, site) => sum + site.lat, 0) / sites.length,
      lng: sites.reduce((sum, site) => sum + site.lng, 0) / sites.length,
    };
  }
  if (locations.length) {
    return {
      lat: locations.reduce((sum, location) => sum + location.latitude, 0) / locations.length,
      lng: locations.reduce((sum, location) => sum + location.longitude, 0) / locations.length,
    };
  }
  const focusIds = new Set(focusSectorIds);
  const visibleFeatures = focusIds.size
    ? features.filter((feature) => focusIds.has(feature.id))
    : features;
  const coordinates = visibleFeatures.flatMap((feature) => feature.geometry.coordinates[0].slice(0, -1));
  if (!coordinates.length) return DEFAULT_CENTER;
  return {
    lat: coordinates.reduce((sum, [, lat]) => sum + lat, 0) / coordinates.length,
    lng: coordinates.reduce((sum, [lng]) => sum + lng, 0) / coordinates.length,
  };
}

function OpenStreetMapMineMap({
  sites = EMPTY_LIST,
  selectedSiteId,
  onSelect = noop,
  zoom = 1,
  showLabels = true,
  statusColors = defaultStatusColors,
  features = EMPTY_LIST,
  showSectorBoundaries = true,
  boreholes = EMPTY_LIST,
  environmentalAlertSectorIds = EMPTY_LIST,
  locations = EMPTY_LIST,
  selectedLocationId,
  focusLocationId,
  onSelectLocation = noop,
  matchedSectorIds = EMPTY_LIST,
  focusSectorIds = EMPTY_LIST,
  selectedSectorId,
  selectedBoreholeId,
  onSelectSector = noop,
  onSelectBorehole,
}) {
  const mapRef = useRef(null);
  const dragRef = useRef(null);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const [center, setCenter] = useState(() => centerOfSites(sites, features, focusSectorIds, locations));
  const [isDragging, setIsDragging] = useState(false);

  const zoomLevel = Math.max(6, Math.min(14, Math.round(11 + (zoom - 1) * 4)));
  const centerPixel = project(center, zoomLevel);
  const matchedIds = useMemo(() => new Set(matchedSectorIds), [matchedSectorIds]);
  const environmentalAlertIds = useMemo(
    () => new Set(environmentalAlertSectorIds),
    [environmentalAlertSectorIds],
  );

  const tiles = useMemo(() => {
    if (!mapSize.width || !mapSize.height) return [];

    const worldTiles = 2 ** zoomLevel;
    const leftWorldPixel = centerPixel.x - mapSize.width / 2;
    const topWorldPixel = centerPixel.y - mapSize.height / 2;
    const firstTileX = Math.floor(leftWorldPixel / TILE_SIZE);
    const firstTileY = Math.floor(topWorldPixel / TILE_SIZE);
    const columns = Math.ceil(mapSize.width / TILE_SIZE) + 2;
    const rows = Math.ceil(mapSize.height / TILE_SIZE) + 2;
    const visibleTiles = [];

    for (let column = 0; column < columns; column += 1) {
      for (let row = 0; row < rows; row += 1) {
        const tileX = firstTileX + column;
        const tileY = firstTileY + row;
        if (tileY < 0 || tileY >= worldTiles) continue;

        visibleTiles.push({
          key: `${zoomLevel}-${tileX}-${tileY}`,
          src: `https://tile.openstreetmap.org/${zoomLevel}/${((tileX % worldTiles) + worldTiles) % worldTiles}/${tileY}.png`,
          left: tileX * TILE_SIZE - leftWorldPixel,
          top: tileY * TILE_SIZE - topWorldPixel,
        });
      }
    }

    return visibleTiles;
  }, [centerPixel.x, centerPixel.y, mapSize.height, mapSize.width, zoomLevel]);

  const markers = useMemo(() => sites.map((site) => {
    const point = project(site, zoomLevel);
    return {
      site,
      left: point.x - centerPixel.x + mapSize.width / 2,
      top: point.y - centerPixel.y + mapSize.height / 2,
    };
  }).filter(({ left, top }) => (
    left > -190 && left < mapSize.width + 190 && top > -40 && top < mapSize.height + 40
  )), [centerPixel.x, centerPixel.y, mapSize.height, mapSize.width, sites, zoomLevel]);
  const sectorShapes = useMemo(() => (showSectorBoundaries ? features : EMPTY_LIST).map((feature) => {
    const coordinates = feature.geometry.coordinates[0].slice(0, -1).map(([lng, lat]) => {
      const point = project({ lat, lng }, zoomLevel);
      return {
        x: point.x - centerPixel.x + mapSize.width / 2,
        y: point.y - centerPixel.y + mapSize.height / 2,
      };
    });
    const centerPoint = coordinates.reduce((total, point) => ({
      x: total.x + point.x / coordinates.length,
      y: total.y + point.y / coordinates.length,
    }), { x: 0, y: 0 });
    return {
      feature,
      coordinates,
      center: centerPoint,
      matched: matchedIds.has(feature.id),
      environmentalAlert: environmentalAlertIds.has(feature.id),
    };
  }), [centerPixel.x, centerPixel.y, environmentalAlertIds, features, mapSize.height, mapSize.width, matchedIds, showSectorBoundaries, zoomLevel]);
  const boreholeMarkers = useMemo(() => boreholes.map((hole) => {
    const point = project({ lat: hole.latitude, lng: hole.longitude }, zoomLevel);
    return {
      hole,
      left: point.x - centerPixel.x + mapSize.width / 2,
      top: point.y - centerPixel.y + mapSize.height / 2,
    };
  }).filter(({ left, top }) => (
    left > -30 && left < mapSize.width + 30 && top > -30 && top < mapSize.height + 30
  )), [boreholes, centerPixel.x, centerPixel.y, mapSize.height, mapSize.width, zoomLevel]);
  const projectLocationMarkers = useMemo(() => locations.map((location) => {
    const point = project({ lat: location.latitude, lng: location.longitude }, zoomLevel);
    return {
      location,
      left: point.x - centerPixel.x + mapSize.width / 2,
      top: point.y - centerPixel.y + mapSize.height / 2,
    };
  }).filter(({ left, top }) => (
    left > -90 && left < mapSize.width + 90 && top > -50 && top < mapSize.height + 50
  )), [centerPixel.x, centerPixel.y, locations, mapSize.height, mapSize.width, zoomLevel]);

  useEffect(() => {
    const element = mapRef.current;
    if (!element) return undefined;

    const resizeObserver = new ResizeObserver(([entry]) => {
      setMapSize({
        width: Math.round(entry.contentRect.width),
        height: Math.round(entry.contentRect.height),
      });
    });
    resizeObserver.observe(element);

    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    const nextCenter = locations.find((location) => location.id === focusLocationId);
    if (!nextCenter && !locations.length) return undefined;
    const frame = window.requestAnimationFrame(() => {
      setCenter(nextCenter
        ? { lat: nextCenter.latitude, lng: nextCenter.longitude }
        : centerOfSites(sites, features, focusSectorIds, locations));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [features, focusLocationId, focusSectorIds, locations, sites]);

  function handlePointerDown(event) {
    if (event.button !== 0 || dragRef.current || event.target.closest("button, a, [role='button']")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      centerPixel,
    };
    setIsDragging(true);
  }

  function handlePointerMove(event) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    setCenter(unproject({
      x: drag.centerPixel.x - (event.clientX - drag.startX),
      y: drag.centerPixel.y - (event.clientY - drag.startY),
    }, zoomLevel));
  }

  function handlePointerUp(event) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
  }

  return (
    <div
      ref={mapRef}
      className={`osm-mine-map${isDragging ? " is-dragging" : ""}`}
      role="region"
      aria-label={features.length || boreholes.length || locations.length
        ? `OpenStreetMap showing ${showSectorBoundaries ? features.length : 0} geological sectors, ${boreholes.length} boreholes, and ${locations.length} project locations`
        : sites.length
          ? "OpenStreetMap showing illustrative mine locations in eastern India"
          : "OpenStreetMap showing no enabled mine overlays"}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div className="osm-mine-map-tiles" aria-hidden="true">
        {tiles.map((tile) => (
          <img
            key={tile.key}
            src={tile.src}
            alt=""
            draggable="false"
            loading="lazy"
            style={{ left: tile.left, top: tile.top }}
          />
        ))}
      </div>

      {sectorShapes.length > 0 && mapSize.width > 0 && (
        <svg
          className="osm-geology-overlays"
          viewBox={`0 0 ${mapSize.width} ${mapSize.height}`}
          role="img"
          aria-label="Mining sector boundaries"
        >
          {sectorShapes.map(({ feature, coordinates, center: sectorCenter, matched, environmentalAlert }) => {
            const selected = feature.id === selectedSectorId;
            const { grade, dust, dustLimit, emissions, emissionsLimit } = feature.properties;
            const color = dust > dustLimit || emissions > emissionsLimit
              ? '#dc7652'
              : grade >= 2.5 ? '#1b9a79' : '#d3a344';
            const points = coordinates.map(({ x, y }) => `${x},${y}`).join(' ');
            return (
              <g key={feature.id} className={`osm-geology-sector${matched ? ' is-matched' : ' is-dimmed'}${selected ? ' is-selected' : ''}${environmentalAlert ? ' has-environment-alert' : ''}`}>
                <polygon
                  points={points}
                  fill={environmentalAlert ? '#df704f' : color}
                  fillOpacity={environmentalAlert ? 0.3 : matched ? 0.4 : 0.12}
                  stroke={environmentalAlert ? '#a9322a' : selected ? '#123f54' : color}
                  strokeOpacity={environmentalAlert || matched ? 0.95 : 0.4}
                  strokeWidth={selected || environmentalAlert ? 3 : 2}
                  role="button"
                  tabIndex="0"
                  aria-label={`${feature.properties.name}, grade ${grade}%, water risk ${feature.properties.waterRisk}%${environmentalAlert ? ', environmental threshold alert' : ''}`}
                  onClick={() => onSelectSector(feature.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') onSelectSector(feature.id);
                  }}
                >
                  <title>{`${feature.properties.name} · Grade ${grade}% · Water risk ${feature.properties.waterRisk}%`}</title>
                </polygon>
                <text x={sectorCenter.x} y={sectorCenter.y} className="osm-geology-sector-label">
                  {feature.id.toUpperCase().replace(/^SECTOR-/, '').replace(/^SEAM-/, '')}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      <div className="osm-mine-map-markers" aria-label="Geology and mine markers">
        {projectLocationMarkers.map(({ location, left, top }) => (
          <button
            type="button"
            key={location.id}
            className={`osm-project-location is-${location.kind}${location.id === selectedLocationId ? ' is-selected' : ''}`}
            style={{ left, top }}
            title={`${location.name} · ${location.kind === 'geology' ? 'Geological record' : 'GIS location'}`}
            aria-label={`${location.name}, ${location.kind === 'geology' ? 'geological record' : 'GIS location'}, latitude ${location.latitude}, longitude ${location.longitude}`}
            aria-pressed={location.id === selectedLocationId}
            onClick={() => onSelectLocation(location.id)}
          >
            <span>{location.kind === 'geology' ? 'BH' : 'GIS'}</span>
            {showLabels && <small>{location.name}</small>}
          </button>
        ))}
        {boreholeMarkers.map(({ hole, left, top }) => (
          <button
            type="button"
            key={hole.id}
            className={`osm-geology-borehole${hole.anomaly ? ' has-anomaly' : ''}${environmentalAlertIds.has(hole.sectorId) ? ' has-environment-alert' : ''}${hole.id === selectedBoreholeId ? ' is-selected' : ''}`}
            style={{ left, top }}
            title={`${hole.name} · ${hole.depth} m · ${hole.strata}${hole.anomaly ? ' · anomaly alert' : ''}`}
            aria-label={`${hole.name}, ${hole.depth} m, ${hole.strata}${hole.anomaly ? ', anomaly alert' : ''}`}
            aria-pressed={hole.id === selectedBoreholeId}
            onClick={() => {
              if (onSelectBorehole) onSelectBorehole(hole);
              else onSelectSector(hole.sectorId);
            }}
          >
            BH
          </button>
        ))}
        {markers.map(({ site, left, top }) => {
          const selected = site.id === selectedSiteId;
          return (
            <button
              type="button"
              key={site.id}
              className={`google-mine-marker osm-mine-marker${selected ? " selected" : ""}`}
              style={{
                left,
                top,
                "--mine-status-color": statusColors[site.status] || "#168a78",
              }}
              aria-label={`${site.name}, ${site.status}${site.production ? `, ${site.production} thousand tonnes this month` : ""}`}
              aria-pressed={selected}
              onClick={() => onSelect(site.id)}
            >
              <span className="mine-map-marker-dot" />
              {showLabels && <span>{site.name}</span>}
            </button>
          );
        })}
      </div>

      <a
        className="osm-mine-map-attribution"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        aria-label="OpenStreetMap copyright and attribution"
      >
        © OpenStreetMap contributors
      </a>
    </div>
  );
}

export default OpenStreetMapMineMap;
