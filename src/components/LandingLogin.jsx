import { useState } from 'react';
import { Blocks, Bot, Code2, Database, Loader2, Lock, Rocket, User } from 'lucide-react';

export default function LandingLogin({ onAuthenticated }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Credenciales inválidas');
      }
      localStorage.setItem('omnia_dev_token', data.token);
      if (onAuthenticated) onAuthenticated(data.user, data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Hero / Landing Left */}
      <div className="relative lg:w-7/12 flex flex-col justify-between p-8 lg:p-12 overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-800/80">
        <img
          src="/landing-cyberbot.jpg"
          alt="Arquitecto humano dirigiendo a un programador senior cyberbot"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/40" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/50 flex items-center justify-center text-sky-300 backdrop-blur-sm">
            <Blocks className="w-5 h-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight">OMNIA Developer Studio</span>
            <p className="text-xs text-sky-300/80 font-mono">AI-Directed Engineering · Atlas Runtime</p>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 space-y-6 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-sky-400/30 bg-sky-500/10 text-sky-300 text-xs font-medium backdrop-blur-sm">
            <Bot className="w-3.5 h-3.5" />
            <span>Programador Senior Cyberbot + Oráculo RAG</span>
          </div>

          <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight text-white">
            Dirige a tu arquitecto IA para mantener y evolucionar{' '}
            <span className="text-sky-400">Atlas Runtime</span>.
          </h1>

          <p className="text-sm text-slate-300 leading-relaxed">
            Inspecciona formularios multi-país en vivo, consulta colecciones reales de{' '}
            <code className="text-sky-300">acsel</code>, mantén backends en{' '}
            <strong className="text-white">Node.js</strong> y <strong className="text-white">.NET</strong>, y
            publica nuevas versiones certificadas con un clic.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <div className="p-3 rounded-xl border border-slate-800/90 bg-slate-900/75 backdrop-blur-sm space-y-1">
              <Database className="w-4 h-4 text-emerald-400" />
              <div className="font-semibold text-slate-100">Oráculo RAG</div>
              <div className="text-slate-400 text-[11px]">acsel + developer + Node/.NET</div>
            </div>
            <div className="p-3 rounded-xl border border-slate-800/90 bg-slate-900/75 backdrop-blur-sm space-y-1">
              <Code2 className="w-4 h-4 text-sky-400" />
              <div className="font-semibold text-slate-100">Edición Verificada</div>
              <div className="text-slate-400 text-[11px]">Plan, parches y rollback</div>
            </div>
            <div className="p-3 rounded-xl border border-slate-800/90 bg-slate-900/75 backdrop-blur-sm space-y-1">
              <Rocket className="w-4 h-4 text-amber-400" />
              <div className="font-semibold text-slate-100">Publicador Atlas</div>
              <div className="text-slate-400 text-[11px]">Versiones vX.Y y temas</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-[11px] text-slate-500 font-mono">
          OMNIA SYSTEM · Autenticación unificada con Atlas / FmbConverter
        </div>
      </div>

      {/* Login Form Right */}
      <div className="lg:w-5/12 flex items-center justify-center p-8 lg:p-12 bg-slate-950">
        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-white">Iniciar Sesión</h2>
            <p className="text-xs text-slate-400">
              Usa tu mismo usuario o correo de <span className="text-sky-300">fmbconverter / Atlas</span>.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="block text-slate-300 font-medium">Usuario o Correo</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="ej: oscar.aguilar"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 pl-9 pr-3 py-2.5 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-slate-300 font-medium">Contraseña</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 pl-9 pr-3 py-2.5 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Validando acceso...' : 'Ingresar al Estudio'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
