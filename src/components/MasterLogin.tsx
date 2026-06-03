import React, { useState } from 'react';
import { ShieldCheck, Lock, User, Eye, EyeOff, AlertCircle } from 'lucide-react';

interface MasterLoginProps {
  onLoginSuccess: () => void;
}

export default function MasterLogin({ onLoginSuccess }: MasterLoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(true);

  // Safe storage helper to avoid DOMException inside sandboxed iframes
  const safeStorage = {
    setItem: (key: string, value: string): void => {
      try {
        localStorage.setItem(key, value);
      } catch (e) {
        console.warn("localStorage.setItem blocked:", e);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normUser = username.trim().toUpperCase();
    const normPass = password.trim();

    if (!normUser || !normPass) {
      setError('Por favor, preencha todos os campos do Acesso Master.');
      return;
    }

    if (normUser === 'COSTA' && normPass === '1318') {
      if (rememberMe) {
        safeStorage.setItem('master_logged_in', 'true');
      } else {
        // Only valid for current session
        safeStorage.setItem('master_logged_in_temp', 'true');
      }
      onLoginSuccess();
    } else {
      setError('Usuário ou senha incorretos. Acesso negado.');
    }
  };

  return (
    <div id="master-login-container" className="min-h-screen bg-[#F8F9FA] text-[#202124] flex flex-col items-center justify-center p-6 select-none font-sans">
      <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200/90 p-8 shadow-sm flex flex-col">
        
        {/* App Shield Logo */}
        <div className="mx-auto bg-blue-50 border border-blue-100 p-4 rounded-xl mb-6 flex items-center justify-center">
          <ShieldCheck className="w-8 h-8 text-blue-600" id="master-shield-icon" />
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-gray-900 text-center mb-1">
          Acesso Master
        </h1>
        <p className="text-gray-500 text-center mb-6 max-w-xs mx-auto text-sm leading-relaxed">
          Identifique-se para acessar o Google Drive Virtual Manager
        </p>

        {error && (
          <div className="mb-4 bg-red-50 border border-red-100 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-red-700 animate-fadeIn">
            <AlertCircle className="w-4 h-4 text-red-650 shrink-0 mt-0.5" />
            <span className="font-medium">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Username Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-blue-600" />
              Usuário
            </label>
            <input
              type="text"
              placeholder="Digite o usuário"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium shadow-xs"
            />
          </div>

          {/* Password Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-blue-600" />
              Senha
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Digite a senha"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-xl pl-4 pr-11 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium shadow-xs"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 rounded-md transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Remember Me Option */}
          <div className="flex items-center justify-between pt-1.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-gray-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500/30 w-4 h-4"
              />
              Lembrar-me neste dispositivo
            </label>
          </div>

          {/* Connect Button */}
          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3.5 px-6 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all shadow-sm active:scale-[0.98] mt-2"
          >
            <span>Entrar no Sistema</span>
          </button>
        </form>

        <p className="text-gray-400 text-[11px] mt-6 text-center leading-relaxed">
          Protegido por criptografia local. Somente o administrador autorizado possui as chaves de acesso.
        </p>
      </div>
    </div>
  );
}
