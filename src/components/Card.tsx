import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  AlignRight,
  Archive,
  ArrowUpRight,
  Copy,
  Ellipsis,
  Languages,
  Link2,
  Mic,
  MicOff,
  Paperclip,
  Pin,
  PinOff,
  Plus,
  Save,
  Share2,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type { AppSettings, Folder, TextCard } from '../types';
import { colorValue } from '../types';
import { useStore } from '../store';
import { copyText } from '../lib/clipboard';
import { playCopy, playDelete, playError } from '../lib/audio';
import { AiError, polishText, translateText } from '../lib/ai';
import { plainCopyWithHiddenLink } from '../lib/markdown';
import { currentWord, detectDirection, formatDate, titleOf } from '../lib/text';
import { startDictation } from '../lib/voice';
import type { VoiceHandle } from '../lib/voice';
import { shareUrlFor } from '../lib/share';
import { IconBtn } from './ui';

interface Props {
  card: TextCard;
  index: number;
  folder?: Folder;
  settings: AppSettings;
  wordIndex: string[];
  selectionMode: boolean;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onDragStart: (id: string) => void;
  onDropOn: (id: string) => void;
  isDragging: boolean;
  isDropTarget: boolean;
  onOpenSettings: () => void;
  onOpenNotes: (folderId: string) => void;
}

