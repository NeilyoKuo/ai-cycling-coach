import { useRef, useState } from 'react';
import { Download, Plus, Save, Trash2, Upload } from 'lucide-react';
import type { AthleteProfile, CoachMemoryItem } from '../types';

interface ProfileTabProps {
  profile: AthleteProfile;
  memories: CoachMemoryItem[];
  onSaveProfile: (profile: AthleteProfile) => void;
  onAddMemory: (category: CoachMemoryItem['category'], content: string) => void;
  onDeleteMemory: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
}

const MEMORY_LABELS: Record<CoachMemoryItem['category'], string> = {
  injury: '傷病／警訊',
  preference: '訓練偏好',
  schedule: '作息／時間',
  physiology: '生理反應',
};

export function ProfileTab({
  profile,
  memories,
  onSaveProfile,
  onAddMemory,
  onDeleteMemory,
  onExportBackup,
  onImportBackup,
}: ProfileTabProps) {
  const [draft, setDraft] = useState<AthleteProfile>(profile);
  const [memCategory, setMemCategory] = useState<CoachMemoryItem['category']>('preference');
  const [memContent, setMemContent] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(draft);
  };

  const handleMemorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memContent.trim()) return;
    onAddMemory(memCategory, memContent.trim());
    setMemContent('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="stack-lg">
      {/* Athlete Profile Form */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">選手檔案與目標賽事</h2>
            <p className="card-subtitle">
              AI 教練會根據這裡的 FTP、體重、賽事日期與每週可用時間來客製課表
            </p>
          </div>
        </div>

        <form className="form-grid" onSubmit={handleProfileSubmit}>
          <div className="field">
            <label htmlFor="prof-name">騎士名稱</label>
            <input
              id="prof-name"
              className="input"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="prof-weight">體重 (kg)</label>
            <input
              id="prof-weight"
              type="number"
              step="0.1"
              className="input mono"
              value={draft.weightKg}
              onChange={(e) => setDraft({ ...draft, weightKg: parseFloat(e.target.value) || 0 })}
            />
          </div>

          <div className="field">
            <label htmlFor="prof-ftp">目前 FTP (W)</label>
            <input
              id="prof-ftp"
              type="number"
              className="input mono"
              value={draft.ftp}
              onChange={(e) => setDraft({ ...draft, ftp: parseInt(e.target.value, 10) || 0 })}
            />
          </div>

          <div className="field">
            <label htmlFor="prof-target-ftp">目標 FTP (W)</label>
            <input
              id="prof-target-ftp"
              type="number"
              className="input mono"
              value={draft.targetFtp}
              onChange={(e) =>
                setDraft({ ...draft, targetFtp: parseInt(e.target.value, 10) || 0 })
              }
            />
          </div>

          <div className="field">
            <label htmlFor="prof-lthr">閾值心率 LTHR (bpm)</label>
            <input
              id="prof-lthr"
              type="number"
              className="input mono"
              value={draft.lthr}
              onChange={(e) => setDraft({ ...draft, lthr: parseInt(e.target.value, 10) || 0 })}
            />
          </div>

          <div className="field">
            <label htmlFor="prof-maxhr">最大心率 Max HR (bpm)</label>
            <input
              id="prof-maxhr"
              type="number"
              className="input mono"
              value={draft.maxHr}
              onChange={(e) => setDraft({ ...draft, maxHr: parseInt(e.target.value, 10) || 0 })}
            />
          </div>

          <div className="field">
            <label htmlFor="prof-event">目標賽事／挑戰名稱</label>
            <input
              id="prof-event"
              className="input"
              value={draft.targetEventName}
              onChange={(e) => setDraft({ ...draft, targetEventName: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="prof-event-date">目標日期</label>
            <input
              id="prof-event-date"
              type="date"
              className="input mono"
              value={draft.targetEventDate}
              onChange={(e) => setDraft({ ...draft, targetEventDate: e.target.value })}
            />
          </div>

          <div className="field full">
            <label htmlFor="prof-event-notes">賽事目標與爬坡重點備註</label>
            <textarea
              id="prof-event-notes"
              className="textarea"
              rows={2}
              value={draft.targetEventNotes}
              onChange={(e) => setDraft({ ...draft, targetEventNotes: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="prof-weekday">平日可訓練時段</label>
            <input
              id="prof-weekday"
              className="input"
              value={draft.weekdayHours}
              onChange={(e) => setDraft({ ...draft, weekdayHours: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="prof-weekend">週末可訓練時段</label>
            <input
              id="prof-weekend"
              className="input"
              value={draft.weekendHours}
              onChange={(e) => setDraft({ ...draft, weekendHours: e.target.value })}
            />
          </div>

          <div className="field full">
            <label htmlFor="prof-equip">現有裝備</label>
            <input
              id="prof-equip"
              className="input"
              value={draft.equipment}
              onChange={(e) => setDraft({ ...draft, equipment: e.target.value })}
            />
          </div>

          <div className="field full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary">
              <Save size={15} />
              儲存選手檔案
            </button>
          </div>
        </form>
      </section>

      {/* Coach Long-Term Memory */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">教練長期記憶庫</h2>
            <p className="card-subtitle">
              記錄傷病史、膝蓋狀況、偏好課表或作息限制，AI 教練每次排課都會自動遵守
            </p>
          </div>
        </div>

        <form
          onSubmit={handleMemorySubmit}
          style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}
        >
          <select
            className="select"
            style={{ width: 150 }}
            value={memCategory}
            onChange={(e) => setMemCategory(e.target.value as CoachMemoryItem['category'])}
          >
            <option value="preference">訓練偏好</option>
            <option value="injury">傷病／警訊</option>
            <option value="schedule">作息／時間</option>
            <option value="physiology">生理反應</option>
          </select>
          <input
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="例如：「週三固定加班不能騎車」或「陡坡迴轉速低於 70rpm 膝蓋會不適」"
            value={memContent}
            onChange={(e) => setMemContent(e.target.value)}
          />
          <button type="submit" className="btn btn-dark">
            <Plus size={15} />
            新增記憶
          </button>
        </form>

        <div className="memory-list">
          {memories.map((m) => (
            <div key={m.id} className="memory-item">
              <div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                  <span
                    className={`badge ${
                      m.category === 'injury'
                        ? 'badge-crimson'
                        : m.category === 'physiology'
                          ? 'badge-pine'
                          : 'badge-neutral'
                    }`}
                  >
                    {MEMORY_LABELS[m.category]}
                  </span>
                  <span className="helper-text mono">{m.createdAt}</span>
                </div>
                <div style={{ fontSize: 14 }}>{m.content}</div>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => onDeleteMemory(m.id)}
                title="刪除記憶"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Backup / Restore */}
      <section className="card">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="card-title">跨裝置備份與還原（JSON）</h2>
            <p className="card-subtitle">
              匯出檔案包含選手檔案、教練記憶庫與對話紀錄（為保護隱私，不會匯出 API Key）
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onExportBackup}>
              <Download size={14} />
              匯出備份 JSON
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              匯入還原
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
