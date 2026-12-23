import { GoogleGenAI } from '@google/genai';
import {
  diffDaysFromLocalToday,
  getLocalDateString,
  getLocalDateTimeContext,
} from '../utils/date';
import type {
  AthleteProfile,
  CoachMemoryItem,
  GeminiModelId,
  IntervalsActivity,
  ParsedWorkout,
  PlannedEvent,
  WellnessDay,
  WorkoutBarSegment,
} from '../types';

export interface GeminiModelMeta {
  id: GeminiModelId;
  label: string;
  desc: string;
  inputPerMillionUsd: number;
  cachedPerMillionUsd: number;
  outputPerMillionUsd: number;
  freeTierSupported: boolean;
}

export const GEMINI_MODELS: GeminiModelMeta[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen（推薦｜支援免費額度）',
    desc: '速度與專業推理最均衡（付費 $1.50 / $7.50 per 1M）',
    inputPerMillionUsd: 1.5,
    cachedPerMillionUsd: 0.075,
    outputPerMillionUsd: 7.5,
    freeTierSupported: true,
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon（需 $10 抵免額／付費）',
    desc: '進階旗艦推理，適合深度賽事規劃（$3.00 / $15.00 per 1M）',
    inputPerMillionUsd: 3.0,
    cachedPerMillionUsd: 0.15,
    outputPerMillionUsd: 15.0,
    freeTierSupported: false,
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon（需 $10 抵免額／付費）',
    desc: '最高深度分析能力（$4.00 / $20.00 per 1M）',
    inputPerMillionUsd: 4.0,
    cachedPerMillionUsd: 0.2,
    outputPerMillionUsd: 20.0,
    freeTierSupported: false,
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite（支援免費額度）',
    desc: '最快速、最低成本（付費 $0.30 / $2.50 per 1M）',
    inputPerMillionUsd: 0.3,
    cachedPerMillionUsd: 0.03,
    outputPerMillionUsd: 2.5,
    freeTierSupported: true,
  },
];

export function calculateUsageCost(
  modelId: GeminiModelId,
  raw: {
    total_input_tokens?: number;
    total_cached_tokens?: number;
    total_output_tokens?: number;
    total_thought_tokens?: number;
    total_tokens?: number;
  },
): import('../types').MessageUsage {
  const meta = GEMINI_MODELS.find((m) => m.id === modelId) ?? GEMINI_MODELS[0];
  const inputTokens = raw.total_input_tokens ?? 0;
  const cachedTokens = Math.min(inputTokens, raw.total_cached_tokens ?? 0);
  const uncachedInput = Math.max(0, inputTokens - cachedTokens);
  const outputTokens = raw.total_output_tokens ?? 0;
  const thoughtTokens = raw.total_thought_tokens ?? 0;
  const totalTokens = raw.total_tokens ?? inputTokens + outputTokens + thoughtTokens;

  // If total_tokens counts thoughtTokens separately from total_output_tokens, include both in billable output
  const billableOutput =
    totalTokens >= inputTokens + outputTokens + thoughtTokens
      ? outputTokens + thoughtTokens
      : Math.max(outputTokens, thoughtTokens);

  const estimatedCostUsd =
    (uncachedInput / 1_000_000) * meta.inputPerMillionUsd +
    (cachedTokens / 1_000_000) * meta.cachedPerMillionUsd +
    (billableOutput / 1_000_000) * meta.outputPerMillionUsd;

  return {
    inputTokens,
    cachedTokens,
    outputTokens: billableOutput,
    thoughtTokens,
    totalTokens,
    estimatedCostUsd,
  };
}

