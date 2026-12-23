import { useEffect, useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Coins,
  ExternalLink,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
} from 'lucide-react';
import { parseWorkoutBlocks } from '../services/gemini';
import type {
  AppSettings,
  AthleteProfile,
  ChatMessage,
  CoachMemoryItem,
  IntervalsActivity,
  MonthlyUsageSummary,
  ParsedWorkout,
  WellnessDay,
} from '../types';
import { WorkoutBars } from './WorkoutBars';

interface CoachTabProps {
  messages: ChatMessage[];
  streaming: boolean;
  settings: AppSettings;
  profile: AthleteProfile;
  memories: CoachMemoryItem[];
  activities: IntervalsActivity[];
  wellness: WellnessDay[];
  monthlyUsage: MonthlyUsageSummary;
  isDemo: boolean;
  pendingPrompt: string | null;
  onClearPendingPrompt: () => void;
  onSendMessage: (text: string) => void;
  onResetChat: () => void;
  onResetMonthlyUsage: () => void;
  onSyncWorkout: (workout: ParsedWorkout) => Promise<void>;
  onOpenSettings: () => void;
}

const QUICK_PROMPTS = [
  '幫我檢查最近 7 天的疲勞度（TSB）與 HRV 趨勢，今天適合練高強度還是 Zone 2？',
  '針對我的武嶺／爬坡與 FTP 目標，幫我排本週剩餘天數的課表（平日訓練台 60 分鐘、週末長爬坡）。',
  '我最近一趟長爬坡的心率漂移與配速表現如何？有哪些可以改進的地方？',
  '距離目標賽事的週期化階段該怎麼安排？何時該進減量週（Deload）？',
];

