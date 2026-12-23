export interface IntervalsActivity {
  id: string;
  start_date_local: string;
  name: string;
  type: string;
  moving_time: number; // seconds
  distance: number; // meters
  total_elevation_gain: number; // meters
  icu_average_watts?: number;
  icu_weighted_avg_watts?: number; // NP
  icu_intensity?: number; // IF * 100
  icu_training_load?: number; // TSS
  average_heartrate?: number;
  max_heartrate?: number;
  average_cadence?: number;
  decoupling?: number; // %
  feel?: number; // 1 (strong) to 5 (weak) in Intervals.icu
  icu_rpe?: number; // 1 to 10
  description?: string;
}

export interface WellnessDay {
  id: string; // YYYY-MM-DD
  ctl: number;
  atl: number;
  rampRate?: number;
  hrv?: number;
  restingHR?: number;
  sleepSecs?: number;
  sleepScore?: number;
  weight?: number;
  fatigue?: number;
  soreness?: number;
  readiness?: number;
}

export interface PlannedEvent {
  id?: number | string;
  start_date_local: string; // YYYY-MM-DDT00:00:00 or YYYY-MM-DD
  category: 'WORKOUT' | 'NOTE' | 'RACE_A' | 'RACE_B' | 'RACE_C';
  name: string;
  type?: string; // 'Ride' | 'VirtualRide'
  description: string;
  moving_time?: number;
  icu_training_load?: number;
}

export interface AthleteProfile {
  name: string;
  weightKg: number;
  ftp: number;
  targetFtp: number;
  lthr: number;
  maxHr: number;
  targetEventName: string;
  targetEventDate: string; // YYYY-MM-DD
  targetEventNotes: string;
  weekdayHours: string;
  weekendHours: string;
  equipment: string;
}

export interface CoachMemoryItem {
  id: string;
  category: 'injury' | 'preference' | 'schedule' | 'physiology';
  content: string;
  createdAt: string;
}

export interface ParsedWorkout {
  name: string;
  date: string; // YYYY-MM-DD
  type: 'Ride' | 'VirtualRide';
  description: string;
  summary?: string;
}

export interface MessageUsage {
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
  thoughtTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface MonthlyUsageSummary {
  monthKey: string; // YYYY-MM
  requests: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  monthlyBudgetUsd: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  model?: string;
  usage?: MessageUsage;
}

export type GeminiModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-4-neon'
  | 'gemini-4-carbon'
  | 'gemini-3.5-flash-lite';

export interface AppSettings {
  intervalsAthleteId: string;
  intervalsApiKey: string;
  geminiApiKey: string;
  geminiModel: GeminiModelId;
}

export interface WorkoutBarSegment {
  label: string;
  durationMins: number;
  intensityPct: number; // % FTP
  zone: 1 | 2 | 3 | 4 | 5 | 6;
}