export function Card(props: Props) {
  const { card, index, folder, settings, wordIndex, selectionMode, selected } = props;
  const { updateCard, deleteCard, duplicateCard, restoreCards, addSavedText, pushToast, data } = useStore();
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  const [aiBusy, setAiBusy] = useState<'translate' | 'polish' | null>(null);
  const [suggest, setSuggest] = useState<{ word: string; start: number; items: string[]; active: number } | null>(null);
  const [micOn, setMicOn] = useState(false);
  const voiceRef = useRef<VoiceHandle | null>(null);
  const [tagDraft, setTagDraft] = useState('');
  const [linkDraft, setLinkDraft] = useState(card.hiddenLink ?? '');
  const [attUrl, setAttUrl] = useState('');
  const [attNote, setAttNote] = useState('');

  const dir = card.direction ?? detectDirection(card.content);
  const accent = colorValue(folder?.color);
  const height = card.height ?? settings.textareaHeight;
  const fontSize = card.fontSize ?? settings.fontSize;
  const lang = settings.language;

  useEffect(() => {
    setLinkDraft(card.hiddenLink ?? '');
  }, [card.hiddenLink]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [menuOpen]);

  useEffect(() => () => voiceRef.current?.stop(), []);

  const folderName = folder?.name;

  const doCopy = async () => {
    const ok = await copyText(plainCopyWithHiddenLink(card));
    if (ok) {
      playCopy();
      pushToast(lang === 'ar' ? 'اتنسخت البطاقة' : 'Card copied');
    } else {
      playError();
      pushToast(lang === 'ar' ? 'المتصفح منع النسخ التلقائي' : 'Copy was blocked', 'err');
    }
  };

  const doDelete = () => {
    const snapshot = { ...card };
    deleteCard(card.id);
    playDelete();
    pushToast(lang === 'ar' ? 'اتحذفت البطاقة' : 'Card deleted', 'ok', {
      label: lang === 'ar' ? 'تراجع' : 'Undo',
      onClick: () => restoreCards([snapshot]),
    });
  };

  const doDuplicate = () => {
    duplicateCard(card.id);
    pushToast(lang === 'ar' ? 'اتعملت نسخة' : 'Card duplicated');
  };

  const doSave = () => {
    if (!card.content.trim()) {
      pushToast(lang === 'ar' ? 'البطاقة فاضية' : 'Card is empty', 'err');
      return;
    }
    addSavedText(titleOf(card.content), card.content, folderName ?? 'عام');
    pushToast(lang === 'ar' ? 'اتحفظت في المكتبة' : 'Saved to library');
  };

  const doShare = async () => {
    const url = shareUrlFor(card, window.location.href.split('#')[0]);
    const ok = await copyText(url);
    if (ok) pushToast(lang === 'ar' ? 'رابط المشاركة اتنسخ' : 'Share link copied');
    else pushToast(lang === 'ar' ? 'تعذر نسخ الرابط' : 'Could not copy link', 'err');
  };

  const runAi = async (kind: 'translate' | 'polish') => {
    if (!card.content.trim() || aiBusy) return;
    setAiBusy(kind);
    try {
      const result =
        kind === 'translate'
          ? await translateText(card.content, /[\u0600-\u06FF]/.test(card.content) ? 'en' : 'ar', settings.ai)
          : await polishText(card.content, settings.ai);
      if (result && result !== card.content) {
        updateCard(card.id, { content: result });
        playCopy();
        pushToast(kind === 'translate' ? (lang === 'ar' ? 'اتترجمت البطاقة' : 'Translated') : lang === 'ar' ? 'اتحسّن النص' : 'Polished');
      } else {
        pushToast(lang === 'ar' ? 'مفيش تغيير' : 'No change', 'info');
      }
    } catch (error) {
      playError();
      const message = error instanceof AiError ? error.message : lang === 'ar' ? 'فشل الاتصال بمزود الذكاء الاصطناعي' : 'AI request failed';
      pushToast(message, 'err', { label: lang === 'ar' ? 'الإعدادات' : 'Settings', onClick: props.onOpenSettings });
    } finally {
      setAiBusy(null);
    }
  };

  const toggleMic = () => {
    if (micOn) {
      voiceRef.current?.stop();
      voiceRef.current = null;
      setMicOn(false);
      return;
    }
    const voiceLang =
      settings.voiceLanguage === 'both' ? (dir === 'rtl' ? 'ar-SA' : 'en-US') : settings.voiceLanguage;
    const handle = startDictation({
      lang: voiceLang,
      onText: (text, isFinal) => {
        if (!isFinal) return;
        const el = areaRef.current;
        const next = el && el.selectionStart !== null ? insertAt(el, text) : `${card.content} ${text}`;
        updateCard(card.id, { content: next });
      },
      onError: (message) => {
        pushToast(message, 'err');
        setMicOn(false);
      },
      onEnd: () => setMicOn(false),
    });
    if (handle) {
      voiceRef.current = handle;
      setMicOn(true);
    }
  };

  function insertAt(el: HTMLTextAreaElement, text: string): string {
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    const value = el.value;
    const needsSpace = start > 0 && !/\s$/.test(value.slice(0, start));
    const insert = (needsSpace ? ' ' : '') + text;
    const next = value.slice(0, start) + insert + value.slice(end);
    const caret = start + insert.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
    return next;
  }

  const onChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = event.target.value;
    updateCard(card.id, { content: value });
    const caret = event.target.selectionStart ?? value.length;
    const { word, start } = currentWord(value, caret);
    if (word.length >= 3 && wordIndex.length) {
      const lower = word.toLowerCase();
      const items = wordIndex
        .filter((w) => w.toLowerCase().startsWith(lower) && w.toLowerCase() !== lower)
        .slice(0, 6);
      setSuggest(items.length ? { word, start, items, active: 0 } : null);
    } else {
      setSuggest(null);
    }
  };

  const acceptSuggestion = (value: string) => {
    const el = areaRef.current;
    if (!el || !suggest) return;
    const before = card.content.slice(0, suggest.start);
    const after = card.content.slice(suggest.start + suggest.word.length);
    const next = before + value + after;
    updateCard(card.id, { content: next });
    setSuggest(null);
    const caret = before.length + value.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  };

  const moveFocus = (offset: number) => {
    const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-card-id]'));
    const current = cards.findIndex((el) => el.dataset.cardId === card.id);
    const target = cards[current + offset];
    if (!target) return;
    const area = target.querySelector('textarea');
    target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (area) {
      area.focus();
      const end = area.value.length;
      area.setSelectionRange(end, end);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = event.currentTarget;
    if (suggest && event.key === 'Tab') {
      event.preventDefault();
      acceptSuggestion(suggest.items[suggest.active]);
      return;
    }
    if (suggest && event.key === 'Escape') {
      event.preventDefault();
      setSuggest(null);
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      void doCopy();
      return;
    }
    if (event.altKey && event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(1);
      return;
    }
    if (event.altKey && event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(-1);
      return;
    }
    if (event.key === 'ArrowDown' && el.selectionStart === el.value.length && el.selectionEnd === el.value.length) {
      event.preventDefault();
      moveFocus(1);
    }
    if (event.key === 'ArrowUp' && el.selectionStart === 0 && el.selectionEnd === 0) {
      event.preventDefault();
      moveFocus(-1);
    }
  };

  const addTag = () => {
    const value = tagDraft.trim().replace(/^#/, '');
    if (!value) return;
    const tags = Array.from(new Set([...(card.tags ?? []), value]));
    updateCard(card.id, { tags });
    setTagDraft('');
  };

  const addAttachment = () => {
    const url = attUrl.trim();
    if (!url) return;
    const attachments = [...(card.attachments ?? []), { url, note: attNote.trim() || undefined }];
    updateCard(card.id, { attachments });
    setAttUrl('');
    setAttNote('');
  };

  const wordPreview = useMemo(() => card.content.trim().slice(0, 0), [card.content]);

  return (
    <article
      className={[
        'card',
        card.isPinned ? 'is-pinned' : '',
        selected ? 'is-selected' : '',
        props.isDragging ? 'is-dragging' : '',
        props.isDropTarget ? 'is-drop-target' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ ['--fc' as string]: accent, maxWidth: settings.cardMaxWidth }}
      data-card-id={card.id}
      draggable={!selectionMode}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', card.id);
        props.onDragStart(card.id);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      }}
      onDrop={(event) => {
        event.preventDefault();
        props.onDropOn(card.id);
      }}
    >
      <div className="card-head">
        {selectionMode ? (
          <label className="icon-btn" title="تحديد البطاقة" style={{ width: 26 }}>
            <input
              type="checkbox"
              checked={selected}
              onChange={() => props.onToggleSelect(card.id)}
              style={{ width: 16, height: 16, accentColor: accent, cursor: 'pointer' }}
            />
          </label>
        ) : null}
        <div className="badge">{index}</div>
        {folder ? (
          <button
            type="button"
            className="card-folder"
            title="ملاحظات المجلد"
            onClick={() => props.onOpenNotes(folder.id)}
          >
            <span className="dot" style={{ ['--fc' as string]: accent }} />
            {folder.name}
          </button>
        ) : (
          <span className="card-folder" style={{ ['--fc' as string]: 'var(--muted)' }}>
            بدون مجلد
          </span>
        )}
        {card.tags?.length ? (
          <div className="card-tags">
            {card.tags.slice(0, 4).map((tag) => (
              <span key={tag} className="tag">
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
        <div className="card-actions">
          <IconBtn icon={<Copy size={15} />} label="نسخ البطاقة (Ctrl+Enter)" onClick={() => void doCopy()} />
          <IconBtn
            icon={<Languages size={15} />}
            label="ترجمة بالذكاء الاصطناعي"
            ai
            busy={aiBusy === 'translate'}
            onClick={() => void runAi('translate')}
          />
          <IconBtn
            icon={<Wand2 size={15} />}
            label="تحسين النص"
            ai
            busy={aiBusy === 'polish'}
            onClick={() => void runAi('polish')}
          />
          <IconBtn
            icon={card.isPinned ? <Pin size={15} /> : <PinOff size={15} />}
            label={card.isPinned ? 'إلغاء التثبيت' : 'تثبيت في الأعلى'}
            active={card.isPinned}
            onClick={() => updateCard(card.id, { isPinned: !card.isPinned })}
          />
          <div style={{ position: 'relative' }}>
            <IconBtn
              icon={<Ellipsis size={16} />}
              label="المزيد"
              onClick={(event) => {
                event.stopPropagation();
                setMenuOpen((v) => !v);
              }}
            />
            {menuOpen ? (
              <div className="ctx" style={{ position: 'absolute', top: 34, insetInlineEnd: 0 }} onClick={(e) => e.stopPropagation()}>
                <button type="button" onClick={() => { doDuplicate(); setMenuOpen(false); }}>
                  <Copy size={14} /> تكرار البطاقة
                </button>
                <button type="button" onClick={() => { doSave(); setMenuOpen(false); }}>
                  <Save size={14} /> حفظ في المكتبة
                </button>
                <button type="button" onClick={() => { void doShare(); setMenuOpen(false); }}>
                  <Share2 size={14} /> مشاركة برابط
                </button>
                <button type="button" onClick={() => { updateCard(card.id, { isArchived: !card.isArchived }); setMenuOpen(false); }}>
                  <Archive size={14} /> {card.isArchived ? 'استعادة من الأرشيف' : 'أرشفة'}
                </button>
                <button type="button" onClick={() => { setExtraOpen((v) => !v); setMenuOpen(false); }}>
                  <Sliders size={14} /> روابط وتاغات وإعدادات
                </button>
                <hr />
                <button type="button" className="is-danger" onClick={() => { doDelete(); setMenuOpen(false); }}>
                  <Trash2 size={14} /> حذف البطاقة
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="card-body">
        <textarea
          ref={areaRef}
          className="card-textarea"
          value={card.content}
          dir={dir}
          placeholder={folder?.placeholder ?? 'اكتب هنا البرومبت أو النص…'}
          style={{ height, fontSize, minHeight: 20 }}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onBlur={() => window.setTimeout(() => setSuggest(null), 120)}
          spellCheck={false}
        />
        {suggest ? (
          <div className="suggest" style={{ top: 'calc(100% - 2px)', insetInlineStart: 4 }}>
            {suggest.items.map((item, i) => (
              <button
                key={item}
                type="button"
                className={`suggest-item${i === suggest.active ? ' is-active' : ''}`}
                onMouseDown={(event) => {
                  event.preventDefault();
                  acceptSuggestion(item);
                }}
              >
                {item}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="card-foot">
        <div className="card-foot-group">
          <button
            type="button"
            className={`mini-btn${dir === 'rtl' ? ' is-on' : ''}`}
            title="اتجاه الكتابة"
            onClick={() => updateCard(card.id, { direction: dir === 'rtl' ? 'ltr' : 'rtl' })}
          >
            {dir === 'rtl' ? <AlignRight size={12} /> : <AlignLeft size={12} />}
            {dir === 'rtl' ? 'RTL' : 'LTR'}
          </button>
          <button
            type="button"
            className={`mini-btn${micOn ? ' is-on' : ''}`}
            title="إملاء صوتي"
            onClick={toggleMic}
          >
            {micOn ? <MicOff size={12} /> : <Mic size={12} />}
            {micOn ? 'بيسمع…' : 'إملاء'}
          </button>
          {card.hiddenLink ? (
            <span className="mini-btn" title={card.hiddenLink}>
              <Link2 size={12} /> رابط مخفي
            </span>
          ) : null}
          {card.attachments?.length ? (
            <span className="mini-btn">
              <Paperclip size={12} /> {card.attachments.length}
            </span>
          ) : null}
        </div>
        <span className="sep" />
        <span>{card.content.trim().length} حرف</span>
        <span className="sep" />
        <span>{formatDate(card.updatedAt, lang)}</span>
        {card.content.trim().length === 0 ? null : (
          <>
            <span className="sep" />
            <span title={titleOf(card.content)} style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {wordPreview}
            </span>
          </>
        )}
        <button
          type="button"
          className={`mini-btn${extraOpen ? ' is-on' : ''}`}
          style={{ marginInlineStart: 'auto' }}
          onClick={() => setExtraOpen((v) => !v)}
        >
          <Sliders size={12} /> خيارات
        </button>
      </div>

      {extraOpen ? (
        <div className="card-extra">
          <div className="field">
            <span className="field-label">تاغات</span>
            <input
              type="text"
              value={tagDraft}
              placeholder="اكتب تاغ واضغط Enter"
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag();
                }
              }}
            />
            <button type="button" className="mini-btn" onClick={addTag}>
              <Plus size={12} /> إضافة
            </button>
          </div>
          {card.tags?.length ? (
            <div className="chips">
              {card.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="tag"
                  title="حذف التاغ"
                  onClick={() => updateCard(card.id, { tags: (card.tags ?? []).filter((t) => t !== tag) })}
                >
                  #{tag} <X size={10} />
                </button>
              ))}
            </div>
          ) : null}

          <div className="field">
            <span className="field-label">رابط مخفي</span>
            <input
              type="url"
              value={linkDraft}
              placeholder="https://…"
              onChange={(e) => setLinkDraft(e.target.value)}
              onBlur={() => updateCard(card.id, { hiddenLink: linkDraft.trim() || undefined })}
            />
          </div>
          <div className="hint" style={{ fontSize: 11, color: 'var(--muted)' }}>
            الرابط بيتلزق تلقائيًا آخر النص عند النسخ، ومش بيظهر جوه البطاقة.
          </div>

          <div className="field">
            <span className="field-label">مرفق</span>
            <input type="url" value={attUrl} placeholder="رابط خارجي" onChange={(e) => setAttUrl(e.target.value)} />
            <input type="text" value={attNote} placeholder="ملاحظة" onChange={(e) => setAttNote(e.target.value)} />
            <button type="button" className="mini-btn" onClick={addAttachment}>
              <Plus size={12} />
            </button>
          </div>
          {(card.attachments ?? []).map((att, i) => (
            <div key={`${att.url}-${i}`} className="attachment">
              <Paperclip size={12} />
              <a href={att.url} target="_blank" rel="noreferrer">
                {att.url}
              </a>
              {att.note ? <span>— {att.note}</span> : null}
              <IconBtn
                icon={<X size={13} />}
                label="حذف المرفق"
                danger
                onClick={() =>
                  updateCard(card.id, { attachments: (card.attachments ?? []).filter((_, idx) => idx !== i) })
                }
              />
            </div>
          ))}

          <div className="field">
            <span className="field-label">ارتفاع الحقل</span>
            <input
              type="range"
              min={20}
              max={500}
              step={10}
              value={height}
              onChange={(e) => updateCard(card.id, { height: Number(e.target.value) })}
              style={{ flex: 1, accentColor: accent }}
            />
            <span className="range-val">{height}px</span>
          </div>
          <div className="field">
            <span className="field-label">حجم الخط</span>
            <input
              type="range"
              min={12}
              max={32}
              value={fontSize}
              onChange={(e) => updateCard(card.id, { fontSize: Number(e.target.value) })}
              style={{ flex: 1, accentColor: accent }}
            />
            <span className="range-val">{fontSize}px</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                const f = data.folders.find((x) => x.id === card.folderId);
                if (!f) return;
                updateCard(card.id, { folderId: undefined });
                pushToast(`خرجت من مجلد ${f.name}`);
              }}
            >
              إخراج من المجلد
            </button>
            <button type="button" className="mini-btn" onClick={() => areaRef.current?.focus()}>
              <ArrowUpRight size={12} /> تركيز على النص
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={() => updateCard(card.id, { height: undefined, fontSize: undefined })}
            >
              إعادة ضبط المقاسات
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
