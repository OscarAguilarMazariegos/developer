const TEXT_EXT_RE = /\.(txt|md|json|js|jsx|ts|tsx|mjs|cjs|html|htm|css|scss|sql|pls|plb|pks|pkb|xml|csv|yml|yaml|env|log|cs|py|java|sh)$/i;

export async function readFilesAsAttachments(fileList) {
  const files = Array.from(fileList || []);
  const results = [];

  for (const file of files) {
    const mime = file.type || '';
    const name = file.name || 'archivo';

    if (mime.startsWith('image/') || mime === 'application/pdf') {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error(`No se pudo leer ${name}`));
        reader.readAsDataURL(file);
      });
      const commaIdx = dataUrl.indexOf(',');
      const dataBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      results.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name,
        mimeType: mime,
        dataBase64,
        previewUrl: mime.startsWith('image/') ? dataUrl : null,
      });
    } else if (mime.startsWith('text/') || TEXT_EXT_RE.test(name) || file.size <= 512 * 1024) {
      const textContent = await file.text();
      results.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name,
        mimeType: mime || 'text/plain',
        textContent,
      });
    } else {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error(`No se pudo leer ${name}`));
        reader.readAsDataURL(file);
      });
      const commaIdx = dataUrl.indexOf(',');
      results.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name,
        mimeType: mime || 'application/octet-stream',
        dataBase64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '',
      });
    }
  }
  return results;
}

export function formatResponseToHtml(rawText) {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const formatInline = (s) =>
    esc(s)
      .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-slate-800/80 text-sky-300 font-mono text-[11px]">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-slate-100">$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em class="italic">$1</em>');

  const lines = String(rawText || '').split('\n');
  const out = [];
  let inList = false;
  let listType = 'ul';
  let inCode = false;
  let codeLines = [];

  const closeList = () => {
    if (inList) {
      out.push(`</${listType}>`);
      inList = false;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        out.push(`<pre class="my-2 p-2.5 rounded-lg border border-slate-800 bg-slate-950 text-[11px] font-mono text-sky-200 overflow-x-auto">${esc(codeLines.join('\n'))}</pre>`);
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    if (!trimmed) {
      closeList();
      continue;
    }
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      closeList();
      out.push(`<h4 class="font-bold text-sky-300 text-xs mt-2.5 mb-1">${formatInline(hMatch[2])}</h4>`);
      continue;
    }
    const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      if (!inList || listType !== 'ul') {
        closeList();
        listType = 'ul';
        inList = true;
        out.push('<ul class="list-disc pl-4 space-y-1 my-1">');
      }
      out.push(`<li>${formatInline(ulMatch[1])}</li>`);
      continue;
    }
    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (!inList || listType !== 'ol') {
        closeList();
        listType = 'ol';
        inList = true;
        out.push('<ol class="list-decimal pl-4 space-y-1 my-1">');
      }
      out.push(`<li>${formatInline(olMatch[1])}</li>`);
      continue;
    }
    closeList();
    out.push(`<p class="mb-1.5 leading-relaxed">${formatInline(trimmed)}</p>`);
  }
  closeList();
  if (inCode && codeLines.length) {
    out.push(`<pre class="my-2 p-2.5 rounded-lg border border-slate-800 bg-slate-950 text-[11px] font-mono text-sky-200 overflow-x-auto">${esc(codeLines.join('\n'))}</pre>`);
  }
  return out.join('');
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(rawText, { onStart, onEnd } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const clean = String(rawText || '')
    .replace(/```[\s\S]*?```/g, ' bloque de código ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;/g, ' ')
    .replace(/[`*_#>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return false;

  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'es-GT';
  utter.rate = 1.03;
  utter.onstart = () => onStart?.();
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
  return true;
}

export function isSpeechRecognitionSupported() {
  return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function startVoiceDictation({ onResult, onAutoSend, onEnd, onError, silenceMs = 2000 } = {}) {
  if (!isSpeechRecognitionSupported()) {
    onError?.('Tu navegador no soporta dictado por voz (SpeechRecognition).');
    return null;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new SR();
  rec.lang = 'es-GT';
  rec.continuous = true;
  rec.interimResults = true;

  let silenceTimer = null;
  let latestTranscript = '';
  let stoppedManually = false;

  const clearSilenceTimer = () => {
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
  };

  const resetSilenceTimer = () => {
    clearSilenceTimer();
    silenceTimer = setTimeout(() => {
      if (stoppedManually) return;
      stoppedManually = true;
      try {
        rec.stop();
      } catch {
        // ignore
      }
      if (latestTranscript.trim()) {
        onAutoSend?.(latestTranscript.trim());
      }
    }, silenceMs);
  };

  rec.onresult = (ev) => {
    const transcript = Array.from(ev.results || [])
      .map((r) => r[0]?.transcript || '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (transcript) {
      latestTranscript = transcript;
      onResult?.(transcript);
      resetSilenceTimer();
    }
  };

  rec.onerror = (ev) => {
    clearSilenceTimer();
    if (ev?.error && ev.error !== 'aborted') {
      onError?.(`Error de micrófono: ${ev.error}`);
    }
    onEnd?.();
  };

  rec.onend = () => {
    clearSilenceTimer();
    onEnd?.();
  };

  const origStop = rec.stop.bind(rec);
  rec.stop = () => {
    stoppedManually = true;
    clearSilenceTimer();
    return origStop();
  };

  rec.start();
  return rec;
}
