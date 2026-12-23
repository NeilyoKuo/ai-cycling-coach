import type { IntervalsActivity, PlannedEvent, WellnessDay } from '../types';

const BASE_URL = 'https://intervals.icu/api/v1';

function buildAuthHeader(apiKey: string): string {
  // Intervals.icu personal API key uses HTTP Basic Auth with literal username "API_KEY"
  return `Basic ${btoa(`API_KEY:${apiKey.trim()}`)}`;
}

function resolveAthleteId(athleteId: string): string {
  const clean = athleteId.trim();
  return clean ? clean : '0';
}

function isoDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export interface IntervalsAthleteSummary {
  id: string;
  name?: string;
  weight?: number;
  ftp?: number;
  lthr?: number;
  max_hr?: number;
}

export async function testIntervalsConnection(
  athleteId: string,
  apiKey: string,
): Promise<IntervalsAthleteSummary> {
  const id = resolveAthleteId(athleteId);
  const res = await fetch(`${BASE_URL}/athlete/${encodeURIComponent(id)}`, {
    headers: {
      Authorization: buildAuthHeader(apiKey),
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Intervals.icu 連線失敗 (${res.status})：${text || res.statusText}`);
  }
  const data = await res.json();
  const rideSettings = Array.isArray(data.sportSettings)
    ? data.sportSettings.find((s: { types?: string[] }) => s.types?.includes('Ride'))
    : undefined;

  return {
    id: data.id ?? id,
    name: data.name,
    weight: data.icu_weight ?? data.weight,
    ftp: rideSettings?.ftp ?? data.ftp,
    lthr: rideSettings?.lthr ?? data.lthr,
    max_hr: rideSettings?.max_hr ?? data.max_hr,
  };
}

export interface SyncedIntervalsBundle {
  athlete: IntervalsAthleteSummary;
  activities: IntervalsActivity[];
  wellness: WellnessDay[];
  plannedEvents: PlannedEvent[];
}

export async function fetchIntervalsBundle(
  athleteId: string,
  apiKey: string,
  lookbackDays = 28,
  lookaheadDays = 14,
): Promise<SyncedIntervalsBundle> {
  const id = resolveAthleteId(athleteId);
  const headers = {
    Authorization: buildAuthHeader(apiKey),
    Accept: 'application/json',
  };

  const oldest = isoDate(-lookbackDays);
  const today = isoDate(0);
  const future = isoDate(lookaheadDays);

  const [athlete, activitiesRes, wellnessRes, eventsRes] = await Promise.all([
    testIntervalsConnection(id, apiKey),
    fetch(
      `${BASE_URL}/athlete/${encodeURIComponent(id)}/activities?oldest=${oldest}&newest=${today}`,
      { headers },
    ),
    fetch(
      `${BASE_URL}/athlete/${encodeURIComponent(id)}/wellness?oldest=${oldest}&newest=${today}`,
      { headers },
    ),
    fetch(
      `${BASE_URL}/athlete/${encodeURIComponent(id)}/events?oldest=${today}&newest=${future}&category=WORKOUT`,
      { headers },
    ),
  ]);

  if (!activitiesRes.ok) {
    throw new Error(`讀取騎乘活動失敗 (${activitiesRes.status})`);
  }
  if (!wellnessRes.ok) {
    throw new Error(`讀取體能與恢復數據失敗 (${wellnessRes.status})`);
  }
  if (!eventsRes.ok) {
    throw new Error(`讀取排程課表失敗 (${eventsRes.status})`);
  }

  const rawActivities = (await activitiesRes.json()) as IntervalsActivity[];
  const rawWellness = (await wellnessRes.json()) as WellnessDay[];
  const rawEvents = (await eventsRes.json()) as PlannedEvent[];

  // Filter out Strava-only restricted stub entries without names/times if present, sort newest first
  const activities = rawActivities
    .filter((a) => a && (a.moving_time > 0 || a.name))
    .sort((a, b) => (b.start_date_local || '').localeCompare(a.start_date_local || ''));

  const wellness = rawWellness
    .filter((w) => w && w.id)
    .sort((a, b) => a.id.localeCompare(b.id));

  const plannedEvents = rawEvents
    .filter((e) => e && e.category === 'WORKOUT')
    .sort((a, b) => (a.start_date_local || '').localeCompare(b.start_date_local || ''));

  return { athlete, activities, wellness, plannedEvents };
}

export async function pushWorkoutToIntervals(
  athleteId: string,
  apiKey: string,
  payload: {
    date: string; // YYYY-MM-DD
    name: string;
    type: 'Ride' | 'VirtualRide';
    description: string;
  },
): Promise<PlannedEvent> {
  const id = resolveAthleteId(athleteId);
  const startDateLocal = payload.date.includes('T')
    ? payload.date
    : `${payload.date}T00:00:00`;

  const res = await fetch(`${BASE_URL}/athlete/${encodeURIComponent(id)}/events`, {
    method: 'POST',
    headers: {
      Authorization: buildAuthHeader(apiKey),
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      category: 'WORKOUT',
      start_date_local: startDateLocal,
      type: payload.type,
      name: payload.name,
      description: payload.description,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`寫入課表失敗 (${res.status})：${errText || res.statusText}`);
  }
  return (await res.json()) as PlannedEvent;
}

export async function deletePlannedWorkout(
  athleteId: string,
  apiKey: string,
  eventId: string | number,
): Promise<void> {
  const id = resolveAthleteId(athleteId);
  const res = await fetch(
    `${BASE_URL}/athlete/${encodeURIComponent(id)}/events/${encodeURIComponent(String(eventId))}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: buildAuthHeader(apiKey),
      },
    },
  );
  if (!res.ok) {
    throw new Error(`刪除課表失敗 (${res.status})`);
  }
}
