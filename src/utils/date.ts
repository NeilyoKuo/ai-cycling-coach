/**
 * Local-timezone date helpers so Taiwan (UTC+8) and other non-UTC users
 * never suffer from off-by-one-day bugs caused by Date.toISOString() (UTC).
 */

export function getLocalDateString(daysOffset = 0, base: Date = new Date()): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getLocalDateTimeContext(now: Date = new Date()): {
  dateStr: string;
  weekdayZh: string;
  timeStr: string;
  timeZone: string;
} {
  const dateStr = getLocalDateString(0, now);
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const weekdayZh = weekdays[now.getDay()];
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei';
  return { dateStr, weekdayZh, timeStr, timeZone };
}

export function diffDaysFromLocalToday(targetDateStr: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDateStr)) return null;
  const [y, m, d] = targetDateStr.split('-').map(Number);
  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetLocal = new Date(y, m - 1, d);
  return Math.round((targetLocal.getTime() - todayLocal.getTime()) / (1000 * 60 * 60 * 24));
}
