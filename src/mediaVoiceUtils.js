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

export function stopSpeaking() {
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(rawText, { onStart, onEnd } = {}) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return false;
  window.speechSynthesis.cancel();
  const clean = String(rawText || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return false;

  const utter = new SpeechSynthesisUtterance(clean.slice(0, 3500));
  const voices = window.speechSynthesis.getVoices() || [];
  const esVoices = voices.filter((v) => /^es[-_]/i.test(v.lang));
  const preferredVoice =
    esVoices.find((v) => /ver[oó]nica/i.test(v.name)) ||
    esVoices.find((v) => /m[oó]nica/i.test(v.name)) ||
    esVoices.find((v) => /paulina|luciana|marisol/i.test(v.name)) ||
    esVoices[0] ||
    voices[0];
  if (preferredVoice) utter.voice = preferredVoice;
  utter.lang = preferredVoice?.lang || 'es-ES';
  utter.rate = 1.05;
  utter.onstart = () => onStart?.();
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
  return true;
}

export function isSpeechRecognitionSupported() {
  return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function startVoiceDictation({ onResult, onEnd, onError } = {}) {
  if (!isSpeechRecognitionSupported()) {
    onError?.('Tu navegador no soporta dictado por voz (SpeechRecognition).');
    return null;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new SR();
  rec.lang = 'es-GT';
  rec.continuous = false;
  rec.interimResults = false;
  rec.onresult = (ev) => {
    const transcript = Array.from(ev.results || [])
      .map((r) => r[0]?.transcript || '')
      .join(' ')
      .trim();
    if (transcript) onResult?.(transcript);
  };
  rec.onerror = (ev) => {
    onError?.(ev?.error ? `Error de micrófono: ${ev.error}` : 'Error de micrófono');
    onEnd?.();
  };
  rec.onend = () => onEnd?.();
  rec.start();
  return rec;
}
