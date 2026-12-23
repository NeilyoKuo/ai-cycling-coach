import type {
  AthleteProfile,
  CoachMemoryItem,
  IntervalsActivity,
  PlannedEvent,
  WellnessDay,
} from '../types';

function formatDateOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export const DEFAULT_ATHLETE_PROFILE: AthleteProfile = {
  name: '騎士',
  weightKg: 66.5,
  ftp: 255,
  targetFtp: 280,
  lthr: 172,
  maxHr: 191,
  targetEventName: '武嶺挑戰（埔里 — 武嶺）',
  targetEventDate: formatDateOffset(-95),
  targetEventNotes: '目標 3 小時 15 分內完賽，提升 4.2 W/kg 以上長爬坡續航力與高海拔耐受度。',
  weekdayHours: '週二、週四 20:00–21:00（室內訓練台 60 分鐘）',
  weekendHours: '週六 06:00–10:30（外騎長爬坡 3.5–4.5 小時）、週日輕鬆有氧或休息',
  equipment: '雙邊功率計、心率帶、智慧直驅訓練台、Garmin 車錶',
};

export const DEFAULT_COACH_MEMORY: CoachMemoryItem[] = [
  {
    id: 'mem-1',
    category: 'schedule',
    content: '平日下班後較疲勞，室內訓練台課表單次上限 60 分鐘，週一與週五固定休息。',
    createdAt: formatDateOffset(14),
  },
  {
    id: 'mem-2',
    category: 'physiology',
    content: '對 Sweet Spot (88–92% FTP) 與 Over-Under 課表適應良好；連續兩天高強度容易讓 HRV 掉超過 12%。',
    createdAt: formatDateOffset(9),
  },
  {
    id: 'mem-3',
    category: 'injury',
    content: '長距離陡坡（>10%）若迴轉速低於 68 rpm，左膝外側容易緊繃，爬坡間歇建議維持 78–85 rpm。',
    createdAt: formatDateOffset(5),
  },
];

export function generateDemoWellness(): WellnessDay[] {
  const days: WellnessDay[] = [];
  let ctl = 52.4;
  let atl = 56.0;
  const dailyLoads = [
    0, 68, 0, 72, 0, 145, 48,
    0, 74, 42, 78, 0, 162, 55,
    0, 82, 0, 76, 0, 178, 45,
    0, 70, 52, 84, 0, 158, 0,
  ];

  for (let i = 27; i >= 0; i--) {
    const idx = 27 - i;
    const load = dailyLoads[idx] ?? 0;
    const prevCtl = ctl;
    ctl = +(ctl + (load - ctl) / 42).toFixed(1);
    atl = +(atl + (load - atl) / 7).toFixed(1);
    const rampRate = +((ctl - prevCtl) * 7).toFixed(1);

    const fatigueFactor = Math.max(0, (atl - ctl) / 18);
    const hrv = Math.round(66 - fatigueFactor * 9 + Math.sin(idx * 1.1) * 4);
    const restingHR = Math.round(48 + fatigueFactor * 3 + Math.cos(idx * 0.9) * 1.5);
    const sleepHours = +(6.9 + Math.sin(idx * 0.8) * 0.65).toFixed(1);

    days.push({
      id: formatDateOffset(i),
      ctl,
      atl,
      rampRate,
      hrv,
      restingHR,
      sleepSecs: Math.round(sleepHours * 3600),
      sleepScore: Math.min(95, Math.max(64, Math.round(78 + Math.sin(idx * 0.8) * 10))),
      weight: +(66.8 - idx * 0.012).toFixed(1),
    });
  }
  return days;
}

