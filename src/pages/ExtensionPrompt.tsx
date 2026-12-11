import { useState } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink, Puzzle } from 'lucide-react';
import { useStore } from '../store';
import { copyText } from '../lib/clipboard';
import { playCopy } from '../lib/audio';
import { Toasts } from '../components/ui';

const APP_URL = 'https://mahmoud-gala-dev.github.io/ask/';

const MANIFEST = `{
  "manifest_version": 3,
  "name": "Ask - حفظ النصوص والبرومبتات",
  "version": "1.0.0",
  "description": "احفظ أي نص من أي صفحة في تطبيق Ask بضغطة واحدة.",
  "permissions": ["contextMenus", "storage", "activeTab", "scripting"],
  "host_permissions": ["<all_urls>"],
  "background": { "service_worker": "background.js" },
  "action": { "default_popup": "popup.html", "default_title": "Ask" },
  "icons": { "128": "icon.png" },
  "commands": {
    "save-selection": {
      "suggested_key": { "default": "Alt+Shift+S" },
      "description": "احفظ النص المحدد في Ask"
    }
  }
}`;

const BACKGROUND = `const APP_URL = '${APP_URL}';

function encodePayload(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  bytes.forEach(function (b) { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
}

function openInApp(text) {
  const clean = String(text || '').trim();
  if (!clean) return;
  const url = APP_URL + '#/import?d=' + encodePayload({ v: 1, content: clean });
  chrome.tabs.create({ url: url });
}

chrome.runtime.onInstalled.addListener(function () {
  chrome.contextMenus.create({
    id: 'ask-save-selection',
    title: 'احفظ في Ask',
    contexts: ['selection']
  });
});

chrome.contextMenus.onClicked.addListener(function (info) {
  if (info.menuItemId === 'ask-save-selection' && info.selectionText) {
    openInApp(info.selectionText);
  }
});

chrome.commands.onCommand.addListener(function (command) {
  if (command !== 'save-selection') return;
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    const tab = tabs[0];
    if (!tab || !tab.id) return;
    chrome.scripting.executeScript(
      { target: { tabId: tab.id }, func: function () { return String(window.getSelection()); } },
      function (results) {
        if (results && results[0] && results[0].result) openInApp(results[0].result);
      }
    );
  });
});`;

const CONTENT = `chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (message && message.type === 'ask-read-selection') {
    sendResponse({ text: String(window.getSelection()) });
  }
  return true;
});`;