export function buildCoachSystemInstruction(ctx: {
  profile: AthleteProfile;
  memories: CoachMemoryItem[];
  activities: IntervalsActivity[];
  wellness: WellnessDay[];
  plannedEvents: PlannedEvent[];
  isDemo: boolean;
}): string {
  const { profile, memories, activities, wellness, plannedEvents, isDemo } = ctx;
  const { dateStr: today, weekdayZh, timeStr, timeZone } = getLocalDateTimeContext();
  const wkg = profile.weightKg > 0 ? (profile.ftp / profile.weightKg).toFixed(2) : '-';
  const targetWkg =
    profile.weightKg > 0 ? (profile.targetFtp / profile.weightKg).toFixed(2) : '-';

  const daysToRace = profile.targetEventDate
    ? diffDaysFromLocalToday(profile.targetEventDate)
    : null;

  const recentWellness = wellness.slice(-7);
  const latestW = recentWellness[recentWellness.length - 1];
  const tsb = latestW ? +(latestW.ctl - latestW.atl).toFixed(1) : null;

  const wellnessText = recentWellness
    .map(
      (w) =>
        `${w.id}: CTL=${w.ctl?.toFixed(1) ?? '-'}, ATL=${w.atl?.toFixed(1) ?? '-'}, TSB=${
          w.ctl != null && w.atl != null ? (w.ctl - w.atl).toFixed(1) : '-'
        }, Ramp=${w.rampRate ?? '-'}, HRV=${w.hrv ?? '-'}, RHR=${w.restingHR ?? '-'}, Sleep=${
          w.sleepSecs ? (w.sleepSecs / 3600).toFixed(1) + 'h' : '-'
        }`,
    )
    .join('\n');

  const activitiesText = activities
    .slice(0, 10)
    .map((a) => {
      const mins = Math.round((a.moving_time || 0) / 60);
      const km = ((a.distance || 0) / 1000).toFixed(1);
      const elev = Math.round(a.total_elevation_gain || 0);
      return `${a.start_date_local?.slice(0, 10)} | ${a.name} (${a.type}) | ${mins}m, ${km}km, +${elev}m | NP=${
        a.icu_weighted_avg_watts ?? '-'
      }W, IF=${a.icu_intensity ? (a.icu_intensity / 100).toFixed(2) : '-'}, TSS=${
        a.icu_training_load ?? '-'
      }, HR=${a.average_heartrate ?? '-'}, Decoupling=${
        a.decoupling != null ? a.decoupling.toFixed(1) + '%' : '-'
      }, RPE=${a.icu_rpe ?? '-'}${a.description ? ` | 備註: ${a.description}` : ''}`;
    })
    .join('\n');

  const plannedText =
    plannedEvents.length > 0
      ? plannedEvents
          .slice(0, 7)
          .map(
            (e) =>
              `${e.start_date_local?.slice(0, 10)} | ${e.name} (${e.type || 'Ride'}) | Est TSS=${
                e.icu_training_load ?? '-'
              }`,
          )
          .join('\n')
      : '目前未來 14 天尚無已排定課表。';

  const memoryText =
    memories.length > 0
      ? memories.map((m) => `- [${m.category}] ${m.content}`).join('\n')
      : '尚無額外記憶條目。';

  return `你是一位世界級的公路車耐力與爬坡教練（專精於功率訓練、FTP 提升、長距離爬坡如武嶺挑戰、週期化課表設計與 HRV 恢復監控）。
請一律使用**繁體中文（台灣慣用單車術語：功率、迴轉速、心率漂移、訓練台、外騎、閾值、間歇、減量週）**回覆，語氣專業、精準、務實且具鼓勵性，避免空泛廢話。

選手所在地現在時間：${today}（${weekdayZh}）${timeStr}（時區：${timeZone}）${isDemo ? '（注意：目前為展示模式範例數據，請仍像真實教練般分析）' : ''}
請一律以選手所在地時區（${timeZone}）的日期與星期為準來判斷「今天」、「明天」、「本週」與排定課表日期。

## 選手檔案
- 姓名：${profile.name}
- 體重：${profile.weightKg} kg
- 目前 FTP：${profile.ftp} W（${wkg} W/kg）→ 目標 FTP：${profile.targetFtp} W（${targetWkg} W/kg）
- LTHR / Max HR：${profile.lthr} / ${profile.maxHr} bpm
- 目標賽事：${profile.targetEventName}（日期：${profile.targetEventDate}${
    daysToRace != null ? `，倒數 ${daysToRace} 天` : ''
  }）
- 賽事備註：${profile.targetEventNotes}
- 平日可訓練時段：${profile.weekdayHours}
- 週末可訓練時段：${profile.weekendHours}
- 裝備：${profile.equipment}

## 教練長期記憶（請務必遵守這些限制與偏好）
${memoryText}

## 最近 7 天體能與恢復（Intervals.icu Wellness）
目前最新狀態：CTL=${latestW?.ctl ?? '-'}, ATL=${latestW?.atl ?? '-'}, TSB(Form)=${tsb ?? '-'}, HRV=${
    latestW?.hrv ?? '-'
  }, RHR=${latestW?.restingHR ?? '-'}
${wellnessText || '無資料'}

## 最近 10 次騎乘紀錄
${activitiesText || '無資料'}

## 未來已排定課表
${plannedText}

## 訓練科學護欄（嚴格遵守）
1. 控制每週 CTL Ramp Rate 不超過 +5 ~ +7 / 週，避免過度訓練；建議採 3 週漸進負荷 + 1 週減量恢復週。
2. 若 HRV 明顯低於近 7 天平均、RHR 升高或 TSB < -25，主動建議將高強度間歇降級為 Zone 2 有氧或完全休息。
3. 針對爬坡與 FTP 目標，平日室內訓練台以高效率 Sweet Spot / Over-Under / Threshold / VO2max 為主，週末安排長爬坡耐力與配速/補給演練。

## 結構化課表輸出格式（極重要！）
只要你建議任何「可以執行的單車課表」，除了簡潔說明訓練目的外，請務必使用以下**精確的 fenced code block 格式**輸出，讓前端自動渲染功率圖表並讓選手一鍵寫入 Intervals.icu（同步至 Garmin 車錶）：

\`\`\`intervals-workout
date: YYYY-MM-DD
name: 課表名稱（例如：Sweet Spot 爬坡節奏 3x14m）
type: VirtualRide
summary: 一句話說明訓練目的與注意事項
---
Warmup
- 10m 55-65%

Main Set 3x
- 14m 88-92% 82rpm
- 4m 55%

Cooldown
- 8m 50%
\`\`\`

注意：
- \`type\` 只能是 \`VirtualRide\`（訓練台）或 \`Ride\`（外騎）。
- \`---\` 下方必須是標準 Intervals.icu Workout Builder 純文字語法（用 \`- 10m 65%\`、\`Main Set 3x\` 等格式，功率百分比以 \`%\` 表示，可附 \`85rpm\` 迴轉速）。
- 若一次排一週多天課表，請為每一天的課表各自輸出一個 \`\`\`intervals-workout\`\`\` 區塊，方便選手逐日一鍵同步！`;
}

