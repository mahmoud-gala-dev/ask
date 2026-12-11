export interface TextCard {
  id: string;
  content: string;
  folderId?: string;
  tags?: string[];
  hiddenLink?: string;
  attachments?: { url: string; note?: string }[];
  direction?: 'rtl' | 'ltr';
  isArchived?: boolean;
  isPinned?: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  height?: number;
  fontSize?: number;
}

export interface NoteItem {
  id: string;
  title?: string;
  content: string;
}

export type NoteKind = 'code' | 'changes';

export interface Folder {
  id: string;
  name: string;
  color: string;
  fullCodeNotes?: NoteItem[];
  changesNotes?: NoteItem[];
  placeholder?: string;
  isPinned?: boolean;
  order: number;
}

export interface SavedText {
  id: string;
  title: string;
  content: string;
  category: string;
}

export type AiProvider = 'auto' | 'gemini' | 'openrouter' | 'openai' | 'free';

export interface AiSettings {
  provider: AiProvider;
  geminiKey: string;
  openrouterKey: string;
  openrouterModel: string;
  openaiKey: string;
  openaiBase: string;
  openaiModel: string;
}

export interface AppSettings {
  fontSize: number;
  textareaHeight: number;
  cardMaxWidth: number;
  theme: 'dark' | 'light';
  language: 'ar' | 'en';
  voiceLanguage: 'ar-SA' | 'en-US' | 'both';
  quickFolderId?: string;
  soundEnabled: boolean;
  volume: number;
  ai: AiSettings;
}

export interface AppData {
  version: number;
  cards: TextCard[];
  folders: Folder[];
  savedTexts: SavedText[];
  settings: AppSettings;
  techs: string[];
}

export const FOLDER_COLORS = [
  { id: 'emerald', label: 'زمردي', value: '#34d399' },
  { id: 'blue', label: 'أزرق', value: '#60a5fa' },
  { id: 'amber', label: 'عنبري', value: '#fbbf24' },
  { id: 'violet', label: 'بنفسجي', value: '#a78bfa' },
  { id: 'cyan', label: 'سماوي', value: '#22d3ee' },
  { id: 'red', label: 'أحمر', value: '#f87171' },
  { id: 'rose', label: 'وردي', value: '#fb7185' },
  { id: 'lime', label: 'ليموني', value: '#a3e635' },
] as const;

export function colorValue(id?: string): string {
  return FOLDER_COLORS.find((c) => c.id === id)?.value ?? '#8b9bb4';
}