function renderSimpleMarkdown(text: string) {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    elements.push(
      <ul key={`${keyPrefix}-ul`}>
        {listItems.map((item, idx) => (
          <li key={idx} dangerouslySetInnerHTML={{ __html: formatInline(item) }} />
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      listItems.push(trimmed.slice(2));
      return;
    }
    flushList(`l-${idx}`);
    if (!trimmed) return;
    if (trimmed.startsWith('### ')) {
      elements.push(<h4 key={idx}>{trimmed.slice(4)}</h4>);
    } else if (trimmed.startsWith('## ')) {
      elements.push(<h3 key={idx}>{trimmed.slice(3)}</h3>);
    } else {
      elements.push(
        <p key={idx} dangerouslySetInnerHTML={{ __html: formatInline(trimmed) }} />,
      );
    }
  });
  flushList('end');
  return <div className="md-body">{elements}</div>;
}

function formatInline(raw: string): string {
  const escaped = raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

export function CoachTab({
  messages,
  streaming,
  settings,
  profile,
  memories,
  activities,
  wellness,
  monthlyUsage,
  isDemo,
  pendingPrompt,
  onClearPendingPrompt,
  onSendMessage,
  onResetChat,
  onResetMonthlyUsage,
  onSyncWorkout,
  onOpenSettings,
}: CoachTabProps) {
  const [input, setInput] = useState('');
  const [syncedKeys, setSyncedKeys] = useState<Record<string, boolean>>({});
  const [syncingKey, setSyncingKey] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  useEffect(() => {
    if (pendingPrompt) {
      setInput(pendingPrompt);
      onClearPendingPrompt();
    }
  }, [pendingPrompt, onClearPendingPrompt]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || streaming) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const handleSyncCard = async (key: string, workout: ParsedWorkout) => {
    setSyncingKey(key);
    try {
      await onSyncWorkout(workout);
      setSyncedKeys((prev) => ({ ...prev, [key]: true }));
    } finally {
      setSyncingKey(null);
    }
  };

  const latestW = wellness[wellness.length - 1];
  const tsb = latestW ? +(latestW.ctl - latestW.atl).toFixed(1) : 0;

  const budgetUsd = monthlyUsage.monthlyBudgetUsd || 10;
  const usedPct = Math.min(100, (monthlyUsage.estimatedCostUsd / budgetUsd) * 100);
  const remainingUsd = Math.max(0, budgetUsd - monthlyUsage.estimatedCostUsd);
  const barColor =
    usedPct >= 85 ? 'var(--crimson)' : usedPct >= 60 ? 'var(--ochre)' : 'var(--pine)';

  const formatUsd = (val: number) => (val < 0.01 && val > 0 ? `$${val.toFixed(4)}` : `$${val.toFixed(3)}`);

  return (
    <div className="coach-layout">
      <section className="chat-panel">
        <div className="chat-header">
          <div>
            <h2 className="card-title">AI 單車教練對話</h2>
            <p className="card-subtitle">
              模型：<span className="mono">{settings.geminiModel}</span> · 已自動載入近 10 次騎乘與
              HRV 狀態
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={onResetChat}
              disabled={messages.length === 0 || streaming}
              title="開新對話"
            >
              <RotateCcw size={14} />
              新對話
            </button>
          </div>
        </div>

        <div className="chat-messages">
          {!settings.geminiApiKey && (
            <div className="notice-banner" style={{ marginBottom: 4 }}>
              <div className="notice-banner-left">
                <Settings size={16} />
                <span>請先在「連線設定」填入你的 Gemini API Key，即可開始與 AI 教練對話。</span>
              </div>
              <button className="btn btn-dark btn-sm" onClick={onOpenSettings}>
                設定 API Key
              </button>
            </div>
          )}

          {messages.length === 0 ? (
            <div className="chat-empty">
              <Sparkles size={28} color="var(--accent)" />
              <h2>準備好討論今天的訓練了嗎？</h2>
              <p>
                我已經讀取你的 FTP（{profile.ftp}W）、目標賽事「{profile.targetEventName}」與近期疲勞曲線。你可以直接點下方問題，或輸入任何訓練想法。
              </p>
              <div className="prompt-chips">
                {QUICK_PROMPTS.map((q, idx) => (
                  <button
                    key={idx}
                    className="prompt-chip"
                    onClick={() => onSendMessage(q)}
                    disabled={streaming}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const parsed =
                msg.role === 'assistant' ? parseWorkoutBlocks(msg.content) : null;
              return (
                <div key={msg.id} className={`msg-row ${msg.role}`}>
                  <div className="msg-bubble">
                    {msg.role === 'user' ? (
                      <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                    ) : parsed ? (
                      parsed.segments.map((seg, idx) => {
                        if (seg.type === 'text') {
                          return <div key={idx}>{renderSimpleMarkdown(seg.content)}</div>;
                        }
                        const cardKey = `${msg.id}-${idx}`;
                        const isDone = !!syncedKeys[cardKey];
                        const isBusy = syncingKey === cardKey;
                        return (
                          <div key={idx} className="workout-card">
                            <div className="workout-card-top">
                              <div>
                                <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
                                  <span className="badge badge-accent mono">
                                    {seg.workout.date}
                                  </span>
                                  <span className="badge badge-neutral">
                                    {seg.workout.type === 'VirtualRide' ? '室內訓練台' : '外騎'}
                                  </span>
                                </div>
                                <h4 className="workout-card-title">{seg.workout.name}</h4>
                                {seg.workout.summary && (
                                  <p className="card-subtitle">{seg.workout.summary}</p>
                                )}
                              </div>
                              <button
                                className={`btn btn-sm ${isDone ? 'btn-secondary' : 'btn-primary'}`}
                                disabled={isBusy || isDone}
                                onClick={() => handleSyncCard(cardKey, seg.workout)}
                              >
                                {isDone ? (
                                  <>
                                    <Check size={14} /> 已寫入行事曆
                                  </>
                                ) : (
                                  <>
                                    <CalendarPlus size={14} />
                                    {isBusy
                                      ? '同步中...'
                                      : isDemo
                                        ? '加入展示排程'
                                        : '一鍵寫入 Intervals.icu'}
                                  </>
                                )}
                              </button>
                            </div>
                            <WorkoutBars description={seg.workout.description} />
                            <pre className="workout-code">{seg.workout.description}</pre>
                          </div>
                        );
                      })
                    ) : (
                      <div>{msg.content}</div>
                    )}
                  </div>
                  <span className="msg-meta mono">
                    {msg.role === 'user' ? '你' : `AI 教練${msg.model ? ` · ${msg.model}` : ''}`} ·{' '}
                    {new Date(msg.timestamp).toLocaleTimeString('zh-TW', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    {msg.usage && (
                      <>
                        {' '}
                        · {msg.usage.inputTokens.toLocaleString()} in /{' '}
                        {msg.usage.outputTokens.toLocaleString()} out · 預估{' '}
                        {formatUsd(msg.usage.estimatedCostUsd)} USD
                      </>
                    )}
                  </span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form className="chat-input-bar" onSubmit={handleSubmit}>
          <textarea
            id="coach-chat-input"
            className="chat-textarea"
            rows={2}
            placeholder="問教練任何訓練問題，例如：「這週三下雨不能外騎，幫我改成 60 分鐘爬坡訓練台課表」..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            disabled={streaming}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!input.trim() || streaming}
            style={{ height: 44 }}
          >
            <Send size={15} />
            {streaming ? '思考中' : '送出'}
          </button>
        </form>
      </section>

      {/* Right Context + Spend Sidebar */}
      <aside className="stack-lg" style={{ gap: 16 }}>
        {/* Monthly Estimated Spend Card */}
        <div className="card context-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Coins size={16} color="var(--accent)" />
              <h3 className="card-title">本月預估花費</h3>
            </div>
            <span className="badge badge-neutral mono">{monthlyUsage.monthKey}</span>
          </div>

          <div>
            <div className="spend-amount mono">
              ${monthlyUsage.estimatedCostUsd.toFixed(3)}
              <span className="kpi-unit">/ ${budgetUsd.toFixed(0)} USD</span>
            </div>
            <div className="budget-bar-track" aria-label="每月抵免額使用進度">
              <div
                className="budget-bar-fill"
                style={{ width: `${usedPct}%`, backgroundColor: barColor }}
              />
            </div>
            <div
              className="helper-text mono"
              style={{ display: 'flex', justifyContent: 'space-between' }}
            >
              <span>預估剩餘 ~${remainingUsd.toFixed(2)}</span>
              <span>{usedPct.toFixed(1)}%</span>
            </div>
          </div>

          <div>
            <div className="context-row">
              <span>本月對話次數</span>
              <strong className="mono">{monthlyUsage.requests} 次</strong>
            </div>
            <div className="context-row">
              <span>累計輸入 / 輸出</span>
              <strong className="mono">
                {(monthlyUsage.inputTokens / 1000).toFixed(1)}k /{' '}
                {(monthlyUsage.outputTokens / 1000).toFixed(1)}k
              </strong>
            </div>
          </div>

          <div className="spend-links">
            <a
              className="spend-link"
              href="https://console.cloud.google.com/billing/credits"
              target="_blank"
              rel="noreferrer"
            >
              <span>查詢實際剩餘 $10 抵免額</span>
              <ExternalLink size={13} />
            </a>
            <a
              className="spend-link"
              href="https://aistudio.google.com/usage"
              target="_blank"
              rel="noreferrer"
            >
              <span>Google AI Studio 用量報表</span>
              <ExternalLink size={13} />
            </a>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onResetMonthlyUsage}
            style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
          >
            重設本機本月統計
          </button>
        </div>

        {/* Coach Context Card */}
        <div className="card context-card">
          <div>
            <h3 className="card-title">教練已讀取的上下文</h3>
            <p className="card-subtitle">每次提問都會自動帶入以下最新狀態</p>
          </div>
          <div>
            <div className="context-row">
              <span>資料來源</span>
              <strong className="mono">{isDemo ? '展示模式' : 'Intervals.icu'}</strong>
            </div>
            <div className="context-row">
              <span>目前 FTP / 推力比</span>
              <strong className="mono">
                {profile.ftp}W ({(profile.ftp / profile.weightKg).toFixed(2)})
              </strong>
            </div>
            <div className="context-row">
              <span>CTL / ATL / TSB</span>
              <strong className="mono">
                {latestW ? `${latestW.ctl.toFixed(0)} / ${latestW.atl.toFixed(0)} / ${tsb}` : '-'}
              </strong>
            </div>
            <div className="context-row">
              <span>最新 HRV / RHR</span>
              <strong className="mono">
                {latestW?.hrv ?? '-'}ms / {latestW?.restingHR ?? '-'}bpm
              </strong>
            </div>
            <div className="context-row">
              <span>已帶入騎乘數</span>
              <strong className="mono">最近 {Math.min(10, activities.length)} 筆</strong>
            </div>
            <div className="context-row">
              <span>教練長期記憶</span>
              <strong className="mono">{memories.length} 條規則</strong>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
