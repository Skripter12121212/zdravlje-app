export function todayStr(): string {
  return toDateStr(new Date());
}

export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function formatDateHr(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}.${m}.${y}.`;
}

export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + delta);
  return toDateStr(date);
}

export function dayLabelHr(dateStr: string): string {
  if (dateStr === todayStr()) return 'Danas';
  if (dateStr === addDays(todayStr(), -1)) return 'Jučer';
  if (dateStr === addDays(todayStr(), 1)) return 'Sutra';
  return formatDateHr(dateStr);
}

/** Vraća datum ponedjeljka tjedna kojem pripada dani datum (ili danas ako nije zadan). */
export function weekStartStr(dateStr: string = todayStr()): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const isoDayOfWeek = (date.getDay() + 6) % 7; // 0 = ponedjeljak
  date.setDate(date.getDate() - isoDayOfWeek);
  return toDateStr(date);
}