export function generateDemoActivities(): IntervalsActivity[] {
  return [
    {
      id: 'demo-act-1',
      start_date_local: `${formatDateOffset(1)}T06:12:00`,
      name: '外騎長爬坡 — 巴拉卡 + 陽金高強度節奏',
      type: 'Ride',
      moving_time: 12960,
      distance: 84200,
      total_elevation_gain: 1860,
      icu_average_watts: 184,
      icu_weighted_avg_watts: 218,
      icu_intensity: 85.5,
      icu_training_load: 158,
      average_heartrate: 151,
      max_heartrate: 181,
      average_cadence: 79,
      decoupling: 4.1,
      feel: 2,
      icu_rpe: 7,
      description: '後半段二子坪頂風，最後 20 分鐘心率略飄但功率穩住。',
    },
    {
      id: 'demo-act-2',
      start_date_local: `${formatDateOffset(3)}T20:15:00`,
      name: '室內訓練台 — Over-Under 3x12m 乳酸清除',
      type: 'VirtualRide',
      moving_time: 3720,
      distance: 34600,
      total_elevation_gain: 420,
      icu_average_watts: 205,
      icu_weighted_avg_watts: 229,
      icu_intensity: 89.8,
      icu_training_load: 84,
      average_heartrate: 158,
      max_heartrate: 179,
      average_cadence: 86,
      decoupling: 2.3,
      feel: 2,
      icu_rpe: 8,
      description: '第三組最後 2 分鐘略酸，但能維持 85 rpm。',
    },
    {
      id: 'demo-act-3',
      start_date_local: `${formatDateOffset(4)}T19:50:00`,
      name: '室內訓練台 — Zone 2 有氧耐力 + 高迴轉',
      type: 'VirtualRide',
      moving_time: 3600,
      distance: 31800,
      total_elevation_gain: 180,
      icu_average_watts: 174,
      icu_weighted_avg_watts: 177,
      icu_intensity: 69.4,
      icu_training_load: 52,
      average_heartrate: 135,
      max_heartrate: 146,
      average_cadence: 91,
      decoupling: 1.4,
      feel: 1,
      icu_rpe: 4,
    },
    {
      id: 'demo-act-4',
      start_date_local: `${formatDateOffset(5)}T20:05:00`,
      name: '室內訓練台 — Sweet Spot 3x15m (90% FTP)',
      type: 'VirtualRide',
      moving_time: 3900,
      distance: 36200,
      total_elevation_gain: 310,
      icu_average_watts: 199,
      icu_weighted_avg_watts: 215,
      icu_intensity: 84.3,
      icu_training_load: 70,
      average_heartrate: 152,
      max_heartrate: 169,
      average_cadence: 85,
      decoupling: 2.8,
      feel: 2,
      icu_rpe: 7,
    },
    {
      id: 'demo-act-5',
      start_date_local: `${formatDateOffset(8)}T05:55:00`,
      name: '週末耐力 — 坪林北宜來回 + 穩態爬坡',
      type: 'Ride',
      moving_time: 14820,
      distance: 102400,
      total_elevation_gain: 1620,
      icu_average_watts: 178,
      icu_weighted_avg_watts: 209,
      icu_intensity: 82.0,
      icu_training_load: 178,
      average_heartrate: 148,
      max_heartrate: 176,
      average_cadence: 81,
      decoupling: 5.4,
      feel: 3,
      icu_rpe: 8,
    },
  ];
}

export function generateDemoPlannedEvents(): PlannedEvent[] {
  return [
    {
      id: 'demo-plan-1',
      start_date_local: `${formatDateOffset(-1)}T00:00:00`,
      category: 'WORKOUT',
      name: 'Sweet Spot 爬坡節奏 3x14m',
      type: 'VirtualRide',
      description: `Warmup\n- 10m 55-65%\n- 3m 75% 90rpm\n\nMain Set 3x\n- 14m 88-92% 82rpm\n- 4m 55%\n\nCooldown\n- 8m 50%`,
      moving_time: 4500,
      icu_training_load: 76,
    },
    {
      id: 'demo-plan-2',
      start_date_local: `${formatDateOffset(-3)}T00:00:00`,
      category: 'WORKOUT',
      name: 'VO2max 爬坡突破 5x4m',
      type: 'VirtualRide',
      description: `Warmup\n- 12m 55-70%\n\nMain Set 5x\n- 4m 112% 88rpm\n- 4m 50%\n\nCooldown\n- 8m 50%`,
      moving_time: 3600,
      icu_training_load: 78,
    },
    {
      id: 'demo-plan-3',
      start_date_local: `${formatDateOffset(-5)}T00:00:00`,
      category: 'WORKOUT',
      name: '週末長距離爬坡模擬（3.5h）',
      type: 'Ride',
      description: `Warmup\n- 25m 60%\n\nLong Climb Simulation 2x\n- 45m 82-86% 80rpm\n- 15m 55%\n\nEndurance\n- 50m 68%\n\nCooldown\n- 15m 52%`,
      moving_time: 12600,
      icu_training_load: 165,
    },
  ];
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  tag: string;
  durationLabel: string;
  tssEst: number;
  type: 'Ride' | 'VirtualRide';
  focus: string;
  description: string;
}

