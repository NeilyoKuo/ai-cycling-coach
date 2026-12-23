import { DEFAULT_ATHLETE_PROFILE, DEFAULT_COACH_MEMORY } from '../data/demoData';
import type {
  AppSettings,
  AthleteProfile,
  ChatMessage,
  CoachMemoryItem,
  MessageUsage,
  MonthlyUsageSummary,
} from '../types';

const KEYS = {
  settings: 'velomind_settings_v1',
  profile: 'velomind_profile_v1',
  memories: 'velomind_memories_v1',
  chat: 'velomind_chat_v1',
  interactionId: 'velomind_last_interaction_v1',
  monthlyUsage: 'velomind_monthly_usage_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  intervalsAthleteId: '0',
  intervalsApiKey: '',
  geminiApiKey: '',
  geminiModel: 'gemini-4-hydrogen',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function safeReadArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function loadSettings(): AppSettings {
  return safeRead(KEYS.settings, DEFAULT_SETTINGS);
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(KEYS.settings, JSON.stringify(settings));
}

export function clearApiKeys(): AppSettings {
  const current = loadSettings();
  const next: AppSettings = {
    ...current,
    intervalsApiKey: '',
    geminiApiKey: '',
  };
  saveSettings(next);
  return next;
}

export function loadProfile(): AthleteProfile {
  return safeRead(KEYS.profile, DEFAULT_ATHLETE_PROFILE);
}

export function saveProfile(profile: AthleteProfile): void {
  localStorage.setItem(KEYS.profile, JSON.stringify(profile));
}

export function loadMemories(): CoachMemoryItem[] {
  return safeReadArray(KEYS.memories, DEFAULT_COACH_MEMORY);
}

export function saveMemories(memories: CoachMemoryItem[]): void {
  localStorage.setItem(KEYS.memories, JSON.stringify(memories));
}

export function loadChatHistory(): ChatMessage[] {
  return safeReadArray<ChatMessage>(KEYS.chat, []);
}

export function saveChatHistory(messages: ChatMessage[]): void {
  localStorage.setItem(KEYS.chat, JSON.stringify(messages.slice(-50)));
}

export function loadLastInteractionId(): string | undefined {
  return localStorage.getItem(KEYS.interactionId) || undefined;
}

export function saveLastInteractionId(id?: string): void {
  if (id) {
    localStorage.setItem(KEYS.interactionId, id);
  } else {
    localStorage.removeItem(KEYS.interactionId);
  }
}

export function exportBackupJson(): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: loadProfile(),
      memories: loadMemories(),
      chat: loadChatHistory(),
    },
    null,
    2,
  );
}

export function importBackupJson(jsonText: string): {
  profile: AthleteProfile;
  memories: CoachMemoryItem[];
  chat: ChatMessage[];
} {
  const parsed = JSON.parse(jsonText);
  const profile: AthleteProfile = {
    ...DEFAULT_ATHLETE_PROFILE,
    ...(parsed.profile || {}),
  };
  const memories: CoachMemoryItem[] = Array.isArray(parsed.memories)
    ? parsed.memories
    : DEFAULT_COACH_MEMORY;
  const chat: ChatMessage[] = Array.isArray(parsed.chat) ? parsed.chat : [];

  saveProfile(profile);
  saveMemories(memories);
  saveChatHistory(chat);
  saveLastInteractionId(undefined);

  return { profile, memories, chat };
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function loadMonthlyUsage(): MonthlyUsageSummary {
  const monthKey = currentMonthKey();
  const empty: MonthlyUsageSummary = {
    monthKey,
    requests: 0,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
    monthlyBudgetUsd: 10,
  };
  try {
    const raw = localStorage.getItem(KEYS.monthlyUsage);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as MonthlyUsageSummary;
    if (parsed.monthKey !== monthKey) {
      return { ...empty, monthlyBudgetUsd: parsed.monthlyBudgetUsd || 10 };
    }
    return { ...empty, ...parsed };
  } catch {
    return empty;
  }
}

export function recordMonthlyUsage(usage: MessageUsage): MonthlyUsageSummary {
  const cur = loadMonthlyUsage();
  const next: MonthlyUsageSummary = {
    ...cur,
    requests: cur.requests + 1,
    inputTokens: cur.inputTokens + usage.inputTokens,
    outputTokens: cur.outputTokens + usage.outputTokens,
    estimatedCostUsd: +(cur.estimatedCostUsd + usage.estimatedCostUsd).toFixed(6),
  };
  localStorage.setItem(KEYS.monthlyUsage, JSON.stringify(next));
  return next;
}

export function resetMonthlyUsage(): MonthlyUsageSummary {
  const cur = loadMonthlyUsage();
  const next: MonthlyUsageSummary = {
    monthKey: currentMonthKey(),
    requests: 0,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
    monthlyBudgetUsd: cur.monthlyBudgetUsd || 10,
  };
  localStorage.setItem(KEYS.monthlyUsage, JSON.stringify(next));
  return next;
}
