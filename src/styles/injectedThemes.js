import { INJECTED_GLASS_CSS } from './injectedGlassTheme';

function buildInjectedSkinCss(cfg) {
  const isLight = Boolean(cfg.isLight);
  const textOverrideBlock = isLight
    ? `
  body.atlas-skin label,
  body.atlas-skin span,
  body.atlas-skin h1,
  body.atlas-skin h2,
  body.atlas-skin h3 {
    color: ${cfg.text};
  }`
    : `
  body.atlas-skin [class*="text-slate-9"],
  body.atlas-skin [class*="text-slate-8"],
  body.atlas-skin [class*="text-slate-7"],
  body.atlas-skin [class*="text-slate-6"],
  body.atlas-skin [class*="text-gray-9"],
  body.atlas-skin [class*="text-gray-8"],
  body.atlas-skin [class*="text-gray-7"],
  body.atlas-skin [class*="text-black"],
  body.atlas-skin label,
  body.atlas-skin span {
    color: ${cfg.text} !important;
  }`;

  return `
  html, body.atlas-skin {
    background-color: ${cfg.bg} !important;
    background-image: ${cfg.bgImage || 'none'} !important;
    ${cfg.bgSize ? `background-size: ${cfg.bgSize} !important;` : ''}
    background-attachment: fixed !important;
    color: ${cfg.text} !important;
    font-family: ${cfg.font} !important;
  }

  body.atlas-skin #root,
  body.atlas-skin #root > div {
    background: transparent !important;
    color: ${cfg.text} !important;
  }

  body.atlas-skin div[class*="bg-white"],
  body.atlas-skin div[class*="bg-slate-"],
  body.atlas-skin div[class*="bg-gray-"],
  body.atlas-skin div[class*="bg-[#"],
  body.atlas-skin section[class*="bg-"],
  body.atlas-skin aside[class*="bg-"],
  body.atlas-skin header[class*="bg-"],
  body.atlas-skin nav[class*="bg-"],
  body.atlas-skin footer[class*="bg-"] {
    background: ${cfg.surface} !important;
    backdrop-filter: blur(${cfg.blur || '0px'}) !important;
    -webkit-backdrop-filter: blur(${cfg.blur || '0px'}) !important;
    border-color: ${cfg.border} !important;
    color: ${cfg.text} !important;
    box-shadow: ${cfg.shadow} !important;
  }

  body.atlas-skin [class*="border-slate-"],
  body.atlas-skin [class*="border-gray-"],
  body.atlas-skin [class*="border-[#"] {
    border-color: ${cfg.border} !important;
  }

  body.atlas-skin [class*="rounded-lg"],
  body.atlas-skin [class*="rounded-xl"],
  body.atlas-skin [class*="rounded-2xl"] {
    border-radius: ${cfg.radius} !important;
  }
  ${textOverrideBlock}

  body.atlas-skin table,
  body.atlas-skin thead,
  body.atlas-skin tbody,
  body.atlas-skin tfoot {
    background: transparent !important;
    border-color: ${cfg.border} !important;
  }

  body.atlas-skin thead tr,
  body.atlas-skin thead th {
    background: ${cfg.tableHeadBg} !important;
    color: ${cfg.tableHeadText} !important;
    border-color: ${cfg.border} !important;
  }

  body.atlas-skin tbody tr,
  body.atlas-skin tbody td,
  body.atlas-skin tbody th {
    background: ${cfg.rowBg} !important;
    color: ${cfg.text} !important;
    border-color: ${cfg.border} !important;
  }

  body.atlas-skin tbody tr:nth-child(even) td,
  body.atlas-skin tbody tr:nth-child(even) th {
    background: ${cfg.rowAltBg} !important;
  }

  body.atlas-skin tbody tr:hover td,
  body.atlas-skin tbody tr:hover th {
    background: ${cfg.rowHoverBg} !important;
  }

  body.atlas-skin input:not([type="checkbox"]):not([type="radio"]),
  body.atlas-skin select,
  body.atlas-skin textarea {
    background: ${cfg.inputBg} !important;
    border: 1px solid ${cfg.border} !important;
    color: ${cfg.text} !important;
    border-radius: ${cfg.inputRadius || '0.65rem'} !important;
  }

  body.atlas-skin input:focus,
  body.atlas-skin select:focus,
  body.atlas-skin textarea:focus {
    border-color: ${cfg.primary} !important;
    box-shadow: 0 0 0 2px ${cfg.focusGlow} !important;
    outline: none !important;
  }

  body.atlas-skin button {
    border-radius: ${cfg.btnRadius || '0.75rem'} !important;
    background: ${cfg.btnBg} !important;
    border: 1px solid ${cfg.btnBorder} !important;
    color: ${cfg.btnText} !important;
    transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease !important;
  }

  body.atlas-skin button:hover {
    transform: translateY(-1px);
    border-color: ${cfg.primary} !important;
    box-shadow: 0 0 12px ${cfg.focusGlow} !important;
  }
`;
}

