import { useState } from 'react';
import { CheckCircle2, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import { GEMINI_MODELS } from '../services/gemini';
import { testIntervalsConnection } from '../services/intervals';
import type { AppSettings, GeminiModelId } from '../types';

interface SettingsModalProps {
  settings: AppSettings;
  isSignedIn: boolean;
  onSave: (settings: AppSettings) => void;
  onClearKeys: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  isSignedIn,
  onSave,
  onClearKeys,
  onClose,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleTestIntervals = async () => {
    if (!draft.intervalsApiKey.trim()) {
      setTestResult({ ok: false, msg: '請先填入 Intervals.icu API Key。' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const info = await testIntervalsConnection(
        draft.intervalsAthleteId,
        draft.intervalsApiKey,
      );
      setTestResult({
        ok: true,
        msg: `連線成功！帳號：${info.name || info.id}${info.ftp ? `（FTP ${info.ftp}W）` : ''}`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        msg: err instanceof Error ? err.message : '連線失敗，請確認 API Key 與 Athlete ID。',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <KeyRound size={20} color="var(--accent)" />
            <h2 id="settings-modal-title" className="modal-title">
              API 連線設定
            </h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="關閉">
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 10,
            background: 'var(--pine-soft)',
            color: 'var(--pine)',
            fontSize: 13,
            marginBottom: 18,
          }}
        >
          <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            {isSignedIn
              ? '已啟用跨裝置雲端同步：你的設定、API Key 與檔案會加密存放於你專屬的個人雲端空間（僅你本人 Google 帳號登入後可讀寫），電腦與手機即時同步。'
              : '未登入狀態下，所有 API Key 僅儲存在目前瀏覽器本機；若想在手機與電腦自動同步，請先點選右上角「Sign in with Google」。'}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="stack-lg" style={{ gap: 14 }}>
          <div className="field">
            <label htmlFor="set-athlete-id">Intervals.icu Athlete ID</label>
            <input
              id="set-athlete-id"
              className="input mono"
              placeholder="0（自動對應 API Key 帳號）或 i123456"
              value={draft.intervalsAthleteId}
              onChange={(e) => setDraft({ ...draft, intervalsAthleteId: e.target.value })}
            />
            <p className="helper-text">
              填 <code>0</code> 會自動對應你的 API Key 帳號；也可在 Intervals.icu → Settings →
              Developer Settings 查看（例如 <code>i123456</code>）。
            </p>
          </div>

          <div className="field">
            <label htmlFor="set-icu-key">Intervals.icu API Key</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="set-icu-key"
                type="password"
                className="input mono"
                placeholder="貼上 Intervals.icu Developer Settings 產生的 API Key"
                value={draft.intervalsApiKey}
                onChange={(e) => setDraft({ ...draft, intervalsApiKey: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleTestIntervals}
                disabled={testing}
              >
                {testing ? '測試中...' : '測試連線'}
              </button>
            </div>
            {testResult && (
              <p
                className="helper-text"
                style={{
                  color: testResult.ok ? 'var(--pine)' : 'var(--crimson)',
                  fontWeight: 600,
                }}
              >
                {testResult.msg}
              </p>
            )}
          </div>

          <div className="divider" />

          <div className="field">
            <label htmlFor="set-gemini-key">Google Gemini API Key</label>
            <input
              id="set-gemini-key"
              type="password"
              className="input mono"
              placeholder="AQ...（Google AI Studio 產生的金鑰）"
              value={draft.geminiApiKey}
              onChange={(e) => setDraft({ ...draft, geminiApiKey: e.target.value })}
            />
            <p className="helper-text">
              可至 Google AI Studio 建立 API Key（Google AI Pro 訂閱者可於 AI Studio 領取每月 $10 抵免額）。
            </p>
          </div>

          <div className="field">
            <label htmlFor="set-gemini-model">Gemini 教練模型</label>
            <select
              id="set-gemini-model"
              className="select"
              value={draft.geminiModel}
              onChange={(e) =>
                setDraft({ ...draft, geminiModel: e.target.value as GeminiModelId })
              }
            >
              {GEMINI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} — {m.desc}
                </option>
              ))}
            </select>
          </div>

          <div className="divider" />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--crimson)' }}
              onClick={() => {
                onClearKeys();
                setDraft({ ...draft, intervalsApiKey: '', geminiApiKey: '' });
                setTestResult(null);
              }}
            >
              <Trash2 size={14} />
              清除已儲存金鑰
            </button>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                取消
              </button>
              <button type="submit" className="btn btn-primary">
                <CheckCircle2 size={15} />
                儲存並套用
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
