/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import GoogleConnect from './components/GoogleConnect';
import DriveWorkspace from './components/DriveWorkspace';
import MasterLogin from './components/MasterLogin';

export default function App() {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [clientId, setClientId] = useState<string>('');
  const [isPopupCallback, setIsPopupCallback] = useState<boolean>(false);
  const [isMasterLoggedIn, setIsMasterLoggedIn] = useState<boolean>(false);

  useEffect(() => {
    // 1. Immediately intercept OAuth popup callbacks in the hash
    if (window.location.hash) {
      const hashStr = window.location.hash.substring(1);
      const params = new URLSearchParams(hashStr);
      const token = params.get('access_token');
      
      if (token) {
        setIsPopupCallback(true);
        if (window.opener) {
          // Send the token securely to the parent app window
          window.opener.postMessage({ type: 'GOOGLE_DRIVE_AUTH_SUCCESS', token }, '*');
          // Close the popup window
          window.close();
        }
      }
    }
  }, []);

  // Safe storage helper to avoid DOMException inside sandboxed iframes
  const safeStorage = {
    getItem: (key: string): string | null => {
      try {
        return localStorage.getItem(key);
      } catch (e) {
        console.warn("localStorage.getItem blocked:", e);
        return null;
      }
    },
    setItem: (key: string, value: string): void => {
      try {
        localStorage.setItem(key, value);
      } catch (e) {
        console.warn("localStorage.setItem blocked:", e);
      }
    }
  };

  // Check master login status, restore client ID, and restore access token on mount
  useEffect(() => {
    const isSaved = safeStorage.getItem('master_logged_in') === 'true' || 
                    safeStorage.getItem('master_logged_in_temp') === 'true';
    if (isSaved) {
      setIsMasterLoggedIn(true);
    }

    const savedId = safeStorage.getItem('google_drive_client_id');
    if (savedId) {
      setClientId(savedId);
    }

    const savedToken = safeStorage.getItem('google_drive_access_token');
    if (savedToken) {
      setAccessToken(savedToken);
    }
  }, []);

  const handleConnect = (token: string, selectedClientId: string) => {
    setAccessToken(token);
    setClientId(selectedClientId);
    safeStorage.setItem('google_drive_client_id', selectedClientId);
    safeStorage.setItem('google_drive_access_token', token);
  };

  const handleLogout = () => {
    setAccessToken(null);
    // Clear master login status on logout so they can easily test the login screen again!
    safeStorage.setItem('master_logged_in', 'false');
    safeStorage.setItem('master_logged_in_temp', 'false');
    setIsMasterLoggedIn(false);
    safeStorage.setItem('google_drive_access_token', '');
  };

  // If this window is the popup callback window, show a clean message while closing
  if (isPopupCallback) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center text-gray-700 font-sans">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <h2 className="text-sm font-semibold">Autenticando com o Google Drive...</h2>
          <p className="text-xs text-gray-400 mt-1">Esta janela deve se fechar automaticamente.</p>
        </div>
      </div>
    );
  }

  // Enforce Master Login
  if (!isMasterLoggedIn) {
    return <MasterLogin onLoginSuccess={() => setIsMasterLoggedIn(true)} />;
  }

  return (
    <>
      {!accessToken ? (
        <GoogleConnect onConnect={handleConnect} savedClientId={clientId} />
      ) : (
        <DriveWorkspace 
          accessToken={accessToken} 
          clientId={clientId} 
          onLogout={handleLogout} 
        />
      )}
    </>
  );
}
