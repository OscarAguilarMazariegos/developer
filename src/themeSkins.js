export const SKIN_THEMES = {
  sky: {
    id: 'sky',
    label: 'Azul (Local)',
    dot: 'bg-sky-400',
    headerBorder: 'border-t-2 border-t-sky-500',
    logoBox: 'bg-sky-500/15 border-sky-400/40 text-sky-400',
    tabActive: 'border-sky-400 text-sky-300',
    pill: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  amber: {
    id: 'amber',
    label: 'Ámbar (Cloud / Prod)',
    dot: 'bg-amber-400',
    headerBorder: 'border-t-2 border-t-amber-500',
    logoBox: 'bg-amber-500/15 border-amber-400/40 text-amber-400',
    tabActive: 'border-amber-400 text-amber-300',
    pill: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  emerald: {
    id: 'emerald',
    label: 'Esmeralda (Nube)',
    dot: 'bg-emerald-400',
    headerBorder: 'border-t-2 border-t-emerald-500',
    logoBox: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-400',
    tabActive: 'border-emerald-400 text-emerald-300',
    pill: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  violet: {
    id: 'violet',
    label: 'Violeta (Staging)',
    dot: 'bg-violet-400',
    headerBorder: 'border-t-2 border-t-violet-500',
    logoBox: 'bg-violet-500/15 border-violet-400/40 text-violet-400',
    tabActive: 'border-violet-400 text-violet-300',
    pill: 'border-violet-500/40 bg-violet-500/15 text-violet-300',
  },
  rose: {
    id: 'rose',
    label: 'Rosa (Crítico)',
    dot: 'bg-rose-400',
    headerBorder: 'border-t-2 border-t-rose-500',
    logoBox: 'bg-rose-500/15 border-rose-400/40 text-rose-400',
    tabActive: 'border-rose-400 text-rose-300',
    pill: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  cyan: {
    id: 'cyan',
    label: 'Cian (Dev)',
    dot: 'bg-cyan-400',
    headerBorder: 'border-t-2 border-t-cyan-500',
    logoBox: 'bg-cyan-500/15 border-cyan-400/40 text-cyan-400',
    tabActive: 'border-cyan-400 text-cyan-300',
    pill: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  },
};

export function getSkinTheme(colorKey) {
  return SKIN_THEMES[colorKey] || SKIN_THEMES.sky;
}