export const CLIMBING_WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'tpl-sst',
    name: 'Sweet Spot 爬坡耐力 3×15m',
    tag: 'FTP 基礎',
    durationLabel: '65 分鐘',
    tssEst: 74,
    type: 'VirtualRide',
    focus: '高效率累積有氧閾值下時間，最適合平日訓練台建立長爬坡肌耐力。',
    description: `Warmup\n- 8m 55-68%\n- 2m 80% 90rpm\n\nMain Set 3x\n- 15m 88-92% 82rpm\n- 3m 55%\n\nCooldown\n- 6m 50%`,
  },
  {
    id: 'tpl-over-under',
    name: '武嶺節奏 Over-Under 3×12m',
    tag: '乳酸清除',
    durationLabel: '60 分鐘',
    tssEst: 80,
    type: 'VirtualRide',
    focus: '在 95% 與 105% FTP 間切換，模擬爬坡陡段加速後快速恢復的能力。',
    description: `Warmup\n- 10m 55-70%\n\nBlock 1 3x\n- 3m 94% 82rpm\n- 1m 106% 85rpm\n\nRecovery\n- 5m 52%\n\nBlock 2 3x\n- 3m 94% 82rpm\n- 1m 106% 85rpm\n\nRecovery\n- 5m 52%\n\nBlock 3 3x\n- 3m 94% 82rpm\n- 1m 106% 85rpm\n\nCooldown\n- 6m 50%`,
  },
  {
    id: 'tpl-threshold',
    name: '經典 FTP 閾值 2×20m',
    tag: 'FTP 突破',
    durationLabel: '62 分鐘',
    tssEst: 82,
    type: 'VirtualRide',
    focus: '拉長 TTE（閾值持續時間），直接對應 40–60 分鐘以上連續長爬坡。',
    description: `Warmup\n- 10m 55-72%\n\nMain Set 2x\n- 20m 96-100% 84rpm\n- 6m 52%\n\nCooldown\n- 6m 50%`,
  },
  {
    id: 'tpl-vo2max',
    name: 'VO2max 攝氧量拉升 5×4m',
    tag: '拉高天花板',
    durationLabel: '58 分鐘',
    tssEst: 78,
    type: 'VirtualRide',
    focus: '當 FTP 遇到平台期時，提升最大攝氧量天花板與高海拔供氧效率。',
    description: `Warmup\n- 10m 55-70%\n- 2m 85% 92rpm\n- 2m 55%\n\nMain Set 5x\n- 4m 112-116% 90rpm\n- 4m 50%\n\nCooldown\n- 6m 50%`,
  },
  {
    id: 'tpl-z2',
    name: 'Zone 2 恢復與粒線體有氧 60m',
    tag: '有氧恢復',
    durationLabel: '60 分鐘',
    tssEst: 48,
    type: 'VirtualRide',
    focus: '當 HRV 偏低或大負荷長騎隔天使用，穩定低心率、促進恢復。',
    description: `Warmup\n- 8m 55%\n\nEndurance\n- 46m 65-72% 88rpm\n\nCooldown\n- 6m 52%`,
  },
];
