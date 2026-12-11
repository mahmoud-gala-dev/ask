import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ClipboardCopy,
  FolderInput,
  FolderOpen,
  Keyboard,
  Moon,
  Plus,
  Settings,
  Sparkles,
  SquareCheckBig,
  Sun,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { Folder, TextCard } from '../types';
import { colorValue } from '../types';
import { useStore } from '../store';
import { Card } from '../components/Card';
import { FolderStrip, Topbar } from '../components/Topbar';
import { Rail } from '../components/Rail';
import {
  ArchiveModal,
  FolderModal,
  NotesModal,
  SettingsModal,
  ShortcutsModal,
  TechModal,
  TranslateAllModal,
} from '../components/Modals';
import { Modal, Toasts } from '../components/ui';
import { copyText, downloadFile } from '../lib/clipboard';
import { buildMarkdown } from '../lib/markdown';
import { decodeShare } from '../lib/share';
import { playAdd, playCopy, playDelete, playRestore } from '../lib/audio';
import { buildWordIndex, titleOf } from '../lib/text';

type ModalState =
  | null
  | { kind: 'settings' }
  | { kind: 'notes'; folderId?: string }
  | { kind: 'tech' }
  | { kind: 'shortcuts' }
  | { kind: 'archive' }
  | { kind: 'translateAll' }
  | { kind: 'folder'; folder?: Folder }
  | { kind: 'deleteAll'; cards: TextCard[] };

