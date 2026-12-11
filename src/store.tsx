import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { AppData, AppSettings, Folder, NoteItem, NoteKind, SavedText, TextCard } from './types';
import { nowIso, uid } from './lib/text';
import { configureAudio } from './lib/audio';

const STORAGE_KEY = 'ask.data.v1';

export function defaultSettings(): AppSettings {
  return {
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
      openrouterModel: 'meta-llama/llama-3.3-70b-instruct:free',
      openaiKey: '',
      openaiBase: 'https://api.openai.com/v1',
      openaiModel: 'gpt-4o-mini',
    },
  };
}

export function defaultData(): AppData {
  const now = nowIso();
  const designFolder: Folder = { id: 'f_design', name: 'برومبتات التصميم', color: 'emerald', order: 0, fullCodeNotes: [], changesNotes: [] };
  const codeFolder: Folder = { id: 'f_code', name: 'كود ومراجعة', color: 'blue', order: 1, fullCodeNotes: [], changesNotes: [] };
  const textFolder: Folder = { id: 'f_text', name: 'نصوص عربية', color: 'amber', order: 2, fullCodeNotes: [], changesNotes: [] };
  const cards: TextCard[] = [
    {
      id: 'c_seed_1',
      content:
        'راجع الكود التالي كمهندس برمجيات أول: اذكر الأخطاء المحتملة، الحالات الحدية، وتحسينات الأداء. ابدأ بالأهم، واذكر الملف والسطر لكل ملاحظة.',
      folderId: 'f_code',
      tags: ['مراجعة', 'كود'],
      direction: 'rtl',
      order: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'c_seed_2',
      content:
        'حسّن هذه الواجهة لتكون أوضح وأسرع: قلّل العناصر الزائدة، وحّد المسافات، واجعل التسلسل البصري واضحًا. اقترح ثلاث تحسينات مرتبة حسب الأثر، واشرح سبب كل واحدة في سطر.',
      folderId: 'f_design',
      tags: ['واجهات', 'تجربة المستخدم'],
      direction: 'rtl',
      order: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'c_seed_3',
      content:
        'Write a short product brief: what it does, who it is for, and the one problem it solves. Keep it under 120 words and avoid marketing language.',
      folderId: 'f_text',
      tags: ['إنجليزي', 'كتابة'],
      hiddenLink: 'https://example.com/brief-template',
      direction: 'ltr',
      order: 2,
      createdAt: now,
      updatedAt: now,
    },
  ];
  return {
    version: 1,
    cards,
    folders: [designFolder, codeFolder, textFolder],
    savedTexts: [],
    settings: defaultSettings(),
    techs: ['React', 'TypeScript'],
  };
}

function sanitizeCard(raw: Partial<TextCard>, index: number): TextCard {
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid('c'),
    content: typeof raw.content === 'string' ? raw.content : '',
    folderId: typeof raw.folderId === 'string' ? raw.folderId : undefined,
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string') : [],
    hiddenLink: typeof raw.hiddenLink === 'string' ? raw.hiddenLink : undefined,
    attachments: Array.isArray(raw.attachments)
      ? raw.attachments.filter((a) => a && typeof a.url === 'string')
      : [],
    direction: raw.direction === 'ltr' ? 'ltr' : raw.direction === 'rtl' ? 'rtl' : undefined,
    isArchived: Boolean(raw.isArchived),
    isPinned: Boolean(raw.isPinned),
    order: typeof raw.order === 'number' ? raw.order : index,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso(),
    height: typeof raw.height === 'number' ? raw.height : undefined,
    fontSize: typeof raw.fontSize === 'number' ? raw.fontSize : undefined,
  };
}

export function sanitizeData(input: unknown): AppData {
  const base = defaultData();
  if (!input || typeof input !== 'object') return base;
  const raw = input as Partial<AppData>;
  const folders: Folder[] = Array.isArray(raw.folders)
    ? raw.folders
        .filter((f) => f && typeof f.name === 'string')
        .map((f, i) => ({
          id: typeof f.id === 'string' && f.id ? f.id : uid('f'),
          name: f.name,
          color: typeof f.color === 'string' ? f.color : 'emerald',
          order: typeof f.order === 'number' ? f.order : i,
          isPinned: Boolean(f.isPinned),
          placeholder: typeof f.placeholder === 'string' ? f.placeholder : undefined,
          fullCodeNotes: Array.isArray(f.fullCodeNotes) ? (f.fullCodeNotes as NoteItem[]) : [],
          changesNotes: Array.isArray(f.changesNotes) ? (f.changesNotes as NoteItem[]) : [],
        }))
    : base.folders;
  const cards: TextCard[] = Array.isArray(raw.cards) ? raw.cards.map((c, i) => sanitizeCard(c, i)) : [];
  const settings: AppSettings = {
    ...base.settings,
    ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
    ai: {
      ...base.settings.ai,
      ...(raw.settings?.ai && typeof raw.settings.ai === 'object' ? raw.settings.ai : {}),
    },
  };
  const savedTexts: SavedText[] = Array.isArray(raw.savedTexts)
    ? raw.savedTexts.filter((s) => s && typeof s.content === 'string')
    : [];
  return {
    version: 1,
    cards,
    folders,
    savedTexts,
    settings,
    techs: Array.isArray(raw.techs) ? raw.techs.filter((t) => typeof t === 'string') : base.techs,
  };
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    return sanitizeData(JSON.parse(raw));
  } catch {
    return defaultData();
  }
}

