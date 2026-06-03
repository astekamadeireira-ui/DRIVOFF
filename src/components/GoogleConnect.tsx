/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { ArrowRight, Cloud, Key, Lock, Settings, CheckCircle2, ChevronRight, Info } from 'lucide-react';

interface GoogleConnectProps {
  onConnect: (accessToken: string, clientId: string) => void;
  savedClientId: string;
}

export default function GoogleConnect({ onConnect, savedClientId }: GoogleConnectProps) {
  const [clientId, setClientId] = useState('');
  const [loading, setLoading] = useState(false);
  const [config, setConfig] = useState<{ googleClientId: string; appUrl: string }>({ googleClientId: '', appUrl: '' });
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    // Load backend configuration
    fetch('/api/config')
      .then((res) => res.json())
      .then((data) => {
        setConfig(data);
        if (data.googleClientId) {
          setClientId(data.googleClientId);
        } else if (savedClientId) {
          setClientId(savedClientId);
        } else {
          setClientId('1059515230402-ere6hiio43pr4me0dr2ordd3o3ivaa4m.apps.googleusercontent.com');
        }
      })
      .catch((err) => {
        console.error('Erro ao buscar configuração:', err);
        if (savedClientId) {
          setClientId(savedClientId);
        } else {
          setClientId('1059515230402-ere6hiio43pr4me0dr2ordd3o3ivaa4m.apps.googleusercontent.com');
        }
      });
  }, [savedClientId]);

  useEffect(() => {
    // Listen for OAuth success token from popup window
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'GOOGLE_DRIVE_AUTH_SUCCESS' && event.data?.token) {
        setLoading(false);
        onConnect(event.data.token, clientId);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [clientId, onConnect]);

  const handleAuth = () => {
    if (!clientId.trim()) {
      alert('Por favor, informe um Google Client ID válido.');
      return;
    }

    setLoading(true);
    const redirectUri = window.location.origin; // Redirect back to parent origin
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
      clientId.trim()
    )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=${encodeURIComponent(
      'https://www.googleapis.com/auth/drive'
    )}&state=drive_manager_flow`;

    // Open Google Login Popup
    const h = 650;
    const w = 550;
    
    let topVal = window.screenY;
    let leftVal = window.screenX;
    let widthVal = window.innerWidth || document.documentElement.clientWidth;
    let heightVal = window.innerHeight || document.documentElement.clientHeight;
    
    try {
      if (window.top) {
        // Read top coordinates safely, catching cross-origin security blocks
        const topHeight = window.top.outerHeight;
        const topScreenY = window.top.screenY;
        if (topHeight && typeof topScreenY === 'number') {
          heightVal = topHeight;
          topVal = topScreenY;
        }
      }
    } catch (e) {
      // Ignore cross-origin error and use current window coordinates
    }

    try {
      if (window.top) {
        // Read top coordinates safely, catching cross-origin security blocks
        const topWidth = window.top.outerWidth;
        const topScreenX = window.top.screenX;
        if (topWidth && typeof topScreenX === 'number') {
          widthVal = topWidth;
          leftVal = topScreenX;
        }
      }
    } catch (e) {
      // Ignore cross-origin error and use current window coordinates
    }

    const y = topVal + heightVal / 2 - h / 2;
    const x = leftVal + widthVal / 2 - w / 2;

    const authWindow = window.open(
      authUrl,
      'google_auth_popup',
      `toolbar=no, location=no, directories=no, status=no, menubar=no, scrollbars=yes, resizable=no, copyhistory=no, width=${w}, height=${h}, top=${y}, left=${x}`
    );

    if (!authWindow) {
      setLoading(false);
      alert('O popup de login foi bloqueado pelo seu navegador. Por favor, autorize popups para este site.');
    }
  };

  const originUrl = window.location.origin;

  return (
    <div id="google-connect-container" className="min-h-screen bg-[#F8F9FA] text-[#202124] flex flex-col items-center justify-center p-6 select-none font-sans">
      <div className="w-full max-w-xl bg-white rounded-2xl border border-gray-200/90 p-8 shadow-sm flex flex-col items-center">
        {/* App Greeting Banner */}
        <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl mb-6">
          <Cloud className="w-8 h-8 text-blue-600" id="connect-cloud-icon" />
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-gray-900 text-center mb-1">
          Google Drive Virtual Manager
        </h1>
        <p className="text-gray-500 text-center mb-8 max-w-md text-sm leading-relaxed">
          Gerencie, organize e envie seus arquivos localmente diretamente para nuvem em tempo real com inteligência artificial, sem a necessidade de manter pastas físicas no seu computador.
        </p>

        {/* Security / Info badges */}
        <div className="grid grid-cols-2 gap-4 w-full mb-8">
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 flex items-start gap-3">
            <Lock className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-gray-950">100% Virtual</h3>
              <p className="text-xs text-gray-500">Sem instalar nada localmente</p>
            </div>
          </div>
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-gray-955">Sincronização</h3>
              <p className="text-xs text-gray-500">Organização automática com IA</p>
            </div>
          </div>
        </div>

        {/* Google Client ID Parameter Section */}
        <div className="w-full bg-gray-50/50 rounded-xl border border-gray-205 p-5 mb-6">
          <div className="flex items-center justify-between mb-3">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-2">
              <Key className="w-4 h-4 text-blue-600" />
              Google Client ID
            </label>
            <button
              onClick={() => setShowGuide(!showGuide)}
              className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-colors font-semibold"
            >
              <Info className="w-3.5 h-3.5" />
              {showGuide ? 'Ocultar Guia' : 'Como obter?'}
            </button>
          </div>

          <input
            type="text"
            placeholder="Cole seu Google OAuth Client ID aqui"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono transition-shadow shadow-xs"
          />

          {showGuide && (
            <div className="mt-4 border-t border-gray-250 pt-3 text-xs text-gray-600 space-y-2 leading-relaxed">
              <p className="font-semibold text-gray-800">Como criar suas Credenciais do Google:</p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>Acesse o <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">Google Cloud Console</a>.</li>
                <li>Crie um projeto ou selecione um existente.</li>
                <li>Pressione <strong>Criar Credenciais</strong> &gt; <strong>ID do cliente OAuth</strong>.</li>
                <li>Selecione o Tipo de Aplicativo como <strong>Aplicativo da Web</strong>.</li>
                <li>
                  Adicione em <strong>Origens JavaScript autorizadas</strong>:<br />
                  <code className="bg-gray-100 px-1.5 py-0.5 rounded text-blue-600 select-all font-mono break-all">{originUrl}</code>
                </li>
                <li>
                  Adicione em <strong>URIs de redirecionamento autorizados</strong>:<br />
                  <code className="bg-gray-100 px-1.5 py-0.5 rounded text-blue-600 select-all font-mono break-all">{originUrl}</code>
                </li>
                <li>Clique em Criar, copie o <strong>ID de cliente</strong> e cole-o no campo de texto acima!</li>
              </ol>
            </div>
          )}
        </div>

        {/* Connect Button */}
        <button
          onClick={handleAuth}
          disabled={loading || !clientId.trim()}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3.5 px-6 rounded-xl flex items-center justify-center gap-3 cursor-pointer disabled:cursor-not-allowed transition-all shadow-sm"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <>
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M12.24 10.285V13.4h6.887c-.275 1.564-1.88 4.594-6.887 4.594-4.33 0-7.859-3.593-7.859-8s3.529-8 7.859-8c2.46 0 4.105 1.025 5.047 1.926l2.427-2.334C18.155 1.144 15.397 0 12.24 0 5.58 0 0 5.37 0 12s5.58 12 12.24 12c6.96 0 11.57-4.89 11.57-11.79 0-.795-.085-1.4-.195-1.925H12.24z" />
              </svg>
              <span>Conectar com Google Drive</span>
            </>
          )}
        </button>

        <p className="text-gray-400 text-xs mt-6 text-center leading-relaxed">
          Suas credenciais são mantidas exclusivamente na sessão do navegador e enviadas diretamente à API do Google via conexões criptografadas de ponta a ponta.
        </p>
      </div>
    </div>
  );
}
