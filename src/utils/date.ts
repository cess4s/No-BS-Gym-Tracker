const TURKISH_MONTHS = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
];

const TURKISH_MONTHS_FULL = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const TURKISH_DAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function shiftDateISO(isoDate: string, deltaDays: number): string {
  const parsed = parseISODate(isoDate) ?? new Date();
  parsed.setDate(parsed.getDate() + deltaDays);
  return toISODate(parsed);
}

export function parseISODate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

export function isValidISODate(iso: string): boolean {
  return parseISODate(iso) !== null;
}

export function formatTurkishDate(iso: string, includeYear = true): string {
  const d = parseISODate(iso);
  if (!d) return iso;
  const today = getTodayISO();
  const yesterday = shiftDateISO(today, -1);
  if (iso === today) return `Bugün • ${d.getDate()} ${TURKISH_MONTHS[d.getMonth()]}`;
  if (iso === yesterday) return `Dün • ${d.getDate()} ${TURKISH_MONTHS[d.getMonth()]}`;
  const dayName = TURKISH_DAYS_SHORT[d.getDay()];
  const base = `${d.getDate()} ${TURKISH_MONTHS[d.getMonth()]} ${dayName}`;
  return includeYear ? `${d.getDate()} ${TURKISH_MONTHS[d.getMonth()]} ${d.getFullYear()} (${dayName})` : base;
}

export function formatShortDate(iso: string): string {
  const d = parseISODate(iso);
  if (!d) return iso;
  return `${d.getDate()} ${TURKISH_MONTHS[d.getMonth()]}`;
}

export function getTurkishMonthYear(year: number, monthIndex: number): string {
  return `${TURKISH_MONTHS_FULL[monthIndex]} ${year}`;
}

export function formatRestTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatElapsedTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
