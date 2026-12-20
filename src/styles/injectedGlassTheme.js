export const INJECTED_GLASS_CSS = `
  html, body.atlas-glass {
    background-color: #070d1a !important;
    background-image:
      radial-gradient(at 18% 18%, rgba(56, 189, 248, 0.32) 0px, transparent 46%),
      radial-gradient(at 82% 22%, rgba(14, 165, 233, 0.26) 0px, transparent 46%),
      radial-gradient(at 50% 85%, rgba(34, 211, 238, 0.22) 0px, transparent 50%),
      linear-gradient(155deg, #070d1a 0%, #0f1b33 52%, #091326 100%) !important;
    background-attachment: fixed !important;
    color: #f0f9ff !important;
  }

  body.atlas-glass #root,
  body.atlas-glass #root > div {
    background: transparent !important;
    color: #f0f9ff !important;
  }

  /* Contenedores, tarjetas y bloques maestros/detalle -> Liquid Glass 3D */
  body.atlas-glass div[class*="bg-white"],
  body.atlas-glass div[class*="bg-slate-"],
  body.atlas-glass div[class*="bg-gray-"],
  body.atlas-glass div[class*="bg-[#"],
  body.atlas-glass section[class*="bg-"],
  body.atlas-glass aside[class*="bg-"],
  body.atlas-glass header[class*="bg-"],
  body.atlas-glass nav[class*="bg-"],
  body.atlas-glass footer[class*="bg-"] {
    background: linear-gradient(165deg, rgba(255, 255, 255, 0.14) 0%, rgba(56, 189, 248, 0.05) 38%, rgba(15, 23, 42, 0.62) 100%) !important;
    backdrop-filter: blur(20px) !important;
    -webkit-backdrop-filter: blur(20px) !important;
    border-color: rgba(56, 189, 248, 0.52) !important;
    color: #f0f9ff !important;
    box-shadow:
      inset 0 1px 2px rgba(255, 255, 255, 0.32),
      inset 0 -6px 14px rgba(2, 6, 23, 0.45),
      0 0 14px rgba(56, 189, 248, 0.16) !important;
  }

  /* Bordes generales -> celeste neón sutil */
  body.atlas-glass [class*="border-slate-"],
  body.atlas-glass [class*="border-gray-"],
  body.atlas-glass [class*="border-[#"] {
    border-color: rgba(56, 189, 248, 0.42) !important;
  }

  /* Redondeo estilo gota en contenedores principales */
  body.atlas-glass [class*="rounded-lg"],
  body.atlas-glass [class*="rounded-xl"],
  body.atlas-glass [class*="rounded-2xl"] {
    border-radius: 1.35rem !important;
  }

  /* Textos oscuros -> celeste/blanco legible */
  body.atlas-glass [class*="text-slate-9"],
  body.atlas-glass [class*="text-slate-8"],
  body.atlas-glass [class*="text-slate-7"],
  body.atlas-glass [class*="text-slate-6"],
  body.atlas-glass [class*="text-gray-9"],
  body.atlas-glass [class*="text-gray-8"],
  body.atlas-glass [class*="text-gray-7"],
  body.atlas-glass [class*="text-black"],
  body.atlas-glass label,
  body.atlas-glass span {
    color: #e0f2fe !important;
  }

  /* Eliminar fondo blanco de tablas y celdas */
  body.atlas-glass table,
  body.atlas-glass thead,
  body.atlas-glass tbody,
  body.atlas-glass tfoot {
    background: transparent !important;
    border-color: rgba(56, 189, 248, 0.35) !important;
  }

  body.atlas-glass thead tr,
  body.atlas-glass thead th {
    background: rgba(15, 23, 42, 0.78) !important;
    color: #7dd3fc !important;
    border-color: rgba(56, 189, 248, 0.45) !important;
  }

  body.atlas-glass tbody tr,
  body.atlas-glass tbody td,
  body.atlas-glass tbody th {
    background: rgba(15, 23, 42, 0.46) !important;
    color: #f0f9ff !important;
    border-color: rgba(56, 189, 248, 0.22) !important;
  }

  body.atlas-glass tbody tr:nth-child(even) td,
  body.atlas-glass tbody tr:nth-child(even) th {
    background: rgba(30, 41, 59, 0.44) !important;
  }

  body.atlas-glass tbody tr:hover td,
  body.atlas-glass tbody tr:hover th {
    background: rgba(56, 189, 248, 0.2) !important;
  }

  /* Inputs, selects y textareas dentro de tabla o formulario */
  body.atlas-glass input:not([type="checkbox"]):not([type="radio"]),
  body.atlas-glass select,
  body.atlas-glass textarea {
    background: rgba(15, 23, 42, 0.72) !important;
    border: 1px solid rgba(56, 189, 248, 0.55) !important;
    color: #f0f9ff !important;
    border-radius: 0.75rem !important;
    box-shadow: inset 0 1px 2px rgba(2, 6, 23, 0.55) !important;
  }

  body.atlas-glass input:focus,
  body.atlas-glass select:focus,
  body.atlas-glass textarea:focus {
    border-color: #38bdf8 !important;
    box-shadow: 0 0 14px rgba(56, 189, 248, 0.48) !important;
    outline: none !important;
  }

  /* Botones y pestañas estilo gota 3D con borde celeste neón */
  body.atlas-glass button {
    border-radius: 1rem !important;
    background: linear-gradient(165deg, rgba(255, 255, 255, 0.16) 0%, rgba(56, 189, 248, 0.08) 45%, rgba(15, 23, 42, 0.68) 100%) !important;
    border: 1px solid rgba(56, 189, 248, 0.62) !important;
    color: #f0f9ff !important;
    box-shadow:
      inset 0 1px 2px rgba(255, 255, 255, 0.42),
      inset 0 -4px 8px rgba(2, 6, 23, 0.45),
      0 0 12px rgba(56, 189, 248, 0.24) !important;
    transition: transform 0.15s ease, box-shadow 0.15s ease !important;
  }

  body.atlas-glass button:hover {
    transform: translateY(-1px);
    border-color: #7dd3fc !important;
    box-shadow:
      inset 0 1px 3px rgba(255, 255, 255, 0.55),
      0 0 20px rgba(56, 189, 248, 0.48) !important;
  }
`;