export type ToastKind = 'ok' | 'err' | 'info';
export interface Toast {
  id: string;
  message: string;
  kind: ToastKind;
  action?: { label: string; onClick: () => void };
}

interface Store {
  data: AppData;
  toasts: Toast[];
  pushToast: (message: string, kind?: ToastKind, action?: Toast['action']) => void;
  dismissToast: (id: string) => void;
  addCard: (folderId?: string, content?: string) => string;
  updateCard: (id: string, patch: Partial<TextCard>) => void;
  deleteCard: (id: string) => void;
  duplicateCard: (id: string) => string;
  bulkDelete: (ids: string[]) => void;
  restoreCards: (cards: TextCard[]) => void;
  bulkMove: (ids: string[], folderId?: string) => void;
  reorderCards: (fromId: string, toId: string) => void;
  addFolder: (name: string, color: string) => string;
  updateFolder: (id: string, patch: Partial<Folder>) => void;
  deleteFolder: (id: string) => void;
  addNote: (folderId: string, kind: NoteKind, note?: Partial<NoteItem>) => void;
  updateNote: (folderId: string, kind: NoteKind, noteId: string, patch: Partial<NoteItem>) => void;
  deleteNote: (folderId: string, kind: NoteKind, noteId: string) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  addSavedText: (title: string, content: string, category: string) => void;
  deleteSavedText: (id: string) => void;
  setTechs: (techs: string[]) => void;
  replaceData: (data: AppData) => void;
}

