import { useState } from 'react';
import { CalendarPlus, Trash2 } from 'lucide-react';
import { CLIMBING_WORKOUT_TEMPLATES } from '../data/demoData';
import type { ParsedWorkout, PlannedEvent } from '../types';
import { getLocalDateString } from '../utils/date';
import { WorkoutBars } from './WorkoutBars';

interface PlannerTabProps {
  plannedEvents: PlannedEvent[];
  isDemo: boolean;
  onSyncWorkout: (workout: ParsedWorkout) => Promise<void>;
  onDeleteWorkout: (eventId: string | number) => Promise<void>;
}

export function PlannerTab({
  plannedEvents,
  isDemo,
  onSyncWorkout,
  onDeleteWorkout,
}: PlannerTabProps) {
  const tomorrow = getLocalDateString(1);
  const [date, setDate] = useState(tomorrow);
  const [name, setName] = useState(CLIMBING_WORKOUT_TEMPLATES[0].name);
  const [type, setType] = useState<'Ride' | 'VirtualRide'>('VirtualRide');
  const [description, setDescription] = useState(CLIMBING_WORKOUT_TEMPLATES[0].description);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) return;
    setSaving(true);
    try {
      await onSyncWorkout({
        date,
        name: name.trim(),
        type,
        description: description.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack-lg">
      <div className="planner-grid">
        {/* Workout Editor */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">結構化課表編輯器</h2>
              <p className="card-subtitle">
                使用 Intervals.icu 原生課表語法，寫入後自動同步至 Garmin 車錶
              </p>
            </div>
          </div>

          <form className="form-grid" onSubmit={handleSave}>
            <div className="field">
              <label htmlFor="wk-date">訓練日期</label>
              <input
                id="wk-date"
                type="date"
                className="input mono"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="wk-type">騎乘類型</label>
              <select
                id="wk-type"
                className="select"
                value={type}
                onChange={(e) => setType(e.target.value as 'Ride' | 'VirtualRide')}
              >
                <option value="VirtualRide">室內訓練台（VirtualRide）</option>
                <option value="Ride">戶外騎乘（Ride）</option>
              </select>
            </div>

            <div className="field full">
              <label htmlFor="wk-name">課表名稱</label>
              <input
                id="wk-name"
                type="text"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="field full">
              <label htmlFor="wk-desc">課表語法（% FTP / 時間 / 迴轉速）</label>
              <textarea
                id="wk-desc"
                className="textarea mono"
                rows={9}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="field full">
              <WorkoutBars description={description} />
            </div>

            <div className="field full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <CalendarPlus size={15} />
                {saving
                  ? '寫入中...'
                  : isDemo
                    ? '加入展示行事曆'
                    : '寫入 Intervals.icu 行事曆'}
              </button>
            </div>
          </form>
        </section>

        {/* Climbing Templates */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">爬坡 / FTP 經典課表範本</h2>
              <p className="card-subtitle">點選即可載入左側編輯器微調</p>
            </div>
          </div>

          <div className="template-list">
            {CLIMBING_WORKOUT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className="template-item"
                onClick={() => {
                  setName(tpl.name);
                  setType(tpl.type);
                  setDescription(tpl.description);
                }}
              >
                <div className="template-item-head">
                  <strong style={{ fontSize: 14 }}>{tpl.name}</strong>
                  <span className="badge badge-accent">{tpl.tag}</span>
                </div>
                <p className="helper-text" style={{ marginBottom: 6 }}>
                  {tpl.focus}
                </p>
                <div className="helper-text mono">
                  {tpl.durationLabel} · 預估 TSS ~{tpl.tssEst}
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Upcoming Planned Workouts */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">未來 14 天已排定課表</h2>
            <p className="card-subtitle">
              {isDemo
                ? '展示模式行事曆（連線 Intervals.icu 後會顯示你的真實排程）'
                : '同步自 Intervals.icu 行事曆'}
            </p>
          </div>
        </div>

        {plannedEvents.length === 0 ? (
          <p className="helper-text">未來 14 天尚未安排任何課表。你可以從上方範本新增，或請 AI 教練幫你排一週課表！</p>
        ) : (
          <div className="stack-lg" style={{ gap: 12 }}>
            {plannedEvents.map((ev, idx) => (
              <div key={ev.id ?? idx} className="workout-card" style={{ margin: 0 }}>
                <div className="workout-card-top">
                  <div>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
                      <span className="badge badge-pine mono">
                        {ev.start_date_local?.slice(0, 10)}
                      </span>
                      <span className="badge badge-neutral">
                        {ev.type === 'VirtualRide' ? '訓練台' : '外騎'}
                      </span>
                      {ev.icu_training_load != null && (
                        <span className="badge badge-neutral mono">
                          TSS {Math.round(ev.icu_training_load)}
                        </span>
                      )}
                    </div>
                    <h3 className="workout-card-title">{ev.name}</h3>
                  </div>
                  {ev.id != null && (
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => onDeleteWorkout(ev.id!)}
                      title="刪除此課表"
                    >
                      <Trash2 size={14} />
                      刪除
                    </button>
                  )}
                </div>
                {ev.description && (
                  <>
                    <WorkoutBars description={ev.description} />
                    <pre className="workout-code">{ev.description}</pre>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