export function AppPage() {
  const {
    data,
    pushToast,
    addCard,
    bulkDelete,
    bulkMove,
    restoreCards,
    reorderCards,
    updateSettings,
    updateCard,
  } = useStore();
  const settings = data.settings;
  const isAr = settings.language === 'ar';

  const [search, setSearch] = useState('');
  const [activeFolder, setActiveFolder] = useState<string>('all');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [railOpen, setRailOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 1200);
  const [modal, setModal] = useState<ModalState>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const folders = useMemo(() => [...data.folders].sort((a, b) => a.order - b.order), [data.folders]);
  const activeFolderObj = folders.find((f) => f.id === activeFolder);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const card of data.cards) {
      if (card.isArchived) continue;
      if (card.folderId) map[card.folderId] = (map[card.folderId] ?? 0) + 1;
    }
    return map;
  }, [data.cards]);

  const archivedCards = useMemo(() => data.cards.filter((c) => c.isArchived), [data.cards]);
  const activeCards = useMemo(() => data.cards.filter((c) => !c.isArchived), [data.cards]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = data.cards.filter((card) => {
      if (activeFolder === 'archive') return Boolean(card.isArchived);
      if (card.isArchived) return false;
      if (activeFolder !== 'all' && card.folderId !== activeFolder) return false;
      return true;
    });
    if (q) {
      list = list.filter((card) => {
        const folder = folders.find((f) => f.id === card.folderId);
        const haystack = [card.content, (card.tags ?? []).join(' '), card.hiddenLink ?? '', folder?.name ?? '']
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }
    return list.sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
      return a.order - b.order;
    });
  }, [data.cards, activeFolder, search, folders]);

  const copyAll = useCallback(async () => {
    const cards = selectionMode && selected.size ? visible.filter((c) => selected.has(c.id)) : visible;
    if (!cards.length) {
      pushToast(isAr ? 'مفيش بطاقات للنسخ' : 'Nothing to copy', 'info');
      return;
    }
    const md = buildMarkdown({
      cards,
      folder: activeFolderObj,
      includeNotes: true,
      techs: data.techs,
      language: settings.language,
    });
    if (await copyText(md)) {
      playCopy();
      pushToast(isAr ? `اتنسخ ${cards.length} بطاقة بصيغة Markdown` : `${cards.length} cards copied as Markdown`);
    } else {
      pushToast(isAr ? 'المتصفح منع النسخ' : 'Copy blocked', 'err');
    }
  }, [visible, selected, selectionMode, activeFolderObj, data.techs, settings.language, isAr, pushToast]);

  const exportBackup = useCallback(() => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(
      `ask-backup-${stamp}.json`,
      JSON.stringify({ ...data, settings: { ...data.settings, ai: { ...data.settings.ai, geminiKey: '', openrouterKey: '', openaiKey: '' } } }, null, 2),
    );
    pushToast(isAr ? 'اتنزلت النسخة الاحتياطية' : 'Backup downloaded');
  }, [data, isAr, pushToast]);

  const handleNewCard = useCallback(() => {
    const folderId = activeFolder !== 'all' && activeFolder !== 'archive' ? activeFolder : undefined;
    const id = addCard(folderId);
    playAdd();
    setSearch('');
    pushToast(isAr ? 'اتضافت بطاقة جديدة' : 'New card added');
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLTextAreaElement>(`[data-card-id="${id}"] textarea`);
      el?.focus();
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }, [activeFolder, addCard, isAr, pushToast]);

  const requestDeleteAll = () => {
    const cards = selectionMode && selected.size ? visible.filter((c) => selected.has(c.id)) : visible;
    if (!cards.length) {
      pushToast(isAr ? 'مفيش بطاقات للحذف' : 'Nothing to delete', 'info');
      return;
    }
    setModal({ kind: 'deleteAll', cards });
  };

  const confirmDeleteAll = (cards: TextCard[]) => {
    bulkDelete(cards.map((c) => c.id));
    playDelete();
    setSelected(new Set());
    setModal(null);
    pushToast(isAr ? `اتحذفت ${cards.length} بطاقة` : `${cards.length} cards deleted`, 'ok', {
      label: isAr ? 'تراجع' : 'Undo',
      onClick: () => {
        restoreCards(cards);
        playRestore();
      },
    });
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const quickFolder = () => {
    if (settings.quickFolderId && folders.some((f) => f.id === settings.quickFolderId)) {
      setActiveFolder(settings.quickFolderId);
      const name = folders.find((f) => f.id === settings.quickFolderId)?.name;
      pushToast(`${isAr ? 'المجلد السريع' : 'Quick folder'}: ${name}`, 'info');
      return;
    }
    if (activeFolderObj) {
      updateSettings({ quickFolderId: activeFolderObj.id });
      pushToast(isAr ? `اتعين "${activeFolderObj.name}" كمجلد سريع` : 'Quick folder set');
    } else {
      pushToast(isAr ? 'افتح مجلد الأول وبعدين اضغط الزرار تاني' : 'Open a folder first', 'info');
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'c') {
        event.preventDefault();
        void copyAll();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        exportBackup();
        return;
      }
      if (inField) return;
      if (event.key.toLowerCase() === 'n') {
        event.preventDefault();
        handleNewCard();
      }
      if (event.key === 'Escape') {
        setCtx(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [copyAll, exportBackup, handleNewCard]);

  useEffect(() => {
    const close = () => setCtx(null);
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('scroll', close, true);
    };
  }, []);

  // Import a shared card from the URL: #/import?d=<payload>
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.includes('/import')) return;
    const query = hash.split('?')[1] ?? '';
    const params = new URLSearchParams(query);
    const payload = params.get('d');
    if (!payload) return;
    const decoded = decodeShare(payload);
    if (!decoded) {
      pushToast(isAr ? 'رابط المشاركة غير صالح' : 'Invalid share link', 'err');
      window.history.replaceState(null, '', window.location.pathname);
      return;
    }
    const id = addCard(undefined, decoded.content);
    updateCard(id, { hiddenLink: decoded.hiddenLink, tags: decoded.tags ?? [], direction: decoded.direction });
    playAdd();
    pushToast(isAr ? 'اتضافت البطاقة المشتركة' : 'Shared card imported');
    window.history.replaceState(null, '', window.location.pathname);
    setActiveFolder('all');
  }, [addCard, updateCard, isAr, pushToast]);

  const folderFor = (card: TextCard) => folders.find((f) => f.id === card.folderId);

  const wordIndex = useMemo(
    () =>
      buildWordIndex([
        ...data.savedTexts.map((item) => item.content),
        ...data.cards.map((c) => c.content),
        ...data.cards.flatMap((c) => c.tags ?? []),
      ]).slice(0, 6000),
    [data.savedTexts, data.cards],
  );

  return (
    <div className="app">
      <Rail
        settings={settings}
        open={railOpen}
        onToggle={() => setRailOpen((v) => !v)}
        onAddCard={handleNewCard}
        onCopyAll={() => void copyAll()}
        onDeleteAll={requestDeleteAll}
        onOpenNotes={() => setModal({ kind: 'notes', folderId: activeFolderObj?.id })}
        onOpenTech={() => setModal({ kind: 'tech' })}
        onOpenSettings={(section) => {
          if (section === 'theme') updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
          else if (section === 'language') updateSettings({ language: isAr ? 'en' : 'ar' });
          else setModal({ kind: 'settings' });
        }}
        onOpenArchive={() => setModal({ kind: 'archive' })}
        onOpenShortcuts={() => setModal({ kind: 'shortcuts' })}
        onTranslateAll={() => setModal({ kind: 'translateAll' })}
        onQuickFolder={quickFolder}
        quickFolderName={folders.find((f) => f.id === settings.quickFolderId)?.name}
      />

      <div className="app-main">
        <Topbar
          settings={settings}
          search={search}
          onSearch={setSearch}
          counts={{
            cards: activeCards.length,
            pinned: activeCards.filter((c) => c.isPinned).length,
            archived: archivedCards.length,
            folders: folders.length,
          }}
          selectionMode={selectionMode}
          onToggleSelection={() => {
            setSelectionMode((v) => !v);
            setSelected(new Set());
          }}
          onAddCard={handleNewCard}
          onCopyAll={() => void copyAll()}
          onTranslateAll={() => setModal({ kind: 'translateAll' })}
          searchRef={searchRef}
        />
        <FolderStrip
          folders={folders}
          active={activeFolder}
          counts={counts}
          total={activeCards.length}
          archived={archivedCards.length}
          language={settings.language}
          onSelect={setActiveFolder}
          onAddFolder={() => setModal({ kind: 'folder' })}
          onEditFolder={(folder) => setModal({ kind: 'folder', folder })}
        />

        <main
          className="cards-wrap"
          onContextMenu={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest('input, textarea, a')) return;
            event.preventDefault();
            setCtx({ x: event.clientX, y: event.clientY });
          }}
        >
          <div className="cards">
            {visible.length === 0 ? (
              <div className="empty">
                <Sparkles size={30} />
                <h3>{isAr ? 'مفيش بطاقات هنا' : 'No cards here'}</h3>
                <p>
                  {isAr
                    ? 'ابدأ ببطاقة جديدة، أو غيّر المجلد، أو امسح البحث. كل اللي بتكتبه بيتحفظ على جهازك تلقائيًا.'
                    : 'Add a card, switch folders, or clear the search.'}
                </p>
                <button type="button" className="btn btn-primary" onClick={handleNewCard}>
                  <Plus size={16} /> {isAr ? 'بطاقة جديدة' : 'New card'}
                </button>
              </div>
            ) : (
              visible.map((card, index) => (
                <Card
                  key={card.id}
                  card={card}
                  index={index + 1}
                  folder={folderFor(card)}
                  settings={settings}
                  wordIndex={wordIndex}
                  selectionMode={selectionMode}
                  selected={selected.has(card.id)}
                  onToggleSelect={toggleSelect}
                  onDragStart={setDragging}
                  onDropOn={(id) => {
                    if (dragging) reorderCards(dragging, id);
                    setDragging(null);
                    setDropTarget(null);
                  }}
                  onHoverTarget={(id) => setDropTarget(id)}
                  isDragging={dragging === card.id}
                  isDropTarget={dropTarget === card.id}
                  onOpenSettings={() => setModal({ kind: 'settings' })}
                  onOpenNotes={(folderId) => setModal({ kind: 'notes', folderId })}
                />
              ))
            )}
          </div>
        </main>
      </div>

      {selectionMode && selected.size > 0 ? (
        <div className="selection-bar">
          <span className="stat">
            {isAr ? 'محدد' : 'Selected'} <b>{selected.size}</b>
          </span>
          <button type="button" className="btn btn-sm" onClick={() => void copyAll()}>
            <ClipboardCopy size={14} /> {isAr ? 'نسخ المحدد' : 'Copy selected'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              if (!activeFolderObj) {
                pushToast(isAr ? 'افتح مجلد الأول عشان تنقل له' : 'Open a folder first', 'info');
                return;
              }
              const ids = Array.from(selected);
              bulkMove(ids, activeFolderObj.id);
              pushToast(isAr ? `اتنقلت ${ids.length} بطاقة لـ ${activeFolderObj.name}` : `${ids.length} moved`);
              setSelected(new Set());
            }}
          >
            <FolderInput size={14} /> {isAr ? 'نقل للمجلد الحالي' : 'Move to folder'}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => {
              const cards = visible.filter((c) => selected.has(c.id));
              confirmDeleteAll(cards);
            }}
          >
            <Trash2 size={14} /> {isAr ? 'حذف المحدد' : 'Delete selected'}
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSelected(new Set())}>
            {isAr ? 'إلغاء' : 'Clear'}
          </button>
        </div>
      ) : null}

      {ctx ? (
        <div className="ctx" style={{ top: Math.min(ctx.y, window.innerHeight - 340), left: Math.min(ctx.x, window.innerWidth - 240) }} onClick={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => { handleNewCard(); setCtx(null); }}>
            <Plus size={14} /> {isAr ? 'بطاقة جديدة' : 'New card'}
            <span className="kbd">N</span>
          </button>
          <button type="button" onClick={() => { void copyAll(); setCtx(null); }}>
            <ClipboardCopy size={14} /> {isAr ? 'نسخ الكل' : 'Copy all'}
          </button>
          <button type="button" onClick={() => { setModal({ kind: 'translateAll' }); setCtx(null); }}>
            <Sparkles size={14} /> {isAr ? 'ترجمة الكل' : 'Translate all'}
          </button>
          <button type="button" onClick={() => { setSelectionMode(true); setCtx(null); }}>
            <SquareCheckBig size={14} /> {isAr ? 'وضع التحديد' : 'Selection mode'}
          </button>
          <hr />
          <button type="button" onClick={() => { setModal({ kind: 'notes', folderId: activeFolderObj?.id }); setCtx(null); }}>
            <FolderOpen size={14} /> {isAr ? 'ملاحظات المجلد' : 'Folder notes'}
          </button>
          <button type="button" onClick={() => { setModal({ kind: 'archive' }); setCtx(null); }}>
            <Archive size={14} /> {isAr ? 'الأرشيف' : 'Archive'}
          </button>
          <button type="button" onClick={() => { setModal({ kind: 'shortcuts' }); setCtx(null); }}>
            <Keyboard size={14} /> {isAr ? 'الاختصارات' : 'Shortcuts'}
          </button>
          <button
            type="button"
            onClick={() => {
              updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
              setCtx(null);
            }}
          >
            {settings.theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            {settings.theme === 'dark' ? (isAr ? 'الوضع الفاتح' : 'Light mode') : isAr ? 'الوضع الداكن' : 'Dark mode'}
          </button>
          <button type="button" onClick={() => { setModal({ kind: 'settings' }); setCtx(null); }}>
            <Settings size={14} /> {isAr ? 'الإعدادات' : 'Settings'}
          </button>
          <hr />
          <button type="button" className="is-danger" onClick={() => { requestDeleteAll(); setCtx(null); }}>
            <Trash2 size={14} /> {isAr ? 'حذف الكل' : 'Delete all'}
          </button>
        </div>
      ) : null}

      {modal?.kind === 'settings' ? <SettingsModal settings={settings} onClose={() => setModal(null)} /> : null}
      {modal?.kind === 'notes' ? (
        <NotesModal folders={folders} folderId={modal.folderId} onClose={() => setModal(null)} />
      ) : null}
      {modal?.kind === 'tech' ? <TechModal onClose={() => setModal(null)} /> : null}
      {modal?.kind === 'shortcuts' ? <ShortcutsModal language={settings.language} onClose={() => setModal(null)} /> : null}
      {modal?.kind === 'archive' ? <ArchiveModal cards={archivedCards} onClose={() => setModal(null)} /> : null}
      {modal?.kind === 'translateAll' ? (
        <TranslateAllModal cards={data.cards} settings={settings} onClose={() => setModal(null)} />
      ) : null}
      {modal?.kind === 'folder' ? (
        <FolderModal
          folder={modal.folder}
          onClose={() => setModal(null)}
          onDone={(id) => {
            setActiveFolder(id);
            setModal(null);
          }}
        />
      ) : null}
      {modal?.kind === 'deleteAll' ? (
        <Modal
          title={isAr ? 'تأكيد الحذف' : 'Confirm delete'}
          subtitle={isAr ? 'الحذف نهائي، لكن فيه زر تراجع بعد الحذف.' : 'You can undo right after.'}
          onClose={() => setModal(null)}
          footer={
            <>
              <button type="button" className="btn btn-sm" onClick={() => setModal(null)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => confirmDeleteAll(modal.cards)}>
                <Trash2 size={14} /> {isAr ? `حذف ${modal.cards.length} بطاقة` : `Delete ${modal.cards.length}`}
              </button>
            </>
          }
        >
          <div style={{ fontSize: 13.5, color: 'var(--text-soft)', lineHeight: 1.9 }}>
            {isAr
              ? `هتحذف ${modal.cards.length} بطاقة من العرض الحالي. تقدر ترجعهم بزرار "تراجع" اللي بيظهر بعد الحذف.`
              : `${modal.cards.length} cards will be deleted from the current view.`}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflow: 'auto' }}>
            {modal.cards.slice(0, 8).map((card) => (
              <div key={card.id} style={{ fontSize: 12, color: 'var(--muted)', display: 'flex', gap: 6 }}>
                <span className="dot" style={{ ['--fc' as string]: colorValue(folderFor(card)?.color) }} />
                {titleOf(card.content)}
              </div>
            ))}
          </div>
        </Modal>
      ) : null}

      <Toasts />
    </div>
  );
}
