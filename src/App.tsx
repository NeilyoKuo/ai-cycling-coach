import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  Bike,
  CalendarDays,
  Cloud,
  CloudOff,
  LogOut,
  MessageSquareText,
  RefreshCw,
  Settings,
  UserRound,
} from 'lucide-react';
import { CoachTab } from './components/CoachTab';
import { DashboardTab } from './components/DashboardTab';
import { PlannerTab } from './components/PlannerTab';
import { ProfileTab } from './components/ProfileTab';
import { SettingsModal } from './components/SettingsModal';
import {
  generateDemoActivities,
  generateDemoPlannedEvents,
  generateDemoWellness,
} from './data/demoData';
import {
  getStandaloneUrl,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
  subscribeRiderCloudState,
  writeRiderCloudState,
} from './services/firebase';
import { buildCoachSystemInstruction, streamCoachReply } from './services/gemini';
import {
  deletePlannedWorkout,
  fetchIntervalsBundle,
  pushWorkoutToIntervals,
} from './services/intervals';
import type {
  AppSettings,
  AthleteProfile,
  ChatMessage,
  CoachMemoryItem,
  IntervalsActivity,
  MonthlyUsageSummary,
  ParsedWorkout,
  PlannedEvent,
  WellnessDay,
} from './types';
import {
  clearApiKeys,
  exportBackupJson,
  importBackupJson,
  loadChatHistory,
  loadLastInteractionId,
  loadMemories,
  loadMonthlyUsage,
  loadProfile,
  loadSettings,
  recordMonthlyUsage,
  resetMonthlyUsage,
  saveChatHistory,
  saveLastInteractionId,
  saveMemories,
  saveProfile,
  saveSettings,
} from './utils/storage';
import { getLocalDateString } from './utils/date';

