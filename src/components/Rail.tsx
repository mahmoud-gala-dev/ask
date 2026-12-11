import {
  Archive,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Code2,
  FolderOpen,
  Keyboard,
  Languages,
  Moon,
  Plus,
  Puzzle,
  Settings,
  Sparkles,
  StickyNote,
  Sun,
  Trash2,
} from 'lucide-react';
import type { AppSettings } from '../types';

interface Props {
  settings: AppSettings;
  open: boolean;
  onToggle: () => void;
  onAddCard: () => void;
  onCopyAll: () => void;
  onDeleteAll: () => void;
  onOpenNotes: () => void;
  onOpenTech: () => void;
  onOpenSettings: (section?: string) => void;
  onOpenArchive: () => void;
  onOpenShortcuts: () => void;
  onTranslateAll: () => void;
  onQuickFolder: () => void;
  quickFolderName?: string;
}

export function Rail(props: Props) {
  const { settings, open } = props;
  const isAr = settings.language === 'ar';
  const items = [
    { icon: <Plus size={18} />, label: isAr ? 'بطاقة جديدة' : 'New card', onClick: props.onAddCard },
    { icon: <ClipboardCopy size={18} />, label: isAr ? 'نسخ الكل' : 'Copy all', onClick: props.onCopyAll },
    { icon: <Sparkles size={18} />, label: isAr ? 'ترجمة الكل' : 'Translate all', onClick: props.onTranslateAll },
    { icon: <Trash2 size={18} />, label: isAr ? 'حذف الكل' : 'Delete all', onClick: props.onDeleteAll },
  ];
  const tools = [
    { icon: <StickyNote size={18} />, label: isAr ? 'ملاحظات المجلد' : 'Folder notes', onClick: props.onOpenNotes },
    { icon: <Code2 size={18} />, label: isAr ? 'التقنيات المستخدمة' : 'Tech stack', onClick: props.onOpenTech },
    { icon: <Archive size={18} />, label: isAr ? 'الأرشيف' : 'Archive', onClick: props.onOpenArchive },
    { icon: <Keyboard size={18} />, label: isAr ? 'اختصارات لوحة المفاتيح' : 'Shortcuts', onClick: props.onOpenShortcuts },
  ];
  const prefs = [
    {
      icon: settings.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />,
      label: settings.theme === 'dark' ? (isAr ? 'الوضع الفاتح' : 'Light mode') : isAr ? 'الوضع الداكن' : 'Dark mode',
      onClick: () => props.onOpenSettings('theme'),
    },
    {
      icon: <Languages size={18} />,
      label: isAr ? 'English' : 'العربية',
      onClick: () => props.onOpenSettings('language'),
    },
    { icon: <Settings size={18} />, label: isAr ? 'الإعدادات' : 'Settings', onClick: () => props.onOpenSettings() },
  ];

  return (
    <aside className={`rail${open ? ' is-open' : ''}`} aria-label="شريط الإجراءات">
      <div className="rail-brand">
        <span className="brand-mark">A</span>
        {open ? (
          <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
            Ask
            <small style={{ fontSize: 10, color: 'var(--muted)', fontWeight: 500 }}>
              {isAr ? 'مدير النصوص' : 'Prompt manager'}
            </small>
          </span>
        ) : null}
      </div>
      <div className="rail-scroll">
        {items.map((item) => (
          <button key={item.label} type="button" className="rail-btn" title={item.label} onClick={item.onClick}>
            {item.icon}
            <span className="rail-label">{item.label}</span>
          </button>
        ))}
        <div className="rail-sep" />
        {tools.map((item) => (
          <button key={item.label} type="button" className="rail-btn" title={item.label} onClick={item.onClick}>
            {item.icon}
            <span className="rail-label">{item.label}</span>
          </button>
        ))}
        <a
          className="rail-btn"
          href={`${import.meta.env.BASE_URL}extension-prompt`}
          title={isAr ? 'صفحة إضافة كروم' : 'Chrome extension'}
          style={{ textDecoration: 'none' }}
        >
          <Puzzle size={18} />
          <span className="rail-label">{isAr ? 'إضافة كروم' : 'Chrome extension'}</span>
        </a>
        <div className="rail-sep" />
        <button
          type="button"
          className="rail-btn"
          title={isAr ? 'المجلد السريع' : 'Quick folder'}
          onClick={props.onQuickFolder}
        >
          <FolderOpen size={18} />
          <span className="rail-label">
            {isAr ? 'المجلد السريع' : 'Quick folder'}
            {props.quickFolderName ? ` · ${props.quickFolderName}` : ''}
          </span>
        </button>
        <div className="rail-sep" />
        {prefs.map((item) => (
          <button key={item.label} type="button" className="rail-btn" title={item.label} onClick={item.onClick}>
            {item.icon}
            <span className="rail-label">{item.label}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="rail-btn rail-toggle"
        title={open ? 'طي الشريط' : 'توسيع الشريط'}
        onClick={props.onToggle}
      >
        {open ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        <span className="rail-label">{isAr ? 'طي الشريط' : 'Collapse'}</span>
      </button>
    </aside>
  );
}
