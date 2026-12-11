import type { AiSettings } from '../types';
import { hasArabic, hasLatin } from './text';

const OPEN = '⟦';
const CLOSE = '⟧';

const PROTECT_PATTERNS: RegExp[] = [
  /```[\s\S]*?```/g,
  /`[^`\n]+`/g,
  /https?:\/\/[^\s<>"'`]+/g,
  /[\w.+-]+@[\w-]+\.[\w.]+/g,
  /\b[\w./-]+\.(?:tsx?|jsx?|py|json|css|scss|html?|md|sh|ya?ml|env|sql|java|go|rs|php|rb|cpp|cs|toml|ini|xml|svg|png|jpe?g|webp|zip|txt|lock|conf|vue|svelte)\b/gi,
  /(?:^|\s)(?:\.{0,2}\/)?(?:[\w.-]+\/)+[\w.-]+/g,
  /\b[A-Za-z_][A-Za-z0-9_]*\([^)]*\)/g,
];

export interface Segment {
  text: string;
  token: boolean;
}

/** Split text into prose segments and protected tokens (code, links, paths, names). */
export function splitSegments(text: string): Segment[] {
  const { masked, tokens } = protectTokens(text);
  const out: Segment[] = [];
  const re = /⟦(\d+)⟧/g;
  let cursor = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked))) {
    if (m.index > cursor) out.push({ text: masked.slice(cursor, m.index), token: false });
    out.push({ text: tokens[Number(m[1])] ?? '', token: true });
    cursor = m.index + m[0].length;
  }
  if (cursor < masked.length) out.push({ text: masked.slice(cursor), token: false });
  return out;
}

/** Replace code, links, paths and filenames with ⟦n⟧ placeholders. */
export function protectTokens(text: string): { masked: string; tokens: string[] } {
  const ranges: Array<[number, number]> = [];
  for (const re of PROTECT_PATTERNS) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      let start = m.index;
      let end = m.index + m[0].length;
      while (start < end && /\s/.test(text[start])) start++;
      while (end > start && /\s/.test(text[end - 1])) end--;
      if (end > start) ranges.push([start, end]);
      if (m.index === re.lastIndex) re.lastIndex++;
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r] as [number, number]);
  }
  const tokens: string[] = [];
  let out = '';
  let cursor = 0;
  for (const [start, end] of merged) {
    out += text.slice(cursor, start);
    tokens.push(text.slice(start, end));
    out += OPEN + (tokens.length - 1) + CLOSE;
    cursor = end;
  }
  out += text.slice(cursor);
  return { masked: out, tokens };
}

export function restoreTokens(text: string, tokens: string[]): string {
  return text.replace(/[⟦\[]\s*(\d+)\s*[⟧\]]/g, (whole, idx: string) => {
    const token = tokens[Number(idx)];
    return token === undefined ? whole : token;
  });
}

function targetLang(target: 'en' | 'ar'): string {
  return target === 'en' ? 'English' : 'Arabic';
}

export function needsTranslation(text: string, target: 'en' | 'ar'): boolean {
  return target === 'en' ? hasArabic(text) : hasLatin(text);
}

export function resolveProvider(ai: AiSettings): Exclude<AiSettings['provider'], 'auto'> {
  if (ai.provider !== 'auto') return ai.provider;
  if (ai.geminiKey.trim()) return 'gemini';
  if (ai.openrouterKey.trim()) return 'openrouter';
  if (ai.openaiKey.trim() && ai.openaiBase.trim()) return 'openai';
  return 'free';
}

export class AiError extends Error {
  code: 'no_key' | 'network' | 'provider' | 'empty';
  constructor(code: AiError['code'], message: string) {
    super(message);
    this.code = code;
    this.name = 'AiError';
  }
}

async function gemini(prompt: string, key: string, signal?: AbortSignal): Promise<string> {
  const models = ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-flash'];
  let lastError = '';
  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 4096 },
        }),
        signal,
      },
    );
    if (res.ok) {
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') ?? '';
      if (text.trim()) return text.trim();
      lastError = 'empty';
      continue;
    }
    const body = await res.text();
    lastError = `${res.status} ${body.slice(0, 200)}`;
    if (res.status === 400 || res.status === 403) break;
  }
  throw new AiError('provider', `Gemini: ${lastError}`);
}

async function openrouter(prompt: string, ai: AiSettings, signal?: AbortSignal): Promise<string> {
  const model = ai.openrouterModel.trim() || 'meta-llama/llama-3.3-70b-instruct:free';
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ai.openrouterKey.trim()}`,
      'HTTP-Referer': typeof location !== 'undefined' ? location.origin : 'https://localhost',
      'X-Title': 'Ask Prompt Manager',
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal,
  });
  if (!res.ok) throw new AiError('provider', `OpenRouter: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content ?? '';
  if (!String(text).trim()) throw new AiError('empty', 'OpenRouter أعاد ردًا فارغًا');
  return String(text).trim();
}

