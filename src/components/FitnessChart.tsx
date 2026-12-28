import { useState } from 'react';
import type { WellnessDay } from '../types';

interface FitnessChartProps {
  data: WellnessDay[];
}

export function FitnessChart({ data }: FitnessChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data.length) {
    return <p className="helper-text">尚無足夠的體能曲線資料。</p>;
  }

  const width = 760;
  const height = 230;
  const pad = { top: 18, right: 56, bottom: 28, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const ctlVals = data.map((d) => d.ctl ?? 0);
  const atlVals = data.map((d) => d.atl ?? 0);
  const tsbVals = data.map((d) => +((d.ctl ?? 0) - (d.atl ?? 0)).toFixed(1));

  const maxLoad = Math.max(30, ...ctlVals, ...atlVals) * 1.15;
  const minVal = Math.min(-20, ...tsbVals) * 1.15;
  const range = maxLoad - minVal || 1;

  const xAt = (i: number) =>
    pad.left + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
  const yAt = (v: number) => pad.top + ((maxLoad - v) / range) * plotH;

  const makePath = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');

  const ctlPath = makePath(ctlVals);
  const atlPath = makePath(atlVals);
  const tsbPath = makePath(tsbVals);
  const zeroY = yAt(0);

  const lastIdx = data.length - 1;
  const ctlArea = `${ctlPath} L${xAt(lastIdx).toFixed(1)},${zeroY.toFixed(1)} L${xAt(0).toFixed(1)},${zeroY.toFixed(1)} Z`;

  // Compute non-overlapping Y positions for right-edge direct line labels
  const rawEndLabels = [
    { key: 'CTL', y: yAt(ctlVals[lastIdx]), color: '#2563eb' },
    { key: 'ATL', y: yAt(atlVals[lastIdx]), color: '#d94e1f' },
    { key: 'TSB', y: yAt(tsbVals[lastIdx]), color: '#1f6f54' },
  ].sort((a, b) => a.y - b.y);

  const minLabelGap = 14;
  for (let i = 1; i < rawEndLabels.length; i++) {
    if (rawEndLabels[i].y - rawEndLabels[i - 1].y < minLabelGap) {
      rawEndLabels[i].y = rawEndLabels[i - 1].y + minLabelGap;
    }
  }

  const activeDay = hoverIdx !== null ? data[hoverIdx] : data[lastIdx];
  const activeTsb = activeDay ? +(activeDay.ctl - activeDay.atl).toFixed(1) : 0;

  return (
    <div className="chart-wrap">
      <div className="card-header" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <div>
          <h3 className="card-title">28 天體能與疲勞趨勢（PMC）</h3>
          <p className="card-subtitle">滑鼠移過或點擊日期檢視每日 CTL / ATL / TSB 與 HRV</p>
        </div>
        <div className="chart-legend" aria-label="圖表圖例">
          <span className="legend-item">
            <span className="legend-line" style={{ background: '#2563eb' }} />
            體能 CTL（藍實線）
          </span>
          <span className="legend-item">
            <span className="legend-line" style={{ background: '#d94e1f' }} />
            疲勞 ATL（橘實線）
          </span>
          <span className="legend-item">
            <span className="legend-line dashed" style={{ borderColor: '#1f6f54' }} />
            狀態 TSB（綠虛線）
          </span>
        </div>
      </div>

      {activeDay && (
        <div className="chart-readout mono" role="status">
          <span className="chart-readout-date">{activeDay.id}</span>
          <span className="chart-readout-item">
            <span className="legend-dot" style={{ background: '#2563eb' }} />
            CTL {activeDay.ctl.toFixed(1)}
          </span>
          <span className="chart-readout-item">
            <span className="legend-dot" style={{ background: '#d94e1f' }} />
            ATL {activeDay.atl.toFixed(1)}
          </span>
          <span className="chart-readout-item">
            <span className="legend-dot" style={{ background: '#1f6f54' }} />
            TSB {activeTsb > 0 ? `+${activeTsb}` : activeTsb}
          </span>
          {activeDay.hrv != null && (
            <span className="chart-readout-item">HRV {activeDay.hrv}ms</span>
          )}
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* Horizontal grid lines */}
        {[maxLoad * 0.75, maxLoad * 0.4, 0, minVal * 0.65].map((val, idx) => {
          const y = yAt(val);
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke={val === 0 ? '#cfc9bc' : '#ece9e1'}
                strokeDasharray={val === 0 ? undefined : '3 4'}
                strokeWidth={1}
              />
              <text
                x={pad.left - 8}
                y={y + 3}
                textAnchor="end"
                fontSize="10"
                fill="#78716c"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(val)}
              </text>
            </g>
          );
        })}

        {/* CTL subtle fill */}
        <path d={ctlArea} fill="rgba(37, 99, 235, 0.08)" />

        {/* Series lines */}
        <path d={tsbPath} fill="none" stroke="#1f6f54" strokeWidth={1.85} strokeDasharray="5 3" />
        <path d={atlPath} fill="none" stroke="#d94e1f" strokeWidth={2.1} />
        <path d={ctlPath} fill="none" stroke="#2563eb" strokeWidth={2.5} />

        {/* Right-edge direct line labels */}
        {rawEndLabels.map((lbl) => (
          <text
            key={lbl.key}
            x={width - pad.right + 8}
            y={lbl.y + 3.5}
            fontSize="11"
            fontWeight="700"
            fill={lbl.color}
            fontFamily="JetBrains Mono, monospace"
          >
            {lbl.key}
          </text>
        ))}

        {/* Hover line & dots */}
        {hoverIdx !== null && (
          <g>
            <line
              x1={xAt(hoverIdx)}
              x2={xAt(hoverIdx)}
              y1={pad.top}
              y2={height - pad.bottom}
              stroke="#a8a29e"
              strokeWidth={1}
              strokeDasharray="2 2"
            />
            <circle cx={xAt(hoverIdx)} cy={yAt(ctlVals[hoverIdx])} r={4} fill="#2563eb" />
            <circle cx={xAt(hoverIdx)} cy={yAt(atlVals[hoverIdx])} r={4} fill="#d94e1f" />
            <circle cx={xAt(hoverIdx)} cy={yAt(tsbVals[hoverIdx])} r={3.5} fill="#1f6f54" />
          </g>
        )}

        {/* X axis date labels */}
        {data.map((d, i) => {
          if (i !== 0 && i !== lastIdx && i % 6 !== 0) return null;
          return (
            <text
              key={d.id}
              x={xAt(i)}
              y={height - 6}
              textAnchor="middle"
              fontSize="10"
              fill="#78716c"
              fontFamily="JetBrains Mono, monospace"
            >
              {d.id.slice(5)}
            </text>
          );
        })}

        {/* Interactive hit targets */}
        {data.map((d, i) => {
          const stepW = plotW / Math.max(1, data.length - 1);
          return (
            <rect
              key={`hit-${d.id}`}
              x={xAt(i) - stepW / 2}
              y={pad.top}
              width={stepW}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
              onClick={() => setHoverIdx(i)}
            />
          );
        })}
      </svg>
    </div>
  );
}
