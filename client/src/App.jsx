import { useCallback, useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import icon2x from 'leaflet/dist/images/marker-icon-2x.png';
import icon from 'leaflet/dist/images/marker-icon.png';
import shadow from 'leaflet/dist/images/marker-shadow.png';
import { fetchCities, fetchFxInr, fetchLatest } from './api.js';
import CityModal from './components/CityModal.jsx';
import './App.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: icon2x,
  iconUrl: icon,
  shadowUrl: shadow,
});

function MapResize() {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    const el = map.getContainer().parentElement;
    if (el) ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  return null;
}

const POLL_MS = 30_000;

export default function App() {
  const [cities, setCities] = useState([]);
  const [listError, setListError] = useState(null);
  const [listLoading, setListLoading] = useState(true);

  const [fx, setFx] = useState(null);
  const [fxError, setFxError] = useState(null);

  const [selectedId, setSelectedId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  const loadList = useCallback(async () => {
    try {
      setListError(null);
      const data = await fetchCities();
      setCities(data);
    } catch (e) {
      setListError(e.message);
    } finally {
      setListLoading(false);
    }
  }, []);

  const loadFx = useCallback(async () => {
    try {
      setFxError(null);
      const data = await fetchFxInr();
      setFx(data);
    } catch (e) {
      setFxError(e.message);
    }
  }, []);

  const loadDetail = useCallback(async (cityId) => {
    if (!cityId) return;
    setDetailLoading(true);
    setDetailError(null);
    try {
      const latest = await fetchLatest(cityId);
      setDetail(latest);
    } catch (e) {
      setDetailError(e.message);
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList();
    loadFx();
    const id = setInterval(() => {
      loadList();
      loadFx();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [loadList, loadFx]);

  useEffect(() => {
    if (!modalOpen || !selectedId) return;
    loadDetail(selectedId);
    const id = setInterval(() => loadDetail(selectedId), POLL_MS);
    return () => clearInterval(id);
  }, [modalOpen, selectedId, loadDetail]);

  const center = useMemo(() => [20, 0], []);

  const openCity = (id) => {
    setSelectedId(id);
    setModalOpen(true);
  };

  return (
    <div className="layout">
      <header className="top-bar">
        <div>
          <h1 className="title">Global City Insights</h1>
          <p className="subtitle">
            Live weather, air quality, and population — refreshed every 30 seconds.
          </p>
        </div>
        <div className="status-cluster">
          {listLoading && (
            <span className="pill muted">
              <span className="spinner small" /> Loading cities…
            </span>
          )}
          {listError && <span className="pill danger">Cities: {listError}</span>}
          {fxError && <span className="pill warn">FX: {fxError}</span>}
          {!fxError && fx?.fetchedAt && (
            <span className="pill ok">FX updated</span>
          )}
        </div>
      </header>

      <main className="map-shell">
        {listLoading ? (
          <div className="map-loading">
            <div className="spinner" />
          </div>
        ) : (
          <MapContainer center={center} zoom={2} className="map">
            <MapResize />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/">OSM</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {cities.slice(0, 10).map((c) => (
              <Marker
                key={c.id}
                position={[c.lat, c.lon]}
                eventHandlers={{
                  click: () => openCity(c.id),
                }}
              >
                <Popup>
                  <button type="button" className="linkish" onClick={() => openCity(c.id)}>
                    {c.name}
                  </button>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}
      </main>

      <CityModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedId(null);
        }}
        payload={detail}
        fx={fx}
        loading={detailLoading}
        error={detailError}
      />
    </div>
  );
}