async function openaiCompatible(prompt: string, ai: AiSettings, signal?: AbortSignal): Promise<string> {
  const base = ai.openaiBase.trim().replace(/\/+$/, '');
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ai.openaiKey.trim()}` },
    body: JSON.stringify({
      model: ai.openaiModel.trim() || 'gpt-4o-mini',
      temperature: 0.2,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal,
  });
  if (!res.ok) throw new AiError('provider', `OpenAI-compatible: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content ?? '';
  if (!String(text).trim()) throw new AiError('empty', 'المزود أعاد ردًا فارغًا');
  return String(text).trim();
}

function chunkText(text: string, max = 450): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const part of text.split(/(?<=[.!?؟،؛:\n])/)) {
    if ((current + part).length > max && current) {
      chunks.push(current);
      current = '';
    }
    if (part.length > max) {
      for (let i = 0; i < part.length; i += max) chunks.push(part.slice(i, i + max));
    } else {
      current += part;
    }
  }
  if (current.trim()) chunks.push(current);
  return chunks.length ? chunks : [text];
}

async function mymemory(text: string, target: 'en' | 'ar', signal?: AbortSignal): Promise<string> {
  const langpair = target === 'en' ? 'ar|en' : 'en|ar';
  const parts = chunkText(text);
  const out: string[] = [];
  for (const part of parts) {
    if (!part.trim()) {
      out.push(part);
      continue;
    }
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(part.slice(0, 480))}&langpair=${langpair}`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new AiError('network', `خدمة الترجمة المجانية: ${res.status}`);
    const data = await res.json();
    const translated = data?.responseData?.translatedText;
    if (!translated) throw new AiError('provider', 'خدمة الترجمة المجانية لم تُرجع نصًا');
    out.push(String(translated));
  }
  return out
    .join('')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<');
}

async function runPrompt(prompt: string, ai: AiSettings, signal?: AbortSignal): Promise<string> {
  const provider = resolveProvider(ai);
  switch (provider) {
    case 'gemini':
      if (!ai.geminiKey.trim()) throw new AiError('no_key', 'أضف مفتاح Gemini من الإعدادات أولًا.');
      return gemini(prompt, ai.geminiKey, signal);
    case 'openrouter':
      if (!ai.openrouterKey.trim()) throw new AiError('no_key', 'أضف مفتاح OpenRouter من الإعدادات أولًا.');
      return openrouter(prompt, ai, signal);
    case 'openai':
      if (!ai.openaiKey.trim() || !ai.openaiBase.trim())
        throw new AiError('no_key', 'أضف مفتاح وعنوان المزود من الإعدادات أولًا.');
      return openaiCompatible(prompt, ai, signal);
    default:
      throw new AiError('no_key', 'تحسين النص يحتاج مفتاح ذكاء اصطناعي. الترجمة تعمل مجانًا بدون مفتاح.');
  }
}

export async function translateText(
  text: string,
  target: 'en' | 'ar',
  ai: AiSettings,
  signal?: AbortSignal,
): Promise<string> {
  if (!text.trim() || !needsTranslation(text, target)) return text;
  const { masked, tokens } = protectTokens(text);
  const provider = resolveProvider(ai);
  let translated: string;
  if (provider === 'free') {
    // Send the whole masked text so the sentence flow survives, then make sure every
    // protected token came back. If one is missing, fall back to translating prose only.
    const whole = await mymemory(masked, target, signal);
    const lost = tokens.some((_, i) => !new RegExp(`[⟦\\[]\\s*${i}\\s*[⟧\\]]`).test(whole));
    if (!lost) return restoreTokens(whole, tokens);
    const segments = splitSegments(text);
    const out: string[] = [];
    for (const segment of segments) {
      if (segment.token || !segment.text.trim() || !needsTranslation(segment.text, target)) {
        out.push(segment.text);
        continue;
      }
      out.push(await mymemory(segment.text, target, signal));
    }
    return out.join('');
  } else {
    const prompt =
      `Translate the text into ${targetLang(target)}. Keep every placeholder like ⟦0⟧ exactly as written, ` +
      `never translate code, identifiers, links or file names. Keep the original line breaks and markdown. ` +
      `Return only the translation, without quotes or explanations.\n\n${masked}`;
    translated = await runPrompt(prompt, ai, signal);
  }
  return restoreTokens(translated, tokens);
}

export async function polishText(text: string, ai: AiSettings, signal?: AbortSignal): Promise<string> {
  if (!text.trim()) return text;
  const { masked, tokens } = protectTokens(text);
  const prompt =
    `Rewrite the text so it is clearer, more precise and more professional, in the same language and with the same intent. ` +
    `Keep every placeholder like ⟦0⟧ exactly as written. Keep the line breaks and markdown. ` +
    `Return only the rewritten text, without quotes or explanations.\n\n${masked}`;
  const result = await runPrompt(prompt, ai, signal);
  return restoreTokens(result, tokens);
}

export async function testProvider(ai: AiSettings): Promise<string> {
  const out = await translateText('مرحبا، هذا اختبار سريع.', 'en', ai);
  return out;
}

export function providerLabel(ai: AiSettings): string {
  const p = resolveProvider(ai);
  switch (p) {
    case 'gemini':
      return 'Gemini';
    case 'openrouter':
      return 'OpenRouter';
    case 'openai':
      return 'OpenAI-compatible';
    default:
      return 'ترجمة مجانية';
  }
}