const MODERN_SKIN_DEFS = {
  'bento-keynote': {
    bg: '#0b0d13',
    bgImage:
      'radial-gradient(circle at 15% 15%, rgba(56, 189, 248, 0.12) 0%, transparent 40%), radial-gradient(circle at 85% 85%, rgba(192, 132, 252, 0.12) 0%, transparent 45%)',
    surface: 'rgba(22, 26, 38, 0.78)',
    border: 'rgba(255, 255, 255, 0.12)',
    text: '#f1f5f9',
    primary: '#38bdf8',
    blur: '18px',
    radius: '1.15rem',
    shadow: '0 16px 36px -14px rgba(0, 0, 0, 0.65)',
    font: '"Plus Jakarta Sans", "Space Grotesk", system-ui, sans-serif',
    tableHeadBg: 'rgba(15, 18, 28, 0.9)',
    tableHeadText: '#38bdf8',
    rowBg: 'rgba(22, 26, 38, 0.55)',
    rowAltBg: 'rgba(28, 34, 51, 0.55)',
    rowHoverBg: 'rgba(56, 189, 248, 0.14)',
    inputBg: 'rgba(11, 13, 19, 0.85)',
    focusGlow: 'rgba(56, 189, 248, 0.35)',
    btnBg: 'linear-gradient(145deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.95))',
    btnBorder: 'rgba(56, 189, 248, 0.45)',
    btnText: '#f1f5f9',
  },
  'bento-equidad': {
    bg: '#041a10',
    bgImage:
      'radial-gradient(circle at 15% 15%, rgba(30, 168, 56, 0.24) 0%, transparent 42%), radial-gradient(circle at 85% 85%, rgba(234, 179, 8, 0.12) 0%, transparent 45%), linear-gradient(155deg, #041a10 0%, #07291a 55%, #04140d 100%)',
    surface: 'rgba(9, 44, 28, 0.80)',
    border: 'rgba(74, 222, 128, 0.26)',
    text: '#f0fdf4',
    primary: '#22c55e',
    blur: '18px',
    radius: '1.15rem',
    shadow: '0 16px 36px -14px rgba(2, 18, 10, 0.72)',
    font: '"Plus Jakarta Sans", "Space Grotesk", system-ui, sans-serif',
    tableHeadBg: 'rgba(4, 26, 16, 0.92)',
    tableHeadText: '#4ade80',
    rowBg: 'rgba(9, 44, 28, 0.58)',
    rowAltBg: 'rgba(13, 59, 38, 0.58)',
    rowHoverBg: 'rgba(34, 197, 94, 0.18)',
    inputBg: 'rgba(4, 22, 14, 0.88)',
    focusGlow: 'rgba(34, 197, 94, 0.42)',
    btnBg: 'linear-gradient(145deg, rgba(22, 163, 74, 0.9), rgba(15, 83, 45, 0.95))',
    btnBorder: 'rgba(74, 222, 128, 0.55)',
    btnText: '#ffffff',
  },
  'linear-raycast': {
    bg: '#0b0c0e',
    bgImage: 'radial-gradient(circle at 50% 0%, rgba(94, 106, 210, 0.12) 0%, transparent 48%)',
    surface: '#14171f',
    border: '#232733',
    text: '#e2e8f0',
    primary: '#5e6ad2',
    blur: '8px',
    radius: '0.65rem',
    shadow: '0 10px 28px -12px rgba(0, 0, 0, 0.7)',
    font: '"Inter", system-ui, sans-serif',
    tableHeadBg: '#0e1015',
    tableHeadText: '#7c88eb',
    rowBg: '#14171f',
    rowAltBg: '#181c26',
    rowHoverBg: 'rgba(94, 106, 210, 0.18)',
    inputBg: '#0b0c0e',
    inputRadius: '0.5rem',
    focusGlow: 'rgba(94, 106, 210, 0.38)',
    btnRadius: '0.5rem',
    btnBg: '#1b1f2a',
    btnBorder: '#2e3446',
    btnText: '#e2e8f0',
  },
  'macos-sonoma': {
    bg: '#1a1432',
    bgImage:
      'radial-gradient(at 15% 20%, rgba(244, 114, 182, 0.36) 0px, transparent 48%), radial-gradient(at 85% 20%, rgba(56, 189, 248, 0.36) 0px, transparent 50%), linear-gradient(135deg, #1e1b4b 0%, #312e81 45%, #0f172a 100%)',
    surface: 'rgba(30, 30, 46, 0.56)',
    border: 'rgba(255, 255, 255, 0.32)',
    text: '#ffffff',
    primary: '#5ac8fa',
    blur: '22px',
    radius: '1.15rem',
    shadow: '0 24px 48px -16px rgba(0, 0, 0, 0.48)',
    font: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif',
    tableHeadBg: 'rgba(15, 23, 42, 0.72)',
    tableHeadText: '#93c5fd',
    rowBg: 'rgba(30, 30, 46, 0.44)',
    rowAltBg: 'rgba(49, 46, 129, 0.36)',
    rowHoverBg: 'rgba(90, 200, 250, 0.2)',
    inputBg: 'rgba(15, 23, 42, 0.62)',
    focusGlow: 'rgba(90, 200, 250, 0.42)',
    btnBg: 'rgba(255, 255, 255, 0.16)',
    btnBorder: 'rgba(255, 255, 255, 0.36)',
    btnText: '#ffffff',
  },
  'cyberpunk-hud': {
    bg: '#060810',
    bgImage:
      'linear-gradient(rgba(0, 240, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 240, 255, 0.05) 1px, transparent 1px)',
    bgSize: '35px 35px',
    surface: 'rgba(14, 23, 42, 0.86)',
    border: 'rgba(0, 240, 255, 0.42)',
    text: '#dcf8ff',
    primary: '#00f0ff',
    blur: '10px',
    radius: '0.25rem',
    shadow: '0 0 18px rgba(0, 240, 255, 0.18)',
    font: '"Rajdhani", "Share Tech Mono", system-ui, sans-serif',
    tableHeadBg: 'rgba(6, 8, 16, 0.94)',
    tableHeadText: '#00f0ff',
    rowBg: 'rgba(10, 16, 30, 0.8)',
    rowAltBg: 'rgba(14, 23, 42, 0.8)',
    rowHoverBg: 'rgba(0, 240, 255, 0.16)',
    inputBg: 'rgba(6, 8, 16, 0.9)',
    inputRadius: '0.25rem',
    focusGlow: 'rgba(0, 240, 255, 0.48)',
    btnRadius: '0.25rem',
    btnBg: 'rgba(0, 240, 255, 0.12)',
    btnBorder: '#00f0ff',
    btnText: '#dcf8ff',
  },
  'android-material': {
    bg: '#131314',
    bgImage: 'radial-gradient(circle at 50% 20%, #202638 0%, #12141a 60%, #0a0b0e 100%)',
    surface: '#1e1f22',
    border: '#44474e',
    text: '#e3e3e3',
    primary: '#8ab4f8',
    blur: '6px',
    radius: '1.25rem',
    shadow: '0 10px 28px -10px rgba(0, 0, 0, 0.6)',
    font: '"Roboto", "Inter", system-ui, sans-serif',
    tableHeadBg: '#282a2e',
    tableHeadText: '#a8c7fa',
    rowBg: '#1e1f22',
    rowAltBg: '#24262b',
    rowHoverBg: 'rgba(138, 180, 248, 0.16)',
    inputBg: '#131314',
    inputRadius: '0.9rem',
    focusGlow: 'rgba(138, 180, 248, 0.4)',
    btnRadius: '9999px',
    btnBg: '#1b3b64',
    btnBorder: '#8ab4f8',
    btnText: '#d4e3ff',
  },
  'ubuntu-yaru': {
    bg: '#15091b',
    bgImage: 'radial-gradient(circle at top right, #77216f 0%, #2c001e 45%, #15091b 100%)',
    surface: 'rgba(40, 40, 40, 0.92)',
    border: 'rgba(255, 255, 255, 0.14)',
    text: '#f7f7f7',
    primary: '#e95420',
    blur: '12px',
    radius: '0.7rem',
    shadow: '0 14px 34px -12px rgba(0, 0, 0, 0.65)',
    font: '"Ubuntu", "Inter", system-ui, sans-serif',
    tableHeadBg: '#202020',
    tableHeadText: '#e95420',
    rowBg: '#282828',
    rowAltBg: '#2e2e2e',
    rowHoverBg: 'rgba(233, 84, 32, 0.2)',
    inputBg: '#1e1e1e',
    focusGlow: 'rgba(233, 84, 32, 0.45)',
    btnBg: '#e95420',
    btnBorder: '#ff713d',
    btnText: '#ffffff',
  },
  'meta-social': {
    isLight: true,
    bg: '#f0f2f5',
    bgImage: 'none',
    surface: '#ffffff',
    border: '#ced0d4',
    text: '#050505',
    primary: '#0866ff',
    blur: '0px',
    radius: '0.75rem',
    shadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
    font: '"Segoe UI", "Inter", Helvetica, Arial, sans-serif',
    tableHeadBg: '#f0f2f5',
    tableHeadText: '#0866ff',
    rowBg: '#ffffff',
    rowAltBg: '#f7f8fa',
    rowHoverBg: '#e7f3ff',
    inputBg: '#f0f2f5',
    focusGlow: 'rgba(8, 102, 255, 0.3)',
    btnBg: '#0866ff',
    btnBorder: '#0866ff',
    btnText: '#ffffff',
  },
};

export function getInjectedThemeConfig(theme) {
  if (theme === 'iphone-glass') {
    return {
      bodyClass: 'atlas-glass',
      css: INJECTED_GLASS_CSS,
      transparentFrame: true,
    };
  }
  const def = MODERN_SKIN_DEFS[theme];
  if (!def) return null;
  return {
    bodyClass: 'atlas-skin',
    css: buildInjectedSkinCss(def),
    transparentFrame: true,
  };
}