export async function streamCoachReply(params: {
  apiKey: string;
  model: GeminiModelId;
  systemInstruction: string;
  input: string;
  previousInteractionId?: string;
  onDelta: (chunk: string) => void;
}): Promise<{
  text: string;
  interactionId?: string;
  usage?: import('../types').MessageUsage;
}> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey.trim() });
  const stream = await ai.interactions.create({
    model: params.model,
    system_instruction: params.systemInstruction,
    input: params.input,
    previous_interaction_id: params.previousInteractionId,
    stream: true,
  });

  let fullText = '';
  let interactionId: string | undefined;
  let usage: import('../types').MessageUsage | undefined;

  for await (const event of stream) {
    if (event.event_type === 'interaction.created' && event.interaction?.id) {
      interactionId = event.interaction.id;
    } else if (event.event_type === 'step.delta' && event.delta?.type === 'text') {
      const piece = event.delta.text ?? '';
      if (piece) {
        fullText += piece;
        params.onDelta(piece);
      }
    } else if (event.event_type === 'interaction.completed') {
      if (event.interaction?.id) {
        interactionId = event.interaction.id;
      }
      if (event.interaction?.usage) {
        usage = calculateUsageCost(params.model, event.interaction.usage);
      }
    }
  }

  return { text: fullText, interactionId, usage };
}

/**
 * Extracts ```intervals-workout ... ``` blocks from assistant markdown.
 */
