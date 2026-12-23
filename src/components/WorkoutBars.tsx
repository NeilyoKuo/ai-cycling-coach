import { parseWorkoutBars } from '../services/gemini';
import type { WorkoutBarSegment } from '../types';

const ZONE_COLORS: Record<WorkoutBarSegment['zone'], string> = {
  1: 'var(--z1)',
  2: 'var(--z2)',
  3: 'var(--z3)',
  4: 'var(--z4)',
  5: 'var(--z5)',
  6: 'var(--z6)',
};

interface WorkoutBarsProps {
  description: string;
}

export function WorkoutBars({ description }: WorkoutBarsProps) {
  const segments = parseWorkoutBars(description);
  if (segments.length === 0) return null;

  const totalMins = segments.reduce((sum, s) => sum + s.durationMins, 0);
  const maxPct = Math.max(115, ...segments.map((s) => s.intensityPct));

  return (
    <div>
      <div className="workout-bars" aria-label="課表功率強度分佈圖">
        {segments.map((seg, idx) => {
          const widthPct = (seg.durationMins / totalMins) * 100;
          const heightPct = Math.max(16, Math.min(100, (seg.intensityPct / maxPct) * 100));
          return (
            <div
              key={idx}
              className="workout-bar-seg"
              style={{ width: `${widthPct}%` }}
              title={`${seg.label}（約 ${seg.intensityPct}% FTP）`}
            >
              <div
                className="workout-bar-fill"
                style={{
                  height: `${heightPct}%`,
                  backgroundColor: ZONE_COLORS[seg.zone],
                }}
              />
            </div>
          );
        })}
      </div>
      <div
        className="helper-text mono"
        style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}
      >
        <span>總時長約 {Math.round(totalMins)} 分鐘</span>
        <span>區段數：{segments.length}</span>
      </div>
    </div>
  );
}
