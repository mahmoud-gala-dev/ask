import type { Folder, TextCard } from '../types';
import { titleOf } from './text';

export interface BuildOptions {
  cards: TextCard[];
  folder?: Folder;
  includeNotes: boolean;
  techs: string[];
  language: 'ar' | 'en';
  header?: string;
}

function cardBlock(card: TextCard, index: number, lang: 'ar' | 'en'): string {
  const lines: string[] = [];
  lines.push(`### ${index}) ${titleOf(card.content, lang === 'ar' ? 'بطاقة' : 'Card')}`);
  lines.push(card.content.trim());
  if (card.hiddenLink?.trim()) {
    lines.push('');
    lines.push(`> ${lang === 'ar' ? 'رابط مخفي' : 'Hidden link'}: ${card.hiddenLink.trim()}`);
  }
  if (card.attachments?.length) {
    lines.push('');
    lines.push(`> ${lang === 'ar' ? 'مرفقات' : 'Attachments'}:`);
    for (const att of card.attachments) {
      lines.push(`> - ${att.url}${att.note ? ` — ${att.note}` : ''}`);
    }
  }
  if (card.tags?.length) {
    lines.push('');
    lines.push(card.tags.map((t) => `\`#${t}\``).join(' '));
  }
  return lines.join('\n');
}

function notesBlock(folder: Folder | undefined, lang: 'ar' | 'en'): string {
  if (!folder) return '';
  const sections: string[] = [];
  const code = folder.fullCodeNotes ?? [];
  const changes = folder.changesNotes ?? [];
  if (code.length) {
    sections.push(`## ${lang === 'ar' ? 'ملاحظات الكود الكامل' : 'Full code notes'}`);
    code.forEach((n, i) => {
      sections.push(`${i + 1}. ${n.title ? `**${n.title}** — ` : ''}${n.content.trim()}`);
    });
  }
  if (changes.length) {
    sections.push(`## ${lang === 'ar' ? 'ملاحظات التغييرات' : 'Change notes'}`);
    changes.forEach((n, i) => {
      sections.push(`${i + 1}. ${n.title ? `**${n.title}** — ` : ''}${n.content.trim()}`);
    });
  }
  return sections.join('\n\n');
}

export function buildMarkdown(opts: BuildOptions): string {
  const { cards, folder, includeNotes, techs, language, header } = opts;
  const isAr = language === 'ar';
  const date = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());
  const heading = header || folder?.name || (isAr ? 'كل البطاقات' : 'All cards');
  const parts: string[] = [];
  parts.push(`# ${heading}`);
  parts.push(
    `> ${cards.length} ${isAr ? 'بطاقة' : 'cards'} · ${date}`,
  );
  if (techs.length) {
    parts.push(`**${isAr ? 'التقنيات' : 'Tech'}: ${techs.join(' · ')}**`);
  }
  parts.push('');
  parts.push(cards.map((c, i) => cardBlock(c, i + 1, language)).join('\n\n---\n\n'));
  const notes = includeNotes ? notesBlock(folder, language) : '';
  if (notes) {
    parts.push('');
    parts.push('---');
    parts.push('');
    parts.push(notes);
  }
  return parts.join('\n').trim() + '\n';
}

export function plainCopyWithHiddenLink(card: TextCard): string {
  const link = card.hiddenLink?.trim();
  if (!link) return card.content;
  return `${card.content.trimEnd()}\n\n${link}`;
}
