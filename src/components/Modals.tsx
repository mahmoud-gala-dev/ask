import { useMemo, useRef, useState } from 'react';
import {
  ArchiveRestore,
  Check,
  Download,
  ExternalLink,
  FolderPlus,
  Languages,
  Loader2,
  Plus,
  StickyNote,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type { AppData, AppSettings, Folder, NoteKind, TextCard } from '../types';
import { FOLDER_COLORS, colorValue } from '../types';
import { sanitizeData, useStore } from '../store';
import { copyText, downloadFile } from '../lib/clipboard';
import { IconBtn, Modal, Switch } from './ui';
import { AiError, needsTranslation, testProvider, translateText } from '../lib/ai';
import { playCopy, playError } from '../lib/audio';
import { formatDate, titleOf } from '../lib/text';

export function SettingsModal(props: { settings: AppSettings; onClose: () => void }) {
  const { data, updateSettings, replaceData, pushToast } = useStore();
  const [testing, setTesting] = useState(false);
  const [excludeKeys, setExcludeKeys] = useState(true);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const s = props.settings;
  const isAr = s.language === 'ar';

  const patchAi = (patch: Partial<AppSettings['ai']>) => updateSettings({ ai: { ...s.ai, ...patch } });

  const exportJson = () => {
    const payload: AppData = excludeKeys
      ? {
          ...data,
          settings: { ...data.settings, ai: { ...data.settings.ai, geminiKey: '', openrouterKey: '', openaiKey: '' } },
        }
      : data;
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(`ask-backup-${stamp}.json`, JSON.stringify(payload, null, 2));
    pushToast(isAr ? 'اتنزل ملف النسخة الاحتياطية' : 'Backup downloaded');
  };

  const importJson = async (file: File) => {
    try {
      const text = await file.text();
      const next = sanitizeData(JSON.parse(text));
      if (!next.cards.length && !next.folders.length) {
        pushToast(isAr ? 'الملف مفيهوش بيانات' : 'File has no data', 'err');
        return;
      }
      replaceData(next);
      pushToast(isAr ? `اتستوردت ${next.cards.length} بطاقة` : `Imported ${next.cards.length} cards`);
    } catch {
      pushToast(isAr ? 'الملف مش JSON صالح' : 'Invalid JSON file', 'err');
    }
  };

  const runTest = async () => {
    setTesting(true);
    try {
      const out = await testProvider(s.ai);
      pushToast(`${isAr ? 'المفتاح شغال' : 'Key works'} · ${out.slice(0, 60)}`);
    } catch (error) {
      playError();
      pushToast(error instanceof AiError ? error.message : 'Test failed', 'err');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Modal
      title={isAr ? 'الإعدادات' : 'Settings'}
      subtitle={isAr ? 'كل حاجة بتتحفظ على جهازك، مفيش سيرفر.' : 'Everything is stored on your device.'}
      onClose={props.onClose}
      wide
      footer={
        <>
          <span style={{ marginInlineEnd: 'auto', fontSize: 11.5, color: 'var(--muted)' }}>
            {isAr
              ? `${data.cards.length} بطاقة · ${data.folders.length} مجلد`
              : `${data.cards.length} cards · ${data.folders.length} folders`}
          </span>
          <button type="button" className="btn btn-primary" onClick={props.onClose}>
            <Check size={16} /> {isAr ? 'تم' : 'Done'}
          </button>
        </>
      }
    >
      <div className="section">
        <h3>
          <Languages size={15} /> {isAr ? 'اللغة والمظهر' : 'Language & theme'}
        </h3>
        <div className="field">
          <span className="field-label">{isAr ? 'الوضع الداكن' : 'Dark mode'}</span>
          <Switch on={s.theme === 'dark'} label="dark" onChange={(on) => updateSettings({ theme: on ? 'dark' : 'light' })} />
          <span style={{ marginInlineStart: 'auto' }} />
          <span className="field-label">{isAr ? 'العربية (RTL)' : 'Arabic (RTL)'}</span>
          <Switch on={s.language === 'ar'} label="arabic" onChange={(on) => updateSettings({ language: on ? 'ar' : 'en' })} />
        </div>
        <div className="field">
          <span className="field-label">{isAr ? 'لغة الإملاء الصوتي' : 'Voice language'}</span>
          <select
            value={s.voiceLanguage}
            onChange={(e) => updateSettings({ voiceLanguage: e.target.value as AppSettings['voiceLanguage'] })}
          >
            <option value="both">{isAr ? 'تلقائي حسب اتجاه البطاقة' : 'Auto by card direction'}</option>
            <option value="ar-SA">العربية</option>
            <option value="en-US">English</option>
          </select>
        </div>
      </div>

      <div className="section">
        <h3>{isAr ? 'العرض والقراءة' : 'Display'}</h3>
        <div className="range-row">
          <div>
            <div className="hint">{isAr ? 'حجم الخط الافتراضي' : 'Default font size'}</div>
            <input type="range" min={12} max={32} value={s.fontSize} onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })} />
          </div>
          <span className="range-val">{s.fontSize}px</span>
        </div>
        <div className="range-row">
          <div>
            <div className="hint">{isAr ? 'أقل ارتفاع لحقل النص' : 'Minimum text height'}</div>
            <input
              type="range"
              min={20}
              max={500}
              step={10}
              value={s.textareaHeight}
              onChange={(e) => updateSettings({ textareaHeight: Number(e.target.value) })}
            />
          </div>
          <span className="range-val">{s.textareaHeight}px</span>
        </div>
        <div className="range-row">
          <div>
            <div className="hint">{isAr ? 'أقصى عرض للبطاقة' : 'Card max width'}</div>
            <input
              type="range"
              min={400}
              max={1400}
              step={20}
              value={s.cardMaxWidth}
              onChange={(e) => updateSettings({ cardMaxWidth: Number(e.target.value) })}
            />
          </div>
          <span className="range-val">{s.cardMaxWidth}px</span>
        </div>
      </div>

      <div className="section">
        <h3>{isAr ? 'الأصوات' : 'Sounds'}</h3>
        <div className="field">
          <span className="field-label">{isAr ? 'تفعيل المؤثرات الصوتية' : 'Sound effects'}</span>
          <Switch on={s.soundEnabled} label="sound" onChange={(on) => updateSettings({ soundEnabled: on })} />
          <span style={{ marginInlineStart: 'auto' }} />
          <span className="field-label">{isAr ? 'الصوت' : 'Volume'}</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(s.volume * 100)}
            onChange={(e) => updateSettings({ volume: Number(e.target.value) / 100 })}
            style={{ maxWidth: 150, accentColor: 'var(--accent)' }}
          />
          <span className="range-val">{Math.round(s.volume * 100)}%</span>
        </div>
        <div className="hint">
          {isAr
            ? 'الأصوات بتتولد لحظيًا من Web Audio بدون أي ملفات صوتية: نغمة إضافة، حذف، نسخ، واستعادة.'
            : 'Generated live with Web Audio, no audio files.'}
        </div>
      </div>

      <div className="section">
        <h3>
          <Wand2 size={15} /> {isAr ? 'الذكاء الاصطناعي' : 'AI'}
        </h3>
        <div className="field">
          <span className="field-label">{isAr ? 'المزود' : 'Provider'}</span>
          <select value={s.ai.provider} onChange={(e) => patchAi({ provider: e.target.value as AppSettings['ai']['provider'] })}>
            <option value="auto">{isAr ? 'تلقائي (أول مفتاح متاح)' : 'Auto'}</option>
            <option value="gemini">Google Gemini</option>
            <option value="openrouter">OpenRouter</option>
            <option value="openai">{isAr ? 'أي مزود متوافق مع OpenAI' : 'OpenAI-compatible'}</option>
            <option value="free">{isAr ? 'ترجمة مجانية بدون مفتاح' : 'Free translation (no key)'}</option>
          </select>
        </div>
        <div className="field">
          <span className="field-label">Gemini</span>
          <input type="password" value={s.ai.geminiKey} placeholder="AIza…" onChange={(e) => patchAi({ geminiKey: e.target.value })} dir="ltr" />
        </div>
        <div className="field">
          <span className="field-label">OpenRouter</span>
          <input type="password" value={s.ai.openrouterKey} placeholder="sk-or-…" onChange={(e) => patchAi({ openrouterKey: e.target.value })} dir="ltr" />
        </div>
        <div className="field">
          <span className="field-label">{isAr ? 'الموديل' : 'Model'}</span>
          <input type="text" value={s.ai.openrouterModel} onChange={(e) => patchAi({ openrouterModel: e.target.value })} dir="ltr" />
        </div>
        <div className="field">
          <span className="field-label">{isAr ? 'عنوان المزود' : 'Base URL'}</span>
          <input type="text" value={s.ai.openaiBase} onChange={(e) => patchAi({ openaiBase: e.target.value })} dir="ltr" />
        </div>
        <div className="field">
          <span className="field-label">{isAr ? 'المفتاح' : 'Key'}</span>
          <input type="password" value={s.ai.openaiKey} onChange={(e) => patchAi({ openaiKey: e.target.value })} dir="ltr" />
          <input
            type="text"
            value={s.ai.openaiModel}
            onChange={(e) => patchAi({ openaiModel: e.target.value })}
            dir="ltr"
            style={{ maxWidth: 150 }}
          />
        </div>
        <div className="hint">
          {isAr
            ? 'المفاتيح بتتحفظ في المتصفح بس. الترجمة بتشتغل من غير مفتاح عبر خدمة مجانية، أما تحسين النصوص فمحتاج مفتاح.'
            : 'Keys stay in your browser. Translation works without a key; polishing needs one.'}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className="btn btn-sm" onClick={() => void runTest()} disabled={testing}>
            {testing ? <Loader2 size={14} /> : <Check size={14} />} {isAr ? 'اختبار المفتاح' : 'Test key'}
          </button>
          <a className="pill-link" href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer">
            <ExternalLink size={13} /> Gemini key
          </a>
          <a className="pill-link" href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
            <ExternalLink size={13} /> OpenRouter key
          </a>
        </div>
      </div>

      <div className="section">
        <h3>{isAr ? 'النسخ الاحتياطي' : 'Backup'}</h3>
        <div className="field">
          <span className="field-label">{isAr ? 'استبعاد مفاتيح الـ API من الملف' : 'Leave API keys out of the file'}</span>
          <Switch on={excludeKeys} label="exclude keys" onChange={setExcludeKeys} />
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={exportJson}>
            <Download size={14} /> {isAr ? 'تصدير JSON' : 'Export JSON'}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
            <Upload size={14} /> {isAr ? 'استيراد JSON' : 'Import JSON'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importJson(file);
              e.target.value = '';
            }}
          />
        </div>
        <div className="hint">
          {isAr
            ? 'الاستيراد بيستبدل البيانات الحالية بالكامل. صدّر نسخة قبل الاستيراد.'
            : 'Import replaces all current data. Export first.'}
        </div>
      </div>
    </Modal>
  );
}

