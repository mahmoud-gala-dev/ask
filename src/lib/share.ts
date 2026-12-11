import type { TextCard } from '../types';

export interface SharePayload {
  v: 1;
  content: string;
  hiddenLink?: string;
  tags?: string[];
  direction?: 'rtl' | 'ltr';
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function encodeShare(payload: SharePayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return toBase64Url(bytes);
}

export function decodeShare(value: string): SharePayload | null {
  try {
    const json = new TextDecoder().decode(fromBase64Url(value));
    const parsed = JSON.parse(json) as SharePayload;
    if (parsed && parsed.v === 1 && typeof parsed.content === 'string') return parsed;
    return null;
  } catch {
    return null;
  }
}

export function shareUrlFor(card: TextCard, base: string): string {
  const payload: SharePayload = {
    v: 1,
    content: card.content,
    hiddenLink: card.hiddenLink,
    tags: card.tags,
    direction: card.direction,
  };
  const encoded = encodeShare(payload);
  const root = base.replace(/\/+$/, '');
  return `${root}/#/import?d=${encoded}`;
}