const StoreContext = createContext<Store | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => (typeof window === 'undefined' ? defaultData() : loadData()));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    configureAudio({ enabled: data.settings.soundEnabled, volume: data.settings.volume });
  }, [data.settings.soundEnabled, data.settings.volume]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch {
        /* storage full or blocked */
      }
    }, 200);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [data]);

  const pushToast = useCallback((message: string, kind: ToastKind = 'ok', action?: Toast['action']) => {
    const id = uid('t');
    setToasts((prev) => [...prev.slice(-2), { id, message, kind, action }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addCard = useCallback((folderId?: string, content = '') => {
    const id = uid('c');
    setData((prev) => {
      const maxOrder = prev.cards.reduce((m, c) => Math.max(m, c.order), -1);
      const card: TextCard = {
        id,
        content,
        folderId,
        tags: [],
        direction: undefined,
        order: maxOrder + 1,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      return { ...prev, cards: [...prev.cards, card] };
    });
    return id;
  }, []);

  const updateCard = useCallback((id: string, patch: Partial<TextCard>) => {
    setData((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: nowIso() } : c)),
    }));
  }, []);

  const deleteCard = useCallback((id: string) => {
    setData((prev) => ({ ...prev, cards: prev.cards.filter((c) => c.id !== id) }));
  }, []);

  const duplicateCard = useCallback(
    (id: string) => {
      const newId = uid('c');
      setData((prev) => {
        const source = prev.cards.find((c) => c.id === id);
        if (!source) return prev;
        const maxOrder = prev.cards.reduce((m, c) => Math.max(m, c.order), -1);
        const copy: TextCard = {
          ...source,
          id: newId,
          order: maxOrder + 1,
          isPinned: false,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        return { ...prev, cards: [...prev.cards, copy] };
      });
      return newId;
    },
    [],
  );

  const bulkDelete = useCallback((ids: string[]) => {
    const set = new Set(ids);
    setData((prev) => ({ ...prev, cards: prev.cards.filter((c) => !set.has(c.id)) }));
  }, []);

  const restoreCards = useCallback((cards: TextCard[]) => {
    setData((prev) => {
      const existing = new Set(prev.cards.map((c) => c.id));
      const maxOrder = prev.cards.reduce((m, c) => Math.max(m, c.order), -1);
      const restored = cards
        .filter((c) => !existing.has(c.id))
        .map((c, i) => ({ ...c, order: maxOrder + 1 + i }));
      return { ...prev, cards: [...prev.cards, ...restored] };
    });
  }, []);

  const bulkMove = useCallback((ids: string[], folderId?: string) => {
    const set = new Set(ids);
    setData((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (set.has(c.id) ? { ...c, folderId, updatedAt: nowIso() } : c)),
    }));
  }, []);

  const reorderCards = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return;
    setData((prev) => {
      const list = [...prev.cards].sort((a, b) => a.order - b.order);
      const from = list.findIndex((c) => c.id === fromId);
      const to = list.findIndex((c) => c.id === toId);
      if (from < 0 || to < 0) return prev;
      const [moved] = list.splice(from, 1);
      list.splice(to, 0, moved);
      const orderMap = new Map(list.map((c, i) => [c.id, i]));
      return { ...prev, cards: prev.cards.map((c) => ({ ...c, order: orderMap.get(c.id) ?? c.order })) };
    });
  }, []);

  const addFolder = useCallback((name: string, color: string) => {
    const id = uid('f');
    setData((prev) => ({
      ...prev,
      folders: [
        ...prev.folders,
        { id, name, color, order: prev.folders.length, fullCodeNotes: [], changesNotes: [] },
      ],
    }));
    return id;
  }, []);

  const updateFolder = useCallback((id: string, patch: Partial<Folder>) => {
    setData((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  }, []);

  const deleteFolder = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      folders: prev.folders.filter((f) => f.id !== id),
      cards: prev.cards.map((c) => (c.folderId === id ? { ...c, folderId: undefined } : c)),
      settings: prev.settings.quickFolderId === id ? { ...prev.settings, quickFolderId: undefined } : prev.settings,
    }));
  }, []);

  const addNote = useCallback((folderId: string, kind: NoteKind, note?: Partial<NoteItem>) => {
    const item: NoteItem = {
      id: uid('n'),
      title: note?.title ?? '',
      content: note?.content ?? '',
    };
    setData((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => {
        if (f.id !== folderId) return f;
        if (kind === 'code') return { ...f, fullCodeNotes: [...(f.fullCodeNotes ?? []), item] };
        return { ...f, changesNotes: [...(f.changesNotes ?? []), item] };
      }),
    }));
  }, []);

  const updateNote = useCallback(
    (folderId: string, kind: NoteKind, noteId: string, patch: Partial<NoteItem>) => {
      setData((prev) => ({
        ...prev,
        folders: prev.folders.map((f) => {
          if (f.id !== folderId) return f;
          const key = kind === 'code' ? 'fullCodeNotes' : 'changesNotes';
          const list = (f[key] ?? []).map((n) => (n.id === noteId ? { ...n, ...patch } : n));
          return { ...f, [key]: list };
        }),
      }));
    },
    [],
  );

  const deleteNote = useCallback((folderId: string, kind: NoteKind, noteId: string) => {
    setData((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => {
        if (f.id !== folderId) return f;
        const key = kind === 'code' ? 'fullCodeNotes' : 'changesNotes';
        return { ...f, [key]: (f[key] ?? []).filter((n) => n.id !== noteId) };
      }),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const addSavedText = useCallback((title: string, content: string, category: string) => {
    setData((prev) => ({
      ...prev,
      savedTexts: [{ id: uid('s'), title, content, category }, ...prev.savedTexts].slice(0, 300),
    }));
  }, []);

  const deleteSavedText = useCallback((id: string) => {
    setData((prev) => ({ ...prev, savedTexts: prev.savedTexts.filter((s) => s.id !== id) }));
  }, []);

  const setTechs = useCallback((techs: string[]) => {
    setData((prev) => ({ ...prev, techs }));
  }, []);

  const replaceData = useCallback((next: AppData) => {
    setData(sanitizeData(next));
  }, []);

  const value = useMemo<Store>(
    () => ({
      data,
      toasts,
      pushToast,
      dismissToast,
      addCard,
      updateCard,
      deleteCard,
      duplicateCard,
      bulkDelete,
      restoreCards,
      bulkMove,
      reorderCards,
      addFolder,
      updateFolder,
      deleteFolder,
      addNote,
      updateNote,
      deleteNote,
      updateSettings,
      addSavedText,
      deleteSavedText,
      setTechs,
      replaceData,
    }),
    [
      data,
      toasts,
      pushToast,
      dismissToast,
      addCard,
      updateCard,
      deleteCard,
      duplicateCard,
      bulkDelete,
      restoreCards,
      bulkMove,
      reorderCards,
      addFolder,
      updateFolder,
      deleteFolder,
      addNote,
      updateNote,
      deleteNote,
      updateSettings,
      addSavedText,
      deleteSavedText,
      setTechs,
      replaceData,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside AppProvider');
  return ctx;
}