const POPUP_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <style>
      body { margin: 0; width: 320px; font-family: system-ui, sans-serif; background: #0e1520; color: #e9eff8; padding: 14px; }
      h1 { font-size: 15px; margin: 0 0 8px; }
      textarea { width: 100%; box-sizing: border-box; height: 120px; resize: vertical; border-radius: 10px;
        border: 1px solid #2a3644; background: #0a1018; color: #e9eff8; padding: 8px; font-size: 13px; }
      .row { display: flex; gap: 6px; margin-top: 8px; }
      button { flex: 1; border: 0; border-radius: 9px; padding: 9px; font-size: 13px; cursor: pointer; }
      .primary { background: #f0b429; color: #1a1204; font-weight: 700; }
      .ghost { background: #18232f; color: #c3cfdf; }
      small { color: #8fa1b8; display: block; margin-top: 8px; line-height: 1.6; }
    </style>
  </head>
  <body>
    <h1>Ask · حفظ نص</h1>
    <textarea id="text" placeholder="الصق النص هنا أو اسحب التحديد من الصفحة"></textarea>
    <div class="row">
      <button class="ghost" id="fill">من الصفحة</button>
      <button class="primary" id="save">حفظ في Ask</button>
    </div>
    <small>Alt+Shift+S يحفظ التحديد فورًا، وكليك يمين ← «احفظ في Ask» كمان.</small>
    <script src="popup.js"></script>
  </body>
</html>`;

const POPUP_JS = `const APP_URL = '${APP_URL}';

function encodePayload(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  bytes.forEach(function (b) { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
}

function openInApp(text) {
  const clean = String(text || '').trim();
  if (!clean) return;
  chrome.tabs.create({ url: APP_URL + '#/import?d=' + encodePayload({ v: 1, content: clean }) });
  window.close();
}

document.getElementById('save').addEventListener('click', function () {
  openInApp(document.getElementById('text').value);
});

document.getElementById('fill').addEventListener('click', function () {
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    const tab = tabs[0];
    if (!tab || !tab.id) return;
    chrome.scripting.executeScript(
      { target: { tabId: tab.id }, func: function () { return String(window.getSelection()); } },
      function (results) {
        const text = results && results[0] ? String(results[0].result || '') : '';
        if (text) document.getElementById('text').value = text;
      }
    );
  });
});

chrome.storage.local.get('lastText', function (data) {
  if (data && data.lastText) document.getElementById('text').value = data.lastText;
});`;

const FILES: Array<{ name: string; code: string; hint: string }> = [
  { name: 'manifest.json', code: MANIFEST, hint: 'ملف الإعدادات الأساسي، فيه الصلاحيات والاختصار.' },
  { name: 'background.js', code: BACKGROUND, hint: 'يضيف بند «احفظ في Ask» في كليك يمين ويفتح البطاقة جوه التطبيق.' },
  { name: 'content.js', code: CONTENT, hint: 'يقرأ النص المحدد من الصفحة.' },
  { name: 'popup.html', code: POPUP_HTML, hint: 'نافذة صغيرة من أيقونة الإضافة.' },
  { name: 'popup.js', code: POPUP_JS, hint: 'منطق النافذة: حفظ النص أو سحبه من الصفحة.' },
];

export function ExtensionPrompt() {
  const { pushToast, data } = useStore();
  const isAr = data.settings.language === 'ar';
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (name: string, code: string) => {
    if (await copyText(code)) {
      playCopy();
      setCopied(name);
      pushToast(isAr ? `اتنسخ ${name}` : `${name} copied`);
      window.setTimeout(() => setCopied(null), 1600);
    } else {
      pushToast(isAr ? 'تعذر النسخ' : 'Copy failed', 'err');
    }
  };

  const copyAll = async () => {
    const bundle = FILES.map((file) => `/* ===== ${file.name} ===== */\n${file.code}`).join('\n\n');
    if (await copyText(bundle)) {
      playCopy();
      pushToast(isAr ? 'اتنسخت كل الملفات' : 'All files copied');
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <a className="pill-link" href={import.meta.env.BASE_URL}>
          <ArrowLeft size={14} /> {isAr ? 'رجوع للتطبيق' : 'Back to the app'}
        </a>
        <h1>
          <Puzzle size={24} style={{ verticalAlign: 'middle', marginInlineEnd: 8 }} />
          {isAr ? 'إضافة Ask لمتصفح كروم' : 'Ask Chrome extension'}
        </h1>
        <p>
          {isAr
            ? 'الإضافة دي بتخليك تحفظ أي نص أو برومبت من أي صفحة في Ask بضغطة واحدة، من كليك يمين أو باختصار Alt+Shift+S، والنص بيوصل جاهز كبطاقة جديدة.'
            : 'Save any selected text from any page into Ask as a new card.'}
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => void copyAll()}>
            <Copy size={16} /> {isAr ? 'نسخ كل الملفات' : 'Copy all files'}
          </button>
          <a className="btn" href={import.meta.env.BASE_URL}>
            <ExternalLink size={16} /> {isAr ? 'افتح التطبيق' : 'Open the app'}
          </a>
        </div>
      </div>

      <div className="steps">
        <div className="step">
          {isAr
            ? 'اعمل فولدر جديد على جهازك باسم ask-extension، وانسخ فيه الملفات الخمسة اللي تحت بنفس الأسماء بالظبط.'
            : 'Create a folder named ask-extension and put the five files below in it.'}
        </div>
        <div className="step">
          {isAr
            ? 'افتح chrome://extensions من المتصفح، وشغّل «وضع المطور» (Developer mode) من أعلى اليمين.'
            : 'Open chrome://extensions and turn on Developer mode.'}
        </div>
        <div className="step">
          {isAr
            ? 'اضغط «تحميل غير مضغوط» (Load unpacked) واختار الفولدر. الإضافة هتظهر في الشريط.'
            : 'Click Load unpacked and pick the folder.'}
        </div>
        <div className="step">
          {isAr
            ? 'حدد أي نص في أي صفحة، واضغط كليك يمين ← «احفظ في Ask» أو Alt+Shift+S. التطبيق هيفتح وفيه بطاقة جديدة بالنص.'
            : 'Select text, right click and choose "احفظ في Ask", or press Alt+Shift+S.'}
        </div>
      </div>

      <div className="hint" style={{ fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.9 }}>
        {isAr
          ? 'الإضافة بتبعت النص في رابط التطبيق نفسه (#/import)، يعني مفيش سيرفر ولا حساب، والنص بيتحفظ في متصفحك بس. لو غيّرت رابط النشر، عدّل المتغير APP_URL في background.js وpopup.js.'
          : 'The extension passes the text in the app URL hash. No server involved.'}
      </div>

      {FILES.map((file) => (
        <div key={file.name} className="code-file">
          <div className="code-file-head">
            <span>{file.name}</span>
            <span style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 400 }}>{file.hint}</span>
            <button type="button" className="icon-btn" title={`نسخ ${file.name}`} onClick={() => void copy(file.name, file.code)}>
              {copied === file.name ? <Check size={15} /> : <Copy size={15} />}
            </button>
          </div>
          <pre className="code">{file.code}</pre>
        </div>
      ))}

      <div className="hint" style={{ fontSize: 12, color: 'var(--muted)' }}>
        {isAr
          ? 'ملحوظة: كروم بيطلب ملف icon.png مقاس 128 بكسل. لو مش موجود، امسح سطر "icons" من manifest.json وهيشتغل عادي.'
          : 'Chrome expects an icon.png; remove the "icons" line if you skip it.'}
      </div>
      <Toasts />
    </div>
  );
}
