import type { RefObject } from 'react';
import { ClipboardCopy, FolderPlus, Plus, Search, Sparkles, SquareCheckBig, X } from 'lucide-react';
import type { AppSettings, Folder } from '../types';
import { colorValue } from '../types';

export function Topbar(props: {
  settings: AppSettings;
  search: string;
  onSearch: (value: string) => void;
  counts: { cards: number; pinned: number; archived: number; folders: number };
  selectionMode: boolean;
  onToggleSelection: () => void;
  onAddCard: () => void;
  onCopyAll: () => void;
  onTranslateAll: () => void;
  searchRef: RefObject<HTMLInputElement>;
}) {
  const isAr = props.settings.language === 'ar';
  return (
    <header className="topbar">
      <div className="topbar-row">
        <div className="topbar-title">
          <h1>
            Ask
            <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 500 }}>
              {isAr ? 'مدير النصوص والبطاقات الذكية' : 'Prompt & snippet manager'}
            </span>
          </h1>
          <p>{isAr ? 'كل برومبتاتك ونصوصك في مكان واحد، على جهازك.' : 'All your prompts in one place, on your device.'}</p>
        </div>
        <div className="search">
          <Search size={15} />
          <input
            ref={props.searchRef}
            value={props.search}
            placeholder={isAr ? 'ابحث في النصوص والتاغات…' : 'Search texts and tags…'}
            onChange={(e) => props.onSearch(e.target.value)}
          />
          {props.search ? (
            <button
              type="button"
              className="icon-btn"
              style={{ width: 24, height: 24 }}
              onClick={() => props.onSearch('')}
              aria-label="مسح البحث"
            >
              <X size={13} />
            </button>
          ) : (
            <span className="kbd">Ctrl K</span>
          )}
        </div>
        <button type="button" className="btn" onClick={props.onToggleSelection} title="وضع التحديد المتعدد">
          <SquareCheckBig size={16} />
          {props.selectionMode ? (isAr ? 'إنهاء التحديد' : 'Done') : isAr ? 'تحديد' : 'Select'}
        </button>
        <button type="button" className="btn btn-ai" onClick={props.onTranslateAll} title="ترجمة كل البطاقات">
          <Sparkles size={16} />
          {isAr ? 'ترجمة الكل' : 'Translate all'}
        </button>
        <button type="button" className="btn" onClick={props.onCopyAll} title="نسخ الكل بصيغة Markdown">
          <ClipboardCopy size={16} />
          {isAr ? 'نسخ الكل' : 'Copy all'}
        </button>
        <button type="button" className="btn btn-primary" onClick={props.onAddCard}>
          <Plus size={17} />
          {isAr ? 'بطاقة جديدة' : 'New card'}
          <span
            className="kbd"
            style={{ background: 'rgba(0,0,0,.14)', borderColor: 'rgba(0,0,0,.2)', color: '#2b1f04' }}
          >
            N
          </span>
        </button>
      </div>
      <div className="topbar-row" style={{ marginTop: 10 }}>
        <div className="stats">
          <span className="stat">
            {isAr ? 'بطاقات' : 'Cards'} <b>{props.counts.cards}</b>
          </span>
          <span className="stat">
            {isAr ? 'مثبتة' : 'Pinned'} <b>{props.counts.pinned}</b>
          </span>
          <span className="stat">
            {isAr ? 'مؤرشفة' : 'Archived'} <b>{props.counts.archived}</b>
          </span>
          <span className="stat">
            {isAr ? 'مجلدات' : 'Folders'} <b>{props.counts.folders}</b>
          </span>
        </div>
      </div>
    </header>
  );
}

export function FolderStrip(props: {
  folders: Folder[];
  active: string;
  counts: Record<string, number>;
  total: number;
  archived: number;
  language: 'ar' | 'en';
  onSelect: (id: string) => void;
  onAddFolder: () => void;
  onEditFolder: (folder: Folder) => void;
}) {
  const isAr = props.language === 'ar';
  return (
    <nav className="folders" aria-label="المجلدات">
      <button
        type="button"
        className={`folder-chip${props.active === 'all' ? ' is-active' : ''}`}
        onClick={() => props.onSelect('all')}
        style={{ ['--fc' as string]: 'var(--accent)' }}
      >
        {isAr ? 'كل البطاقات' : 'All cards'}
        <span className="folder-count">{props.total}</span>
      </button>
      {props.folders.map((folder) => (
        <button
          key={folder.id}
          type="button"
          className={`folder-chip${props.active === folder.id ? ' is-active' : ''}`}
          style={{ ['--fc' as string]: colorValue(folder.color) }}
          onClick={() => props.onSelect(folder.id)}
          onDoubleClick={() => props.onEditFolder(folder)}
          title={`${folder.name} · دبل كليك للتعديل`}
        >
          <span className="dot" style={{ ['--fc' as string]: colorValue(folder.color) }} />
          {folder.name}
          <span className="folder-count">{props.counts[folder.id] ?? 0}</span>
        </button>
      ))}
      <button type="button" className="folder-chip" onClick={props.onAddFolder} title="مجلد جديد">
        <FolderPlus size={14} />
        {isAr ? 'مجلد جديد' : 'New folder'}
      </button>
      <button
        type="button"
        className={`folder-chip${props.active === 'archive' ? ' is-active' : ''}`}
        onClick={() => props.onSelect('archive')}
        style={{ ['--fc' as string]: 'var(--muted)' }}
      >
        {isAr ? 'الأرشيف' : 'Archive'}
        <span className="folder-count">{props.archived}</span>
      </button>
    </nav>
  );
}