export function NotesModal(props: { folders: Folder[]; folderId?: string; onClose: () => void }) {
  const { data, addNote, updateNote, deleteNote, pushToast } = useStore();
  const [folderId, setFolderId] = useState(props.folderId ?? data.folders[0]?.id ?? '');
  const [tab, setTab] = useState<NoteKind>('code');
  const folder = data.folders.find((f) => f.id === folderId);
  const notes = (tab === 'code' ? folder?.fullCodeNotes : folder?.changesNotes) ?? [];
  const isAr = data.settings.language === 'ar';

  const copyNotes = async () => {
    const text = notes.map((n, i) => `${i + 1}. ${n.title ? `**${n.title}** — ` : ''}${n.content}`).join('\n\n');
    if (!text.trim()) {
      pushToast(isAr ? 'مفيش ملاحظات' : 'No notes yet', 'info');
      return;
    }
    if (await copyText(text)) {
      playCopy();
      pushToast(isAr ? 'اتنسخت الملاحظات' : 'Notes copied');
    }
  };

  return (
    <Modal
      title={isAr ? 'ملاحظات المجلد' : 'Folder notes'}
      subtitle={isAr ? 'توثيق الكود الكامل والتغييرات لكل مجلد.' : 'Code and change notes per folder.'}
      onClose={props.onClose}
      wide
      footer={
        <>
          <button type="button" className="btn btn-sm" onClick={() => void copyNotes()}>
            {isAr ? 'نسخ الملاحظات' : 'Copy notes'}
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => addNote(folderId, tab)} disabled={!folder}>
            <Plus size={14} /> {isAr ? 'ملاحظة جديدة' : 'New note'}
          </button>
        </>
      }
    >
      <div className="field">
        <span className="field-label">{isAr ? 'المجلد' : 'Folder'}</span>
        <select value={folderId} onChange={(e) => setFolderId(e.target.value)}>
          {data.folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
      <div className="tabs">
        <button type="button" className={`tab${tab === 'code' ? ' is-active' : ''}`} onClick={() => setTab('code')}>
          {isAr ? 'ملاحظات الكود الكامل' : 'Full code notes'} ({(folder?.fullCodeNotes ?? []).length})
        </button>
        <button type="button" className={`tab${tab === 'changes' ? ' is-active' : ''}`} onClick={() => setTab('changes')}>
          {isAr ? 'ملاحظات التغييرات' : 'Change notes'} ({(folder?.changesNotes ?? []).length})
        </button>
      </div>
      {!folder ? (
        <div className="empty">
          <h3>{isAr ? 'مفيش مجلدات' : 'No folders'}</h3>
        </div>
      ) : notes.length === 0 ? (
        <div className="empty" style={{ padding: 30 }}>
          <StickyNote size={26} />
          <h3>{isAr ? 'مفيش ملاحظات هنا' : 'No notes here'}</h3>
          <p>{isAr ? 'أضف ملاحظة لتوثيق الكود أو التغييرات المرتبطة بهذا المجلد.' : 'Add a note to document code or changes.'}</p>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => addNote(folderId, tab)}>
            <Plus size={14} /> {isAr ? 'أول ملاحظة' : 'First note'}
          </button>
        </div>
      ) : (
        notes.map((note, index) => (
          <div key={note.id} className="note-item">
            <div className="note-head">
              <span className="note-num">{index + 1}</span>
              <input
                type="text"
                value={note.title ?? ''}
                placeholder={isAr ? 'عنوان اختياري' : 'Optional title'}
                onChange={(e) => updateNote(folderId, tab, note.id, { title: e.target.value })}
              />
              <IconBtn icon={<Trash2 size={14} />} label="حذف" danger onClick={() => deleteNote(folderId, tab, note.id)} />
            </div>
            <textarea
              value={note.content}
              placeholder={isAr ? 'اكتب الملاحظة…' : 'Write the note…'}
              onChange={(e) => updateNote(folderId, tab, note.id, { content: e.target.value })}
            />
          </div>
        ))
      )}
    </Modal>
  );
}

