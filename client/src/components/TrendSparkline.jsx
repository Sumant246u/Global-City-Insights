function pointsFromSeries(values, width, height, pad = 4) {
  const clean = values.filter((v) => typeof v === 'number' && !Number.isNaN(v));
  if (clean.length === 0) return '';
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const span = max - min || 1;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  return clean
    .map((v, i) => {
      const x = pad + (innerW * i) / Math.max(clean.length - 1, 1);
      const y = pad + innerH * (1 - (v - min) / span);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export default function TrendSparkline({ values, color = '#0ea5e9', label }) {
  const w = 280;
  const h = 72;
  const pts = pointsFromSeries(values, w, h);
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>{label}</div>
      {!pts ? (
        <div style={{ fontSize: 13, color: '#94a3b8' }}>No trend data yet.</div>
      ) : (
        <svg width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <polyline
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={pts}
          />
        </svg>
      )}
    </div>
  );
}
