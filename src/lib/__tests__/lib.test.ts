import { describe, expect, it } from 'vitest';
import { needsTranslation, protectTokens, restoreTokens, resolveProvider, translateText } from '../ai';
import { buildMarkdown, plainCopyWithHiddenLink } from '../markdown';
import { decodeShare, encodeShare, shareUrlFor } from '../share';
import { buildWordIndex, currentWord, detectDirection, titleOf } from '../text';
import type { AppSettings, Folder, TextCard } from '../../types';

const settings = (): AppSettings => ({
  fontSize: 15,
  textareaHeight: 120,
  cardMaxWidth: 900,
  theme: 'dark',
  language: 'ar',
  voiceLanguage: 'both',
  soundEnabled: true,
  volume: 0.6,
  ai: {
    provider: 'auto',
    geminiKey: '',
    openrouterKey: '',
    openrouterModel: '',
    openaiKey: '',
    openaiBase: '',
    openaiModel: '',
  },
});

const card = (over: Partial<TextCard> = {}): TextCard => ({
  id: 'c1',
  content: 'راجع الملف src/app.ts وتأكد من الرابط https://example.com/docs',
  order: 0,
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:00.000Z',
  ...over,
});

describe('token protection', () => {
  it('hides urls, paths and file names behind placeholders', () => {
    const { masked, tokens } = protectTokens('افتح src/app.ts ثم https://example.com/docs');
    expect(masked).not.toContain('https://example.com/docs');
    expect(masked).not.toContain('src/app.ts');
    expect(tokens).toContain('src/app.ts');
    expect(tokens).toContain('https://example.com/docs');
  });

  it('restores every token exactly', () => {
    const input = 'شغّل `npm test` بعد src/lib/ai.ts و https://x.dev/a?b=1';
    const { masked, tokens } = protectTokens(input);
    expect(restoreTokens(masked, tokens)).toBe(input);
  });

  it('tolerates models that space out the placeholders', () => {
    const { masked, tokens } = protectTokens('افتح https://example.com');
    const mangled = masked.replace('⟦0⟧', '[ 0 ]');
    expect(restoreTokens(mangled, tokens)).toContain('https://example.com');
  });
});

describe('translation routing', () => {
  it('only translates when the target language is missing', () => {
    expect(needsTranslation('مرحبا بالعالم', 'en')).toBe(true);
    expect(needsTranslation('hello world', 'en')).toBe(false);
    expect(needsTranslation('hello world', 'ar')).toBe(true);
  });

  it('returns the text untouched when nothing needs translating', async () => {
    const out = await translateText('hello world', 'en', settings().ai);
    expect(out).toBe('hello world');
  });

  it('falls back to the free provider when no key is configured', () => {
    expect(resolveProvider(settings().ai)).toBe('free');
    const withGemini = settings();
    withGemini.ai.geminiKey = 'AIza-test';
    expect(resolveProvider(withGemini.ai)).toBe('gemini');
    withGemini.ai.provider = 'free';
    expect(resolveProvider(withGemini.ai)).toBe('free');
  });
});

describe('markdown copy', () => {
  it('includes the folder name, tech list, notes and hidden link', () => {
    const folder: Folder = {
      id: 'f1',
      name: 'برومبتات التصميم',
      color: 'emerald',
      order: 0,
      fullCodeNotes: [{ id: 'n1', title: 'الهيكل', content: 'استخدم grid' }],
      changesNotes: [{ id: 'n2', content: 'اتغير اللون' }],
    };
    const md = buildMarkdown({
      cards: [card({ hiddenLink: 'https://hidden.dev', tags: ['مراجعة'] })],
      folder,
      includeNotes: true,
      techs: ['React', 'Vite'],
      language: 'ar',
    });
    expect(md).toContain('# برومبتات التصميم');
    expect(md).toContain('React · Vite');
    expect(md).toContain('https://hidden.dev');
    expect(md).toContain('ملاحظات الكود الكامل');
    expect(md).toContain('1. **الهيكل** — استخدم grid');
    expect(md).toContain('ملاحظات التغييرات');
    expect(md).toContain('`#مراجعة`');
  });

  it('omits notes when they are not requested', () => {
    const folder: Folder = {
      id: 'f1',
      name: 'مجلد',
      color: 'blue',
      order: 0,
      fullCodeNotes: [{ id: 'n1', content: 'ملاحظة' }],
    };
    const md = buildMarkdown({ cards: [card()], folder, includeNotes: false, techs: [], language: 'ar' });
    expect(md).not.toContain('ملاحظات الكود الكامل');
  });

  it('appends the hidden link on plain copy', () => {
    expect(plainCopyWithHiddenLink(card({ content: 'نص', hiddenLink: 'https://a.dev' }))).toBe('نص\n\nhttps://a.dev');
    expect(plainCopyWithHiddenLink(card({ content: 'نص' }))).toBe('نص');
  });
});

describe('share links', () => {
  it('round-trips a card through the url payload', () => {
    const payload = encodeShare({ v: 1, content: 'مرحبا', tags: ['x'], direction: 'rtl' });
    const decoded = decodeShare(payload);
    expect(decoded?.content).toBe('مرحبا');
    expect(decoded?.tags).toEqual(['x']);
  });

  it('rejects junk payloads instead of throwing', () => {
    expect(decodeShare('not-base64!!')).toBeNull();
    expect(decodeShare(btoa('{"v":2}').replace(/=+$/, ''))).toBeNull();
  });

  it('builds an absolute share url', () => {
    const url = shareUrlFor(card({ content: 'abc' }), 'https://site.dev/ask/');
    expect(url.startsWith('https://site.dev/ask/#/import?d=')).toBe(true);
  });
});

describe('text helpers', () => {
  it('detects direction from the dominant script', () => {
    expect(detectDirection('مرحبا بالعالم')).toBe('rtl');
    expect(detectDirection('hello world')).toBe('ltr');
    expect(detectDirection('')).toBe('rtl');
  });

  it('takes the first meaningful line as a title', () => {
    expect(titleOf('# عنوان\n\nنص')).toBe('عنوان');
    expect(titleOf('')).toBe('بطاقة بدون عنوان');
    expect(titleOf('x'.repeat(100)).endsWith('…')).toBe(true);
  });

  it('finds the word being typed for autocomplete', () => {
    expect(currentWord('اكتب بروم', 10)).toEqual({ word: 'بروم', start: 5 });
    expect(currentWord('hello ', 6).word).toBe('');
  });

  it('builds a de-duplicated word index', () => {
    const index = buildWordIndex(['مرحبا بالعالم', 'مرحبا ثاني']);
    expect(index.filter((w) => w === 'مرحبا')).toHaveLength(1);
    expect(index).toContain('بالعالم');
  });
});