export function TechModal(props: { onClose: () => void }) {
  const { data, setTechs, pushToast } = useStore();
  const [draft, setDraft] = useState('');
  const isAr = data.settings.language === 'ar';
  const add = () => {
    const value = draft.trim();
    if (!value) return;
    if (data.techs.includes(value)) {
      pushToast(isAr ? 'التقنية موجودة بالفعل' : 'Already added', 'info');
      return;
    }
    setTechs([...data.techs, value]);
    setDraft('');
  };
  return (
    <Modal
      title={isAr ? 'التقنيات المستخدمة' : 'Tech stack'}
      subtitle={isAr ? 'بتتضمن في نسخ الكل بصيغة Markdown.' : 'Included in the Markdown copy.'}
      onClose={props.onClose}
    >
      <div className="field">
        <input
          type="text"
          value={draft}
          placeholder={isAr ? 'مثال: React' : 'e.g. React'}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <button type="button" className="btn btn-sm" onClick={add}>
          <Plus size={14} /> {isAr ? 'إضافة' : 'Add'}
        </button>
      </div>
      <div className="chips">
        {data.techs.length === 0 ? (
          <span className="hint">{isAr ? 'مفيش تقنيات مضافة.' : 'Nothing added yet.'}</span>
        ) : (
          data.techs.map((tech) => (
            <button key={tech} type="button" className="tag" title="حذف" onClick={() => setTechs(data.techs.filter((t) => t !== tech))}>
              {tech} <X size={11} />
            </button>
          ))
        )}
      </div>
    </Modal>
  );
}