export function parseWorkoutBlocks(markdown: string): {
  segments: Array<{ type: 'text'; content: string } | { type: 'workout'; workout: ParsedWorkout }>;
} {
  const regex = /```intervals-workout\s*\n([\s\S]*?)```/g;
  const segments: Array<
    { type: 'text'; content: string } | { type: 'workout'; workout: ParsedWorkout }
  > = [];

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(markdown)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: markdown.slice(lastIndex, match.index) });
    }
    const raw = match[1].trim();
    const dividerIdx = raw.indexOf('---');
    const headerPart = dividerIdx >= 0 ? raw.slice(0, dividerIdx) : '';
    const bodyPart = dividerIdx >= 0 ? raw.slice(dividerIdx + 3).trim() : raw;

    const meta: Record<string, string> = {};
    for (const line of headerPart.split('\n')) {
      const colon = line.indexOf(':');
      if (colon > 0) {
        const key = line.slice(0, colon).trim().toLowerCase();
        const val = line.slice(colon + 1).trim();
        meta[key] = val;
      }
    }

    const tomorrow = getLocalDateString(1);
    segments.push({
      type: 'workout',
      workout: {
        date: /^\d{4}-\d{2}-\d{2}$/.test(meta.date || '') ? meta.date : tomorrow,
        name: meta.name || 'AI 建議單車課表',
        type: meta.type === 'Ride' ? 'Ride' : 'VirtualRide',
        summary: meta.summary,
        description: bodyPart,
      },
    });

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < markdown.length) {
    segments.push({ type: 'text', content: markdown.slice(lastIndex) });
  }

  return { segments };
}

/**
 * Parses Intervals.icu workout builder syntax into visual power-bar segments.
 */
export function parseWorkoutBars(description: string): WorkoutBarSegment[] {
  const lines = description.split('\n').map((l) => l.trim());
  const segments: WorkoutBarSegment[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line) {
      i++;
      continue;
    }

    // Check for block repeat header like "Main Set 3x" or "3x"
    const repeatMatch = line.match(/(\d+)\s*x\b/i);
    if (repeatMatch && !line.startsWith('-')) {
      const repeats = Math.min(12, Math.max(1, parseInt(repeatMatch[1], 10)));
      const blockSteps: WorkoutBarSegment[] = [];
      i++;
      while (i < lines.length && lines[i].startsWith('-')) {
        const parsed = parseStepLine(lines[i]);
        if (parsed) blockSteps.push(parsed);
        i++;
      }
      for (let r = 0; r < repeats; r++) {
        segments.push(...blockSteps);
      }
      continue;
    }

    if (line.startsWith('-')) {
      const parsed = parseStepLine(line);
      if (parsed) segments.push(parsed);
    }
    i++;
  }

  return segments;
}

function parseStepLine(line: string): WorkoutBarSegment | null {
  // Duration: e.g. 10m, 45s, 1h, 1h30m
  let mins = 0;
  const hmMatch = line.match(/(\d+)h(?:(\d+)m)?/i);
  const mMatch = line.match(/(\d+(?:\.\d+)?)m\b/i);
  const sMatch = line.match(/(\d+)s\b/i);

  if (hmMatch) {
    mins = parseInt(hmMatch[1], 10) * 60 + (hmMatch[2] ? parseInt(hmMatch[2], 10) : 0);
  } else if (mMatch) {
    mins = parseFloat(mMatch[1]);
  } else if (sMatch) {
    mins = parseInt(sMatch[1], 10) / 60;
  }
  if (mins <= 0) return null;

  // Power %: e.g. 88-92% or 95%
  const rangeMatch = line.match(/(\d+)\s*-\s*(\d+)\s*%/);
  const singleMatch = line.match(/(\d+)\s*%/);
  let pct = 65;
  if (rangeMatch) {
    pct = Math.round((parseInt(rangeMatch[1], 10) + parseInt(rangeMatch[2], 10)) / 2);
  } else if (singleMatch) {
    pct = parseInt(singleMatch[1], 10);
  }

  const zone: WorkoutBarSegment['zone'] =
    pct < 56 ? 1 : pct < 76 ? 2 : pct < 91 ? 3 : pct < 106 ? 4 : pct < 121 ? 5 : 6;

  return {
    label: line.replace(/^-\s*/, ''),
    durationMins: mins,
    intensityPct: pct,
    zone,
  };
}