type TabKey = 'dashboard' | 'coach' | 'planner' | 'profile';

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [popupFallbackUrl, setPopupFallbackUrl] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [profile, setProfile] = useState<AthleteProfile>(() => loadProfile());
  const [memories, setMemories] = useState<CoachMemoryItem[]>(() => loadMemories());
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory());
  const [monthlyUsage, setMonthlyUsage] = useState<MonthlyUsageSummary>(() =>
    loadMonthlyUsage(),
  );
  const [lastInteractionId, setLastInteractionId] = useState<string | undefined>(() =>
    loadLastInteractionId(),
  );

  const [activities, setActivities] = useState<IntervalsActivity[]>(() =>
    generateDemoActivities(),
  );
  const [wellness, setWellness] = useState<WellnessDay[]>(() => generateDemoWellness());
  const [plannedEvents, setPlannedEvents] = useState<PlannedEvent[]>(() =>
    generateDemoPlannedEvents(),
  );

  const [syncing, setSyncing] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  // Refs to avoid stale closures inside Firestore snapshot callbacks
  const latestStateRef = useRef({
    settings,
    profile,
    memories,
    messages,
    monthlyUsage,
  });
  latestStateRef.current = { settings, profile, memories, messages, monthlyUsage };

  const lastSyncedIcuKeyRef = useRef<string>('');
  const seededUidRef = useRef<string | null>(null);

  const isDemo = !settings.intervalsApiKey.trim();

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3400);
  }, []);

  const persistToCloud = useCallback(
    async (
      override?: Partial<{
        settings: AppSettings;
        profile: AthleteProfile;
        memories: CoachMemoryItem[];
        messages: ChatMessage[];
        monthlyUsage: MonthlyUsageSummary;
      }>,
      targetUser: User | null = user,
    ) => {
      if (!targetUser) return;
      const cur = latestStateRef.current;
      try {
        await writeRiderCloudState(targetUser.uid, {
          settings: override?.settings ?? cur.settings,
          profile: override?.profile ?? cur.profile,
          memories: override?.memories ?? cur.memories,
          chat: override?.messages ?? cur.messages,
          monthlyUsage: override?.monthlyUsage ?? cur.monthlyUsage,
        });
      } catch (err) {
        console.error(err);
        setErrorMsg('雲端同步寫入失敗，請確認網路連線或重新登入 Google 帳號。');
      }
    },
    [user],
  );

  const syncIntervals = useCallback(
    async (cfg: AppSettings = latestStateRef.current.settings) => {
      if (!cfg.intervalsApiKey.trim()) {
        lastSyncedIcuKeyRef.current = '';
        setActivities(generateDemoActivities());
        setWellness(generateDemoWellness());
        setPlannedEvents(generateDemoPlannedEvents());
        return;
      }
      setSyncing(true);
      setErrorMsg(null);
      try {
        const bundle = await fetchIntervalsBundle(
          cfg.intervalsAthleteId,
          cfg.intervalsApiKey,
        );
        lastSyncedIcuKeyRef.current = `${cfg.intervalsAthleteId}:${cfg.intervalsApiKey}`;
        setActivities(bundle.activities);
        setWellness(bundle.wellness);
        setPlannedEvents(bundle.plannedEvents);

        if (bundle.athlete.ftp || bundle.athlete.weight || bundle.athlete.lthr) {
          setProfile((prev) => {
            const updated: AthleteProfile = {
              ...prev,
              name: bundle.athlete.name || prev.name,
              ftp: bundle.athlete.ftp ? Math.round(bundle.athlete.ftp) : prev.ftp,
              weightKg: bundle.athlete.weight
                ? +Number(bundle.athlete.weight).toFixed(1)
                : prev.weightKg,
              lthr: bundle.athlete.lthr ? Math.round(bundle.athlete.lthr) : prev.lthr,
              maxHr: bundle.athlete.max_hr ? Math.round(bundle.athlete.max_hr) : prev.maxHr,
            };
            saveProfile(updated);
            return updated;
          });
        }
        showToast(`已同步 Intervals.icu（近 28 天共 ${bundle.activities.length} 筆騎乘）`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '同步 Intervals.icu 時發生錯誤');
      } finally {
        setSyncing(false);
      }
    },
    [showToast],
  );

  // Initial local Intervals.icu sync if key already cached
  useEffect(() => {
    if (settings.intervalsApiKey.trim()) {
      syncIntervals(settings);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Firebase Auth & Firestore real-time cloud sync
  useEffect(() => {
    let unsubCloud: (() => void) | null = null;

    const unsubAuth = subscribeAuth((authUser) => {
      unsubCloud?.();
      unsubCloud = null;
      setUser(authUser);

      if (!authUser) {
        seededUidRef.current = null;
        return;
      }

      unsubCloud = subscribeRiderCloudState(
        authUser.uid,
        (cloud) => {
          if (!cloud) {
            // First time this Google account signs in: push current local state up to cloud
            if (seededUidRef.current !== authUser.uid) {
              seededUidRef.current = authUser.uid;
              void persistToCloud(undefined, authUser).then(() => {
                showToast('已啟用雲端同步，本機設定已備份至你的 Google 帳號');
              });
            }
            return;
          }

          seededUidRef.current = authUser.uid;

          if (cloud.settings) {
            saveSettings(cloud.settings);
            setSettings(cloud.settings);
            const keySig = `${cloud.settings.intervalsAthleteId}:${cloud.settings.intervalsApiKey}`;
            if (
              cloud.settings.intervalsApiKey.trim() &&
              keySig !== lastSyncedIcuKeyRef.current
            ) {
              void syncIntervals(cloud.settings);
            }
          }
          if (cloud.profile) {
            saveProfile(cloud.profile);
            setProfile(cloud.profile);
          }
          if (Array.isArray(cloud.memories)) {
            saveMemories(cloud.memories);
            setMemories(cloud.memories);
          }
          if (Array.isArray(cloud.chat)) {
            saveChatHistory(cloud.chat);
            setMessages(cloud.chat);
          }
          if (cloud.monthlyUsage) {
            setMonthlyUsage(cloud.monthlyUsage);
          }
        },
        (err) => {
          console.error(err);
          setErrorMsg('讀取雲端同步資料時發生權限或連線錯誤，請重新整理後再試。');
        },
      );
    });

    return () => {
      unsubCloud?.();
      unsubAuth();
    };
  }, [persistToCloud, showToast, syncIntervals]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setErrorMsg(null);
    setPopupFallbackUrl(null);
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn) {
        showToast(`已登入 ${signedIn.email || signedIn.displayName || 'Google 帳號'}`);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setPopupFallbackUrl(getStandaloneUrl());
        setErrorMsg('瀏覽器封鎖了 Google 登入視窗或目前網域尚未生效，請在新分頁開啟後重試。');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Google 登入失敗，請稍後再試。');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogle();
    showToast('已登出 Google 雲端同步（本機資料仍保留）');
  };

  const handleSaveSettings = (next: AppSettings) => {
    const modelChanged = next.geminiModel !== settings.geminiModel;
    saveSettings(next);
    setSettings(next);
    if (modelChanged) {
      setLastInteractionId(undefined);
      saveLastInteractionId(undefined);
    }
    void persistToCloud({ settings: next });
    showToast(user ? 'API 設定已儲存並同步至雲端' : 'API 設定已儲存');
    void syncIntervals(next);
  };

  const handleClearKeys = () => {
    const next = clearApiKeys();
    setSettings(next);
    lastSyncedIcuKeyRef.current = '';
    setActivities(generateDemoActivities());
    setWellness(generateDemoWellness());
    setPlannedEvents(generateDemoPlannedEvents());
    void persistToCloud({ settings: next });
    showToast('已清除金鑰，切換回展示模式');
  };

  const handleSendMessage = async (text: string) => {
    if (!settings.geminiApiKey.trim()) {
      setSettingsOpen(true);
      showToast('請先填入 Gemini API Key');
      return;
    }
    setErrorMsg(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    const assistantId = `a-${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
      model: settings.geminiModel,
    };

    const nextMessages = [...messages, userMsg, placeholderMsg];
    setMessages(nextMessages);
    setStreaming(true);

    try {
      const systemInstruction = buildCoachSystemInstruction({
        profile,
        memories,
        activities,
        wellness,
        plannedEvents,
        isDemo,
      });

      const result = await streamCoachReply({
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel,
        systemInstruction,
        input: text,
        previousInteractionId: lastInteractionId,
        onDelta: (chunk) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m)),
          );
        },
      });

      if (result.interactionId) {
        setLastInteractionId(result.interactionId);
        saveLastInteractionId(result.interactionId);
      }

      let updatedUsage = monthlyUsage;
      if (result.usage) {
        updatedUsage = recordMonthlyUsage(result.usage);
        setMonthlyUsage(updatedUsage);
      }

      const finalizedMessages = nextMessages.map((m) =>
        m.id === assistantId
          ? { ...m, content: result.text || m.content, usage: result.usage }
          : m,
      );
      setMessages(finalizedMessages);
      saveChatHistory(finalizedMessages);
      void persistToCloud({ messages: finalizedMessages, monthlyUsage: updatedUsage });
    } catch (err) {
      const errText = err instanceof Error ? err.message : '呼叫 Gemini API 失敗';
      setErrorMsg(`Gemini 回覆失敗：${errText}`);
      setLastInteractionId(undefined);
      saveLastInteractionId(undefined);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: `抱歉，連線 Gemini API 時發生錯誤：${errText}` }
            : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  };

  const handleResetMonthlyUsage = () => {
    const next = resetMonthlyUsage();
    setMonthlyUsage(next);
    void persistToCloud({ monthlyUsage: next });
    showToast('已重設本月預估花費統計');
  };

  const handleResetChat = () => {
    setMessages([]);
    saveChatHistory([]);
    setLastInteractionId(undefined);
    saveLastInteractionId(undefined);
    void persistToCloud({ messages: [] });
    showToast('已開啟新的教練對話');
  };

  const handleAnalyzeActivity = (act: IntervalsActivity) => {
    const mins = Math.round((act.moving_time || 0) / 60);
    const km = ((act.distance || 0) / 1000).toFixed(1);
    const elev = Math.round(act.total_elevation_gain || 0);
    const prompt = `請幫我詳細分析這趟騎乘：\n- 日期：${act.start_date_local?.slice(0, 10)}\n- 名稱：${act.name}\n- 時長 / 距離 / 爬升：${mins} 分鐘 / ${km} km / +${elev} m\n- NP：${act.icu_weighted_avg_watts ?? '-'}W，IF：${act.icu_intensity ? (act.icu_intensity / 100).toFixed(2) : '-'}，TSS：${act.icu_training_load ?? '-'}\n- 平均心率：${act.average_heartrate ?? '-'} bpm，心率漂移：${act.decoupling != null ? act.decoupling.toFixed(1) + '%' : '-'}\n\n請評估我的爬坡配速、有氧效率與恢復需求，並建議接下來 2 天的課表方向。`;
    setPendingPrompt(prompt);
    setActiveTab('coach');
  };

  const handleSyncWorkout = async (workout: ParsedWorkout) => {
    setErrorMsg(null);
    if (isDemo) {
      const demoEvent: PlannedEvent = {
        id: `demo-local-${Date.now()}`,
        start_date_local: `${workout.date}T00:00:00`,
        category: 'WORKOUT',
        name: workout.name,
        type: workout.type,
        description: workout.description,
      };
      setPlannedEvents((prev) =>
        [...prev, demoEvent].sort((a, b) =>
          a.start_date_local.localeCompare(b.start_date_local),
        ),
      );
      showToast(`已加入展示行事曆：${workout.name}`);
      return;
    }

    try {
      const created = await pushWorkoutToIntervals(
        settings.intervalsAthleteId,
        settings.intervalsApiKey,
        workout,
      );
      setPlannedEvents((prev) =>
        [...prev, created].sort((a, b) =>
          a.start_date_local.localeCompare(b.start_date_local),
        ),
      );
      showToast(`已成功寫入 Intervals.icu（將自動同步至 Garmin）：${workout.name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '寫入課表失敗';
      setErrorMsg(msg);
      throw err;
    }
  };

  const handleDeleteWorkout = async (eventId: string | number) => {
    if (isDemo || String(eventId).startsWith('demo-')) {
      setPlannedEvents((prev) => prev.filter((e) => e.id !== eventId));
      showToast('已從展示行事曆移除');
      return;
    }
    try {
      await deletePlannedWorkout(
        settings.intervalsAthleteId,
        settings.intervalsApiKey,
        eventId,
      );
      setPlannedEvents((prev) => prev.filter((e) => e.id !== eventId));
      showToast('已從 Intervals.icu 刪除該課表');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '刪除課表失敗');
    }
  };

  const handleSaveProfile = (next: AthleteProfile) => {
    saveProfile(next);
    setProfile(next);
    void persistToCloud({ profile: next });
    showToast(user ? '選手檔案已更新並同步至雲端' : '選手檔案已更新');
  };

  const handleAddMemory = (category: CoachMemoryItem['category'], content: string) => {
    const next: CoachMemoryItem[] = [
      {
        id: `mem-${Date.now()}`,
        category,
        content,
        createdAt: getLocalDateString(0),
      },
      ...memories,
    ];
    saveMemories(next);
    setMemories(next);
    void persistToCloud({ memories: next });
    showToast('已加入教練長期記憶');
  };

  const handleDeleteMemory = (id: string) => {
    const next = memories.filter((m) => m.id !== id);
    saveMemories(next);
    setMemories(next);
    void persistToCloud({ memories: next });
    showToast('已移除該記憶條目');
  };

  const handleExportBackup = () => {
    const blob = new Blob([exportBackupJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `velomind-backup-${getLocalDateString(0)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已下載備份 JSON');
  };

  const handleImportBackup = (jsonText: string) => {
    try {
      const restored = importBackupJson(jsonText);
      setProfile(restored.profile);
      setMemories(restored.memories);
      setMessages(restored.chat);
      setLastInteractionId(undefined);
      void persistToCloud({
        profile: restored.profile,
        memories: restored.memories,
        messages: restored.chat,
      });
      showToast('已成功匯入還原備份資料');
    } catch {
      setErrorMsg('備份檔格式不正確，請確認選擇的是 VeloMind 匯出的 JSON 檔案。');
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <Bike size={19} />
            </div>
            <div>
              <div className="brand-title">VeloMind</div>
              <div className="brand-sub">個人 AI 單車教練</div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="主導覽">
            <button
              className={`nav-tab ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <Activity size={15} />
              儀表板
            </button>
            <button
              className={`nav-tab ${activeTab === 'coach' ? 'active' : ''}`}
              onClick={() => setActiveTab('coach')}
            >
              <MessageSquareText size={15} />
              AI 教練
            </button>
            <button
              className={`nav-tab ${activeTab === 'planner' ? 'active' : ''}`}
              onClick={() => setActiveTab('planner')}
            >
              <CalendarDays size={15} />
              課表排程
            </button>
            <button
              className={`nav-tab ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <UserRound size={15} />
              檔案記憶
            </button>
          </nav>

          <div className="topbar-actions">
            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  className="badge badge-pine"
                  title={`已啟用跨裝置雲端同步：${user.email || ''}`}
                  style={{ padding: '5px 10px', fontSize: 12 }}
                >
                  <Cloud size={13} />
                  雲端同步中
                </span>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={handleGoogleSignOut}
                  title="登出 Google 雲端同步"
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button
                className="btn btn-secondary btn-sm"
                onClick={handleGoogleSignIn}
                disabled={authBusy}
                title="登入 Google 帳號以跨裝置同步 API Key、檔案與對話"
              >
                <CloudOff size={14} />
                {authBusy ? '登入中...' : 'Sign in with Google'}
              </button>
            )}

            {!isDemo && (
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => syncIntervals()}
                disabled={syncing}
                title="同步 Intervals.icu 最新數據"
              >
                <RefreshCw size={14} />
                {syncing ? '同步中' : '同步'}
              </button>
            )}
            <button
              className="btn btn-dark btn-sm"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings size={14} />
              連線設定
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {errorMsg && (
          <div className="error-banner" role="alert">
            <span>
              {errorMsg}
              {popupFallbackUrl && (
                <>
                  {' '}
                  <a
                    href={popupFallbackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'inherit', fontWeight: 700, textDecoration: 'underline' }}
                  >
                    Open in Browser to Sign In
                  </a>
                </>
              )}
            </span>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setErrorMsg(null);
                setPopupFallbackUrl(null);
              }}
            >
              關閉
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardTab
            profile={profile}
            activities={activities}
            wellness={wellness}
            isDemo={isDemo}
            syncing={syncing}
            onSync={() => syncIntervals()}
            onOpenSettings={() => setSettingsOpen(true)}
            onAnalyzeActivity={handleAnalyzeActivity}
          />
        )}

        {activeTab === 'coach' && (
          <CoachTab
            messages={messages}
            streaming={streaming}
            settings={settings}
            profile={profile}
            memories={memories}
            activities={activities}
            wellness={wellness}
            monthlyUsage={monthlyUsage}
            isDemo={isDemo}
            pendingPrompt={pendingPrompt}
            onClearPendingPrompt={() => setPendingPrompt(null)}
            onSendMessage={handleSendMessage}
            onResetChat={handleResetChat}
            onResetMonthlyUsage={handleResetMonthlyUsage}
            onSyncWorkout={handleSyncWorkout}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'planner' && (
          <PlannerTab
            plannedEvents={plannedEvents}
            isDemo={isDemo}
            onSyncWorkout={handleSyncWorkout}
            onDeleteWorkout={handleDeleteWorkout}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileTab
            profile={profile}
            memories={memories}
            onSaveProfile={handleSaveProfile}
            onAddMemory={handleAddMemory}
            onDeleteMemory={handleDeleteMemory}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          isSignedIn={!!user}
          onSave={handleSaveSettings}
          onClearKeys={handleClearKeys}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