export function ShortcutsModal(props: { onClose: () => void; language: 'ar' | 'en' }) {
  const isAr = props.language === 'ar';
  const rows: Array<[string, string]> = isAr
    ? [
        ['N', 'بطاقة جديدة'],
        ['Ctrl + K', 'البحث'],
        ['Ctrl + Enter', 'نسخ البطاقة الحالية'],
        ['Alt + ↑ / ↓', 'التنقل بين البطاقات'],
        ['↑ / ↓ في نهاية النص', 'الانتقال للبطاقة التالية أو السابقة'],
        ['Tab', 'قبول الاقتراح التلقائي'],
        ['Ctrl + Shift + C', 'نسخ الكل Markdown'],
        ['Ctrl + S', 'تصدير نسخة احتياطية'],
        ['Esc', 'إغلاق النوافذ'],
      ]
    : [
        ['N', 'New card'],
        ['Ctrl + K', 'Search'],
        ['Ctrl + Enter', 'Copy current card'],
        ['Alt + ↑ / ↓', 'Move between cards'],
        ['↑ / ↓ at text edges', 'Go to next or previous card'],
        ['Tab', 'Accept autocomplete'],
        ['Ctrl + Shift + C', 'Copy all as Markdown'],
        ['Ctrl + S', 'Export backup'],
        ['Esc', 'Close dialogs'],
      ];
  return (
    <Modal title={isAr ? 'اختصارات لوحة المفاتيح' : 'Keyboard shortcuts'} onClose={props.onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map(([key, label]) => (
          <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
            <span className="kbd">{key}</span>
            <span style={{ color: 'var(--text-soft)' }}>{label}</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function ArchiveModal(props: { cards: TextCard[]; onClose: () => void }) {
  const { updateCard, deleteCard, pushToast, data } = useStore();
  const isAr = data.settings.language === 'ar';
  return (
    <Modal
      title={isAr ? 'الأرشيف' : 'Archive'}
      subtitle={isAr ? `${props.cards.length} بطاقة مؤرشفة` : `${props.cards.length} archived cards`}
      onClose={props.onClose}
      wide
    >
      {props.cards.length === 0 ? (
        <div className="empty" style={{ padding: 30 }}>
          <h3>{isAr ? 'الأرشيف فاضي' : 'Archive is empty'}</h3>
          <p>{isAr ? 'أي بطاقة تأرشفها هتظهر هنا، وتقدر ترجعها في أي وقت.' : 'Archived cards appear here.'}</p>
        </div>
      ) : (
        props.cards.map((card) => (
          <div key={card.id} className="note-item">
            <div className="note-head">
              <strong style={{ fontSize: 13, flex: 1 }}>{titleOf(card.content)}</strong>
              <span className="hint">{formatDate(card.updatedAt, isAr ? 'ar' : 'en')}</span>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)', whiteSpace: 'pre-wrap', maxHeight: 90, overflow: 'hidden' }}>
              {card.content.slice(0, 240)}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="mini-btn"
                onClick={() => {
                  updateCard(card.id, { isArchived: false });
                  pushToast(isAr ? 'رجعت من الأرشيف' : 'Restored');
                }}
              >
                <ArchiveRestore size={12} /> {isAr ? 'استعادة' : 'Restore'}
              </button>
              <button
                type="button"
                className="mini-btn"
                onClick={() => {
                  deleteCard(card.id);
                  pushToast(isAr ? 'اتحذفت نهائيًا' : 'Deleted');
                }}
              >
                <Trash2 size={12} /> {isAr ? 'حذف' : 'Delete'}
              </button>
            </div>
          </div>
        ))
      )}
    </Modal>
  );
}

export function TranslateAllModal(props: { cards: TextCard[]; settings: AppSettings; onClose: () => void }) {
  const { updateCard, pushToast } = useStore();
  const [direction, setDirection] = useState<'ar2en' | 'en2ar'>('ar2en');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const isAr = props.settings.language === 'ar';
  const target: 'en' | 'ar' = direction === 'ar2en' ? 'en' : 'ar';
  const candidates = useMemo(
    () => props.cards.filter((c) => !c.isArchived && c.content.trim() && needsTranslation(c.content, target)),
    [props.cards, target],
  );

  const run = async () => {
    if (!candidates.length) {
      pushToast(isAr ? 'مفيش بطاقات محتاجة ترجمة في الاتجاه ده' : 'Nothing to translate', 'info');
      return;
    }
    setProgress({ done: 0, total: candidates.length });
    let ok = 0;
    let failed = 0;
    for (let i = 0; i < candidates.length; i++) {
      const card = candidates[i];
      try {
        const result = await translateText(card.content, target, props.settings.ai);
        if (result && result !== card.content) updateCard(card.id, { content: result });
        ok++;
      } catch {
        failed++;
      }
      setProgress({ done: i + 1, total: candidates.length });
    }
    playCopy();
    pushToast(
      failed
        ? isAr
          ? `اتترجمت ${ok} وفشلت ${failed}`
          : `${ok} translated, ${failed} failed`
        : isAr
          ? `اتترجمت ${ok} بطاقة`
          : `${ok} cards translated`,
      failed ? 'err' : 'ok',
    );
    setProgress(null);
    props.onClose();
  };

  return (
    <Modal
      title={isAr ? 'ترجمة كل البطاقات' : 'Translate all cards'}
      subtitle={
        isAr
          ? 'النصوص بس هي اللي بتتترجم، والروابط والمسارات وأسماء الملفات بتفضل زي ما هي.'
          : 'Only prose is translated; links, paths and file names stay as they are.'
      }
      onClose={props.onClose}
      footer={
        <>
          <button type="button" className="btn btn-sm" onClick={props.onClose} disabled={Boolean(progress)}>
            {isAr ? 'إغلاق' : 'Close'}
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => void run()} disabled={Boolean(progress)}>
            {progress ? <Loader2 size={14} /> : <Wand2 size={14} />}
            {progress ? `${progress.done}/${progress.total}` : isAr ? 'ابدأ الترجمة' : 'Start'}
          </button>
        </>
      }
    >
      <div className="tabs">
        <button type="button" className={`tab${direction === 'ar2en' ? ' is-active' : ''}`} onClick={() => setDirection('ar2en')}>
          عربي ➔ إنجليزي
        </button>
        <button type="button" className={`tab${direction === 'en2ar' ? ' is-active' : ''}`} onClick={() => setDirection('en2ar')}>
          إنجليزي ➔ عربي
        </button>
      </div>
      <div className="hint" style={{ fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.9 }}>
        {isAr
          ? `${candidates.length} بطاقة محتاجة ترجمة في الاتجاه المختار. الترجمة بتشتغل بدون مفتاح عبر خدمة مجانية، وممكن تكون أبطأ من المزود المدفوع.`
          : `${candidates.length} cards need translation in this direction.`}
      </div>
      {progress ? (
        <div className="busy">
          <Loader2 size={14} /> {progress.done}/{progress.total}
        </div>
      ) : null}
    </Modal>
  );
}

export function FolderModal(props: { folder?: Folder; onClose: () => void; onDone?: (id: string) => void }) {
  const { addFolder, updateFolder, deleteFolder, pushToast, data } = useStore();
  const isAr = data.settings.language === 'ar';
  const [name, setName] = useState(props.folder?.name ?? '');
  const [color, setColor] = useState(props.folder?.color ?? 'emerald');
  const [placeholder, setPlaceholder] = useState(props.folder?.placeholder ?? '');

  const save = () => {
    const value = name.trim();
    if (!value) {
      pushToast(isAr ? 'اكتب اسم المجلد' : 'Name the folder', 'err');
      return;
    }
    if (props.folder) {
      updateFolder(props.folder.id, { name: value, color, placeholder: placeholder.trim() || undefined });
      pushToast(isAr ? 'اتحفظ المجلد' : 'Folder saved');
      props.onDone?.(props.folder.id);
    } else {
      const id = addFolder(value, color);
      if (placeholder.trim()) updateFolder(id, { placeholder: placeholder.trim() });
      pushToast(isAr ? 'اتعمل المجلد' : 'Folder created');
      props.onDone?.(id);
    }
    props.onClose();
  };

  return (
    <Modal
      title={props.folder ? (isAr ? 'تعديل المجلد' : 'Edit folder') : isAr ? 'مجلد جديد' : 'New folder'}
      onClose={props.onClose}
      footer={
        <>
          {props.folder ? (
            <button
              type="button"
              className="btn btn-sm btn-danger"
              style={{ marginInlineEnd: 'auto' }}
              onClick={() => {
                deleteFolder(props.folder!.id);
                pushToast(isAr ? 'اتحذف المجلد، والبطاقات رجعت بدون مجلد' : 'Folder deleted');
                props.onClose();
              }}
            >
              <Trash2 size={14} /> {isAr ? 'حذف المجلد' : 'Delete'}
            </button>
          ) : null}
          <button type="button" className="btn btn-sm" onClick={props.onClose}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={save}>
            <FolderPlus size={14} /> {isAr ? 'حفظ' : 'Save'}
          </button>
        </>
      }
    >
      <div className="field">
        <span className="field-label">{isAr ? 'الاسم' : 'Name'}</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isAr ? 'مثال: برومبتات التصميم' : 'Design prompts'}
        />
      </div>
      <div className="field">
        <span className="field-label">{isAr ? 'اللون' : 'Color'}</span>
        <div className="chips">
          {FOLDER_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`color-dot${color === c.id ? ' is-on' : ''}`}
              style={{ ['--fc' as string]: c.value }}
              title={c.label}
              onClick={() => setColor(c.id)}
            />
          ))}
        </div>
      </div>
      <div className="field">
        <span className="field-label">{isAr ? 'نص المؤشر' : 'Placeholder'}</span>
        <input
          type="text"
          value={placeholder}
          onChange={(e) => setPlaceholder(e.target.value)}
          placeholder={isAr ? 'نص يظهر جوه البطاقات الفاضية' : 'Shown in empty cards'}
        />
      </div>
      <div className="hint" style={{ color: colorValue(color) }}>
        {isAr ? 'المجلد بيستخدم لونه في ترقيم البطاقات وإطارها.' : 'The folder color drives the card numbering and frame.'}
      </div>
    </Modal>
  );
}
