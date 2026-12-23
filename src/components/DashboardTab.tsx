import {
  Activity,
  Flame,
  HeartPulse,
  Mountain,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { AthleteProfile, IntervalsActivity, WellnessDay } from '../types';
import { diffDaysFromLocalToday } from '../utils/date';
import { FitnessChart } from './FitnessChart';

interface DashboardTabProps {
  profile: AthleteProfile;
  activities: IntervalsActivity[];
  wellness: WellnessDay[];
  isDemo: boolean;
  syncing: boolean;
  onSync: () => void;
  onOpenSettings: () => void;
  onAnalyzeActivity: (activity: IntervalsActivity) => void;
}

function getFormStatus(tsb: number): { label: string; badgeClass: string } {
  if (tsb > 15) return { label: '完全恢復 / 狀態極佳', badgeClass: 'badge-pine' };
  if (tsb >= 5) return { label: '新鮮（適合測驗/比賽）', badgeClass: 'badge-pine' };
  if (tsb >= -10) return { label: '灰色區間（維持）', badgeClass: 'badge-neutral' };
  if (tsb >= -25) return { label: '最佳訓練區間', badgeClass: 'badge-ochre' };
  return { label: '高疲勞（注意恢復）', badgeClass: 'badge-crimson' };
}

function formatDuration(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.round((secs % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function DashboardTab({
  profile,
  activities,
  wellness,
  isDemo,
  syncing,
  onSync,
  onOpenSettings,
  onAnalyzeActivity,
}: DashboardTabProps) {
  const latest = wellness[wellness.length - 1];
  const prev7 = wellness.length >= 8 ? wellness[wellness.length - 8] : wellness[0];
  const ctl = latest?.ctl ?? 0;
  const atl = latest?.atl ?? 0;
  const tsb = +(ctl - atl).toFixed(1);
  const ramp7d = latest && prev7 ? +(ctl - prev7.ctl).toFixed(1) : 0;
  const formStatus = getFormStatus(tsb);

  const wkg = profile.weightKg > 0 ? (profile.ftp / profile.weightKg).toFixed(2) : '-';
  const targetWkg =
    profile.weightKg > 0 ? (profile.targetFtp / profile.weightKg).toFixed(2) : '-';

  const rawDaysToRace = profile.targetEventDate
    ? diffDaysFromLocalToday(profile.targetEventDate)
    : null;
  const daysToRace = rawDaysToRace !== null ? Math.max(0, rawDaysToRace) : null;

  const hrvValues = wellness
    .slice(-7)
    .map((w) => w.hrv)
    .filter((v): v is number => typeof v === 'number');
  const avgHrv =
    hrvValues.length > 0
      ? Math.round(hrvValues.reduce((a, b) => a + b, 0) / hrvValues.length)
      : null;

  return (
    <div className="stack-lg">
      {isDemo && (
        <div className="notice-banner" role="status">
          <div className="notice-banner-left">
            <Sparkles size={18} />
            <span>
              目前為<strong>展示模式（範例數據）</strong>。填入你的 Intervals.icu 與 Gemini API Key
              後即可同步個人 Garmin 數據並啟用專屬 AI 教練。
            </span>
          </div>
          <button className="btn btn-dark btn-sm" onClick={onOpenSettings}>
            立即連線設定
          </button>
        </div>
      )}

      {/* Race Goal Countdown Strip */}
      <section className="race-strip" aria-label="目標賽事倒數">
        <div>
          <div className="race-kicker">爬坡與 FTP 週期化目標</div>
          <h1 className="race-title">{profile.targetEventName}</h1>
          <p className="race-notes">{profile.targetEventNotes}</p>
        </div>
        <div className="race-metrics">
          {daysToRace !== null && (
            <div className="race-stat">
              <span className="race-stat-label">距離目標日</span>
              <span className="race-stat-value accent mono">{daysToRace} 天</span>
            </div>
          )}
          <div className="race-stat">
            <span className="race-stat-label">目標推力比</span>
            <span className="race-stat-value mono">{targetWkg} W/kg</span>
          </div>
        </div>
      </section>

      {/* 4 Telemetry KPIs */}
      <section className="kpi-grid" aria-label="核心訓練指標">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>FTP & 推力比</span>
            <Mountain size={16} color="var(--accent)" />
          </div>
          <div className="kpi-value mono">
            {profile.ftp}
            <span className="kpi-unit">W</span>
          </div>
          <div className="kpi-meta">
            <span className="badge badge-accent mono">{wkg} W/kg</span>
            <span>目標 {profile.targetFtp}W</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>體能指數（CTL）</span>
            <TrendingUp size={16} color="var(--slate-blue)" />
          </div>
          <div className="kpi-value mono">{ctl.toFixed(1)}</div>
          <div className="kpi-meta">
            <span
              className={`badge mono ${
                ramp7d > 7 ? 'badge-crimson' : ramp7d >= 2 ? 'badge-pine' : 'badge-neutral'
              }`}
            >
              7日變化 {ramp7d >= 0 ? `+${ramp7d}` : ramp7d}
            </span>
            <span>疲勞 ATL {atl.toFixed(1)}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>狀態（Form / TSB）</span>
            <Flame size={16} color="var(--ochre)" />
          </div>
          <div className="kpi-value mono">{tsb > 0 ? `+${tsb}` : tsb}</div>
          <div className="kpi-meta">
            <span className={`badge ${formStatus.badgeClass}`}>{formStatus.label}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>晨間恢復（HRV / 睡眠）</span>
            <HeartPulse size={16} color="var(--pine)" />
          </div>
          <div className="kpi-value mono">
            {latest?.hrv ?? '-'}
            <span className="kpi-unit">ms</span>
          </div>
          <div className="kpi-meta">
            <span>靜息心率 {latest?.restingHR ?? '-'} bpm</span>
            {avgHrv && <span className="mono">7日均 {avgHrv}ms</span>}
          </div>
        </div>
      </section>

      {/* PMC Chart */}
      <section className="card">
        <FitnessChart data={wellness} />
      </section>

      {/* Recent Activities */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">近期騎乘紀錄</h2>
            <p className="card-subtitle">
              點選任一騎乘即可交給 AI 教練深度分析功率分配、爬坡配速與心率漂移
            </p>
          </div>
          {!isDemo && (
            <button className="btn btn-secondary btn-sm" onClick={onSync} disabled={syncing}>
              <RefreshCw size={14} className={syncing ? 'spin' : ''} />
              {syncing ? '同步中...' : '重新同步'}
            </button>
          )}
        </div>

        {activities.length === 0 ? (
          <p className="helper-text">近 28 天內尚無騎乘活動。</p>
        ) : (
          <div className="activity-list">
            {activities.slice(0, 8).map((act) => (
              <div key={act.id} className="activity-row">
                <div>
                  <h3 className="activity-name">{act.name || '未命名騎乘'}</h3>
                  <div className="activity-date">
                    <span className="mono">{act.start_date_local?.slice(0, 10)}</span>
                    <span className="badge badge-neutral">
                      {act.type === 'VirtualRide' ? '訓練台' : '外騎'}
                    </span>
                    {act.decoupling != null && (
                      <span className="mono">漂移 {act.decoupling.toFixed(1)}%</span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="activity-metric-label">時間 / 距離</span>
                  <span className="activity-metric-val mono">
                    {formatDuration(act.moving_time)} · {(act.distance / 1000).toFixed(1)}k
                  </span>
                </div>

                <div>
                  <span className="activity-metric-label">總爬升</span>
                  <span className="activity-metric-val mono">
                    +{Math.round(act.total_elevation_gain || 0)} m
                  </span>
                </div>

                <div>
                  <span className="activity-metric-label">NP / 心率</span>
                  <span className="activity-metric-val mono">
                    {act.icu_weighted_avg_watts ?? act.icu_average_watts ?? '-'}W /{' '}
                    {act.average_heartrate ? `${Math.round(act.average_heartrate)}bpm` : '-'}
                  </span>
                </div>

                <div>
                  <span className="activity-metric-label">負荷 TSS</span>
                  <span className="activity-metric-val mono">
                    {act.icu_training_load ? Math.round(act.icu_training_load) : '-'}
                  </span>
                </div>

                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => onAnalyzeActivity(act)}
                  title="交給 AI 教練分析這趟騎乘"
                >
                  <Activity size={14} />
                  AI 分析
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
