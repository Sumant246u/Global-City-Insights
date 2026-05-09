import { aqiColor, aqiLabel } from '../aqi.js';

function formatTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function CityModal({
  open,
  onClose,
  payload,
  fx,
  loading,
  error,
}) {
  if (!open) return null;

  const city = payload?.city;
  const s = payload?.snapshot;
  const rates = fx?.rates ?? {};
  const cur = city?.currencyCode;
  const rateInrPerUnit = cur === 'INR' ? 1 : rates[cur];
  const rupeesPerUnit =
    rateInrPerUnit != null ? (cur === 'INR' ? 1 : 1 / rateInrPerUnit) : null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-head">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
              {city?.name ?? 'City'}
            </h2>
            <div style={{ fontSize: 13, color: '#64748b' }}>{city?.country}</div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {loading && (
          <div className="center-pad">
            <div className="spinner" />
            <span style={{ marginLeft: 8 }}>Loading…</span>
          </div>
        )}
        {error && !loading && (
          <div className="error-banner">{error}</div>
        )}

        {!loading && !error && s && (
          <>
            <div className="modal-grid">
              <div className="gauge-panel">
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                  Temperature
                </div>
                <div
                  className="temp-gauge"
                  style={{
                    background: `conic-gradient(#0ea5e9 0deg ${
                      Math.min(Math.max((s.temperatureC + 10) / 50, 0), 1) * 360
                    }deg, #e2e8f0 0deg)`,
                  }}
                >
                  <div className="temp-gauge-inner">
                    <span className="temp-num">{s.temperatureC?.toFixed?.(1) ?? '—'}</span>
                    <span className="temp-unit">°C</span>
                  </div>
                </div>
              </div>

              <div className="aqi-panel">
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                  Air quality (AQI)
                </div>
                <div className="aqi-dot-row" style={{ '--aqi': aqiColor(s.aqi) }}>
                  <span className="aqi-dot" />
                  <div>
                    <div style={{ fontSize: 28, fontWeight: 700 }}>{s.aqi ?? '—'}</div>
                    <div style={{ fontSize: 13, color: '#64748b' }}>
                      {aqiLabel(s.aqi)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="fx-strip">
              <strong>{cur}</strong>
              <span style={{ color: '#64748b' }}>vs Indian Rupee</span>
              {rupeesPerUnit != null ? (
                <span>
                  1 {cur} ≈ {rupeesPerUnit.toFixed(4)} INR
                </span>
              ) : (
                <span style={{ color: '#94a3b8' }}>FX unavailable</span>
              )}
            </div>

            <table className="metrics-table">
              <tbody>
                <tr>
                  <td>Temperature</td>
                  <td>{s.temperatureC != null ? `${s.temperatureC.toFixed(1)} °C` : '—'}</td>
                </tr>
                <tr>
                  <td>Feels like</td>
                  <td>{s.feelsLikeC != null ? `${s.feelsLikeC.toFixed(1)} °C` : '—'}</td>
                </tr>
                <tr>
                  <td>AQI</td>
                  <td>{s.aqi ?? '—'}</td>
                </tr>
                <tr>
                  <td>Humidity</td>
                  <td>{s.humidity != null ? `${s.humidity}%` : '—'}</td>
                </tr>
                <tr>
                  <td>Pressure</td>
                  <td>{s.pressure != null ? `${s.pressure} hPa` : '—'}</td>
                </tr>
                <tr>
                  <td>Wind</td>
                  <td>{s.windSpeedMps != null ? `${s.windSpeedMps} m/s` : '—'}</td>
                </tr>
                <tr>
                  <td>Weather</td>
                  <td>{s.weatherDescription ?? s.weatherMain ?? '—'}</td>
                </tr>
                <tr>
                  <td>PM2.5</td>
                  <td>{s.pm25 != null ? `${s.pm25} µg/m³` : '—'}</td>
                </tr>
                <tr>
                  <td>PM10</td>
                  <td>{s.pm10 != null ? `${s.pm10} µg/m³` : '—'}</td>
                </tr>
                <tr>
                  <td>Population</td>
                  <td>{s.population != null ? s.population.toLocaleString() : '—'}</td>
                </tr>
              </tbody>
            </table>

            <div style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>
              Last updated: {formatTime(s.capturedAt)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
