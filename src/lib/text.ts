export function hasArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

export function hasLatin(text: string): boolean {
  return /[A-Za-z]/.test(text);
}

export function detectDirection(text: string): 'rtl' | 'ltr' {
  const ar = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const en = (text.match(/[A-Za-z]/g) || []).length;
  return ar >= en ? 'rtl' : 'ltr';
}

export function titleOf(content: string, fallback = 'بطاقة بدون عنوان'): string {
  const first = content
    .split('\n')
    .map((l) => l.replace(/^[#>*\-\s]+/, '').trim())
    .find((l) => l.length > 0);
  if (!first) return fallback;
  return first.length > 64 ? first.slice(0, 64) + '…' : first;
}

export function uid(prefix = 'c'): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function formatDate(iso: string, lang: 'ar' | 'en' = 'ar'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const opts: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  };
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', opts).format(d);
}

export function currentWord(text: string, caret: number): { word: string; start: number } {
  const before = text.slice(0, caret);
  const m = before.match(/[\u0600-\u06FFA-Za-z0-9_-]+$/);
  if (!m || m.index === undefined) return { word: '', start: caret };
  return { word: m[0], start: m.index };
}

export function buildWordIndex(texts: string[]): string[] {
  const set = new Set<string>();
  for (const t of texts) {
    const words = t.match(/[\u0600-\u06FFA-Za-z][\u0600-\u06FFA-Za-z0-9_-]{2,}/g) || [];
    for (const w of words) set.add(w);
  }
  return Array.from(set);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function shortCount(n: number, lang: 'ar' | 'en'): string {
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-GB').format(n);
}
