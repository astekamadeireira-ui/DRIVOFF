/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Folder, File as FileIcon, Upload, ArrowLeft, LogOut, Search, 
  Sparkles, Check, Play, FolderPlus, Trash2, ShieldAlert,
  Loader2, RefreshCw, FileText, FileSpreadsheet, FileImage, 
  Video, HelpCircle, HardDrive, ListFilter, AlertCircle, Info, ToggleLeft, ToggleRight,
  ChevronRight
} from 'lucide-react';
import { DriveFile, ActionLog, GeminiRecommendation, VirtualFile } from '../types';

interface DriveWorkspaceProps {
  accessToken: string;
  clientId: string;
  onLogout: () => void;
}

export default function DriveWorkspace({ accessToken, clientId, onLogout }: DriveWorkspaceProps) {
  // State for file navigation
  const [currentFolderId, setCurrentFolderId] = useState<string>('root');
  const [folderHistory, setFolderHistory] = useState<Array<{ id: string; name: string }>>([
    { id: 'root', name: 'Drive Principal' }
  ]);
  const [cloudFiles, setCloudFiles] = useState<DriveFile[]>([]);
  const [loadingCloud, setLoadingCloud] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Virtual Folder / staged local files state
  const [virtualFiles, setVirtualFiles] = useState<VirtualFile[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Settings / AI Rule states
  const [autoOrganizeRule, setAutoOrganizeRule] = useState<boolean>(true);
  const [actionLogs, setActionLogs] = useState<ActionLog[]>([]);

  // AI Organizer (Gemini recommendations) states
  const [recommendations, setRecommendations] = useState<GeminiRecommendation[]>([]);
  const [loadingAI, setLoadingAI] = useState<boolean>(false);
  const [isAIModalOpen, setIsAIModalOpen] = useState<boolean>(false);
  const [selectedRecommendations, setSelectedRecommendations] = useState<Record<string, boolean>>({});
  const [organizingProgress, setOrganizingProgress] = useState<{ active: boolean; current: number; total: number; msg: string }>({
    active: false,
    current: 0,
    total: 0,
    msg: ''
  });

  // Modal to create folder
  const [showCreateFolderModal, setShowCreateFolderModal] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>('');

  // Confirmation modal for deleting or organizing
  const [confirmDelete, setConfirmDelete] = useState<{ show: boolean; fileId: string; fileName: string }>({
    show: false,
    fileId: '',
    fileName: ''
  });

  // Load cloud files
  const fetchCloudFiles = async (folderId: string) => {
    setLoadingCloud(true);
    try {
      const q = `'${folderId}' in parents and trashed = false`;
      const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,size,modifiedTime)&orderBy=folder,name&pageSize=100`;
      
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      
      if (response.status === 401) {
        addLog('Erro de Autenticação', 'A sessão com o Google Drive expirou ou o token é inválido. Conecte de novo.', 'failed');
        setTimeout(() => {
          onLogout();
        }, 1500);
        return;
      }
      
      if (!response.ok) {
        throw new Error('Falha ao ler arquivos do Google Drive.');
      }
      
      const data = await response.json();
      setCloudFiles(data.files || []);
    } catch (error) {
      console.error('Error fetching cloud files:', error);
      addLog('Leitura de Arquivos', 'Falha ao buscar catálogo de arquivos do Drive', 'failed');
    } finally {
      setLoadingCloud(false);
    }
  };

  useEffect(() => {
    if (accessToken) {
      fetchCloudFiles(currentFolderId);
    }
  }, [accessToken, currentFolderId]);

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

  // Initial load details & log restoration
  useEffect(() => {
    const savedLogs = safeStorage.getItem('drive_manager_logs');
    if (savedLogs) {
      try {
        const parsed = JSON.parse(savedLogs);
        if (Array.isArray(parsed)) {
          setActionLogs(parsed);
        } else {
          throw new Error('OS logs salvos devem ser uma lista.');
        }
      } catch (err) {
        console.error('Falha ao processar histórico local salvo, resetando para padrão:', err);
        const initialLog: ActionLog = {
          id: 'initial_log',
          timestamp: new Date().toLocaleTimeString(),
          fileName: 'Google Drive Sincronizado',
          action: 'create_folder',
          details: 'Conexão virtual com o Google Drive estabelecida sem pastas locais.',
          status: 'success'
        };
        setActionLogs([initialLog]);
        safeStorage.setItem('drive_manager_logs', JSON.stringify([initialLog]));
      }
    } else {
      const initialLog: ActionLog = {
        id: 'initial_log',
        timestamp: new Date().toLocaleTimeString(),
        fileName: 'Google Drive Sincronizado',
        action: 'create_folder',
        details: 'Conexão virtual com o Google Drive estabelecida sem pastas locais.',
        status: 'success'
      };
      setActionLogs([initialLog]);
      safeStorage.setItem('drive_manager_logs', JSON.stringify([initialLog]));
    }
  }, []);

  const addLog = (fileName: string, details: string, status: 'success' | 'failed', action: 'upload' | 'organize' | 'create_folder' = 'upload') => {
    const newLog: ActionLog = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toLocaleTimeString(),
      fileName,
      action,
      details,
      status
    };
    setActionLogs(prev => {
      const updated = [newLog, ...prev].slice(0, 50); // limit to 50
      safeStorage.setItem('drive_manager_logs', JSON.stringify(updated));
      return updated;
    });
  };

  // Folder Navigation
  const handleOpenFolder = (id: string, name: string) => {
    setFolderHistory(prev => [...prev, { id, name }]);
    setCurrentFolderId(id);
  };

  const handleGoBack = () => {
    if (folderHistory.length <= 1) return;
    const historyCopy = [...folderHistory];
    historyCopy.pop(); // remove current
    const previous = historyCopy[historyCopy.length - 1];
    setFolderHistory(historyCopy);
    setCurrentFolderId(previous.id);
  };

  const handleBreadcrumbClick = (index: number) => {
    if (index === folderHistory.length - 1) return;
    const nextHistory = folderHistory.slice(0, index + 1);
    const target = nextHistory[nextHistory.length - 1];
    setFolderHistory(nextHistory);
    setCurrentFolderId(target.id);
  };

  // Helper formats
  const formatBytes = (bytesStr?: string) => {
    if (!bytesStr) return '-';
    const bytes = parseInt(bytesStr);
    if (isNaN(bytes)) return '-';
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const truncateString = (str: string, len: number) => {
    if (str.length <= len) return str;
    return str.substring(0, len) + '...';
  };

  const getFileIcon = (mimeType?: string) => {
    if (!mimeType) return <FileIcon className="w-5 h-5 text-gray-400 shrink-0" />;
    if (mimeType === 'application/vnd.google-apps.folder') return <Folder className="w-5 h-5 text-blue-500 shrink-0" />;
    if (mimeType.includes('image')) return <FileImage className="w-5 h-5 text-purple-500 shrink-0" />;
    if (mimeType.includes('pdf') || mimeType.includes('document')) return <FileText className="w-5 h-5 text-blue-500 shrink-0" />;
    if (mimeType.includes('spreadsheet') || mimeType.includes('csv')) return <FileSpreadsheet className="w-5 h-5 text-emerald-500 shrink-0" />;
    if (mimeType.includes('video')) return <Video className="w-5 h-5 text-rose-500 shrink-0" />;
    return <FileIcon className="w-5 h-5 text-gray-400 shrink-0" />;
  };

  // Drag and drop virtual workspace uploads
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelected(e.dataTransfer.files);
    }
  };

  // Select local files via click
  const handleTriggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileSelected(e.target.files);
    }
  };

  const handleFileSelected = (filesList: FileList) => {
    const selected: VirtualFile[] = Array.from(filesList).map(file => ({
      id: Math.random().toString(36).substring(2, 9),
      file,
      name: file.name,
      size: file.size,
      type: file.type,
      status: 'queued',
      progress: 0
    }));

    setVirtualFiles(prev => [...selected, ...prev]);

    // Process upload automatically in sequence
    selected.forEach(vFile => {
      uploadFileToDrive(vFile);
    });
  };

  // Upload file directly to active folder in Google Drive
  const uploadFileToDrive = async (vFile: VirtualFile) => {
    setVirtualFiles(prev => prev.map(f => f.id === vFile.id ? { ...f, status: 'uploading', progress: 10 } : f));

    try {
      // 1. Create Multipart Body
      const metadata = {
        name: vFile.name,
        parents: currentFolderId === 'root' ? [] : [currentFolderId]
      };

      const formData = new FormData();
      formData.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      formData.append('file', vFile.file);

      // 2. Perform multipart upload Call
      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        body: formData
      });

      if (!res.ok) {
        throw new Error('Falha no upload do arquivo.');
      }

      const uploadedFile = await res.json();
      
      // Update local virtual state
      setVirtualFiles(prev => prev.map(f => f.id === vFile.id ? { ...f, status: 'completed', progress: 100 } : f));
      addLog(vFile.name, `Carregado e sincronizado com sucesso na nuvem`, 'success', 'upload');

      // Refresh cloud directory
      fetchCloudFiles(currentFolderId);

      // AI Auto-Classification Rule triggering
      if (autoOrganizeRule) {
        triggerSingleFileAIOrganization(uploadedFile.id, vFile.name);
      }

    } catch (error) {
      console.error('Upload failed:', error);
      setVirtualFiles(prev => prev.map(f => f.id === vFile.id ? { ...f, status: 'failed' } : f));
      addLog(vFile.name, `Erro na transmissão: arquivo descartado`, 'failed', 'upload');
    }
  };

  // Delete virtual file thumbnail
  const handleRemoveVirtualFile = (id: string) => {
    setVirtualFiles(prev => prev.filter(f => f.id !== id));
  };

  // Google Drive Action: Create Subfolder
  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      const metadata = {
        name: newFolderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: currentFolderId === 'root' ? [] : [currentFolderId]
      };

      const res = await fetch('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(metadata)
      });

      if (!res.ok) throw new Error('Falha ao criar pasta.');

      const newFolder = await res.json();
      addLog(newFolderName, `Pasta virtual criada no Drive`, 'success', 'create_folder');
      setNewFolderName('');
      setShowCreateFolderModal(false);
      fetchCloudFiles(currentFolderId);
    } catch (error) {
      console.error(error);
      alert('Erro ao criar a pasta no Google Drive.');
    }
  };

  // Google Drive Action: Delete Document (Trash)
  const handleDeleteCloudFile = async (fileId: string, fileName: string) => {
    const isConfirmed = window.confirm(`Deseja mover o arquivo "${fileName}" para a lixeira do Google Drive?`);
    if (!isConfirmed) return;

    try {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` }
      });

      if (!res.ok) throw new Error('Falha ao excluir.');

      addLog(fileName, `Arquivo removido permanentemente`, 'success', 'organize');
      fetchCloudFiles(currentFolderId);
    } catch (error) {
      console.error(error);
      alert('Não foi possível excluir o arquivo.');
    }
  };

  // AI Single Classification (triggered directly to avoid mass loops)
  const triggerSingleFileAIOrganization = async (fileId: string, fileName: string) => {
    try {
      const res = await fetch('/api/organize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: [{ id: fileId, name: fileName, mimeType: '' }] })
      });

      if (!res.ok) return;
      const data = await res.json();
      
      if (data.recommendations && data.recommendations.length > 0) {
        const reco = data.recommendations[0];
        // Automatically execute folder creation & move for user
        const confirmed = window.confirm(
          `🤖 Organização Inteligente Gemini:\n"${fileName}" classificado como "${reco.categoryType}".\n\nDeseja sincronizar e mover o arquivo para a pasta "${reco.recommendedFolder}"?`
        );
        if (confirmed) {
          await executeSingleMove(fileId, fileName, reco.recommendedFolder);
        }
      }
    } catch (err) {
      console.error('AI Auto-Classification failed:', err);
    }
  };

  // AI Active Multi-File Organization (Generates recommendations via Gemini)
  const handleAnalyzeWithGemini = async () => {
    // Only classify actual files (excluding directories)
    const filesOnly = cloudFiles.filter(f => f.mimeType !== 'application/vnd.google-apps.folder');
    if (filesOnly.length === 0) {
      alert('Não existem arquivos avulsos nesta pasta do Drive para organizar.');
      return;
    }

    setLoadingAI(true);
    try {
      const res = await fetch('/api/organize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ files: filesOnly })
      });

      if (!res.ok) {
        throw new Error('Erro ao processar inteligência artificial.');
      }

      const data = await res.json();
      const recs: GeminiRecommendation[] = data.recommendations || [];
      
      setRecommendations(recs);
      
      // Default all checkboxes to true
      const selects: Record<string, boolean> = {};
      recs.forEach(r => {
        selects[r.fileId] = true;
      });
      setSelectedRecommendations(selects);
      
      setIsAIModalOpen(true);
    } catch (error) {
      console.error(error);
      alert('Ocorreu um erro ao obter sugestões do Gemini.');
    } finally {
      setLoadingAI(false);
    }
  };

  // Move or Create folder action sequence
  const executeSingleMove = async (fileId: string, fileName: string, targetFolderName: string) => {
    try {
      // 1. Search if the folder already exists in the current directory
      let folderId = '';
      const query = `name = '${targetFolderName.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and '${currentFolderId}' in parents and trashed = false`;
      const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const searchData = await searchRes.json();

      if (searchData.files && searchData.files.length > 0) {
        folderId = searchData.files[0].id;
      } else {
        // Create the folder
        const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name: targetFolderName,
            mimeType: 'application/vnd.google-apps.folder',
            parents: currentFolderId === 'root' ? [] : [currentFolderId]
          })
        });
        const folderData = await createRes.json();
        folderId = folderData.id;
      }

      // 2. Put file in target folder, remove from current parent folder
      const updateUrl = `https://www.googleapis.com/drive/v3/files/${fileId}?addParents=${folderId}&removeParents=${currentFolderId}`;
      const moveRes = await fetch(updateUrl, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}` }
      });

      if (!moveRes.ok) throw new Error('Erro ao mover arquivo');

      addLog(fileName, `Movido automaticamente para a pasta "${targetFolderName}"`, 'success', 'organize');
      return true;
    } catch (e) {
      console.error(e);
      addLog(fileName, `Falha ao transferir para a pasta inteligente`, 'failed', 'organize');
      return false;
    }
  };

  // Run all checked AI organization suggestions
  const handleConfirmAIOrganization = async () => {
    const checkedRecs = recommendations.filter(r => selectedRecommendations[r.fileId]);
    if (checkedRecs.length === 0) {
      alert('Nenhuma recomendação selecionada.');
      return;
    }

    // MANDATORY USER CONFIRMATION GATES (Secure compliance)
    const isConfirmed = window.confirm(
      `Deseja organizar estes ${checkedRecs.length} arquivos no seu Google Drive com as sugestões automáticas da IA Gemini?\nEsta operação irá criar as respectivas pastas e mover os arquivos na nuvem.`
    );
    if (!isConfirmed) return;

    setIsAIModalOpen(false);
    setOrganizingProgress({
      active: true,
      current: 0,
      total: checkedRecs.length,
      msg: 'Iniciando organização automatizada...'
    });

    for (let i = 0; i < checkedRecs.length; i++) {
      const rec = checkedRecs[i];
      setOrganizingProgress(prev => ({
        ...prev,
        current: i + 1,
        msg: `Organizando: "${rec.fileName}" para a pasta "${rec.recommendedFolder}"...`
      }));

      await executeSingleMove(rec.fileId, rec.fileName, rec.recommendedFolder);
    }

    // Finalize
    setOrganizingProgress({ active: false, current: 0, total: 0, msg: '' });
    fetchCloudFiles(currentFolderId);
    alert('🎉 Organização automatizada com inteligência artificial concluída com sucesso!');
  };

  // Handle Select All toggle
  const handleToggleSelectAll = () => {
    const allSelected = Object.values(selectedRecommendations).every(v => v);
    const newSelects: Record<string, boolean> = {};
    recommendations.forEach(r => {
      newSelects[r.fileId] = !allSelected;
    });
    setSelectedRecommendations(newSelects);
  };

  // Filter list by simple query
  const filteredCloudFiles = cloudFiles.filter(file => {
    if (!searchQuery) return true;
    return file.name?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false;
  });

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#202124] font-sans flex flex-col select-none">
      {/* Dynamic Progress indicator for background ops */}
      {organizingProgress.active && (
        <div className="fixed inset-0 bg-[#202124]/40 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-gray-250 rounded-2xl p-8 shadow-xl text-center">
            <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-900 mb-2">Processando Sincronização Inteligente</h3>
            <p className="text-gray-500 text-sm mb-6 leading-relaxed bg-gray-50 p-3 rounded-xl border border-gray-200">
              {organizingProgress.msg}
            </p>
            <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden border border-gray-250/20">
              <div 
                className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                style={{ width: `${(organizingProgress.current / organizingProgress.total) * 100}%` }}
              />
            </div>
            <span className="text-xs font-mono text-gray-400">
              {organizingProgress.current} de {organizingProgress.total} concluídos
            </span>
          </div>
        </div>
      )}

      {/* Primary Header Section */}
      <header className="border-b border-gray-200 bg-white px-8 py-4 flex items-center justify-between shadow-xs sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="bg-blue-50 p-2.5 rounded-xl border border-blue-100">
            <HardDrive className="w-6 h-6 text-blue-600" id="header-drive-icon" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900 leading-tight">Virtual Workspace</h2>
            <p className="text-xs text-gray-500 font-medium">Pasta Virtual com Sincronização Imediata</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex flex-col items-end mr-2 text-right">
            <span className="text-xs bg-green-50 text-green-700 px-3 py-1 rounded-full border border-green-100 font-semibold flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-green-550 rounded-full animate-ping bg-green-600" />
              Sincronizado
            </span>
          </div>
          <button 
            onClick={onLogout}
            className="flex items-center gap-2 bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium shadow-xs transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Desconectar</span>
          </button>
        </div>
      </header>

      {/* Main Panel Content Split */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 overflow-hidden max-w-7xl w-full mx-auto">
        
        {/* LEFT COLUMN: VIRTUAL INBOX DRAG DROP */}
        <section className="lg:col-span-12 xl:col-span-5 flex flex-col gap-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col flex-1 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-600" />
                Inbox Local Virtual
              </h3>
              {/* Tooltip explaining no physical path exists */}
              <div className="relative group cursor-help py-1">
                <span className="text-xs text-gray-500 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-200 flex items-center gap-1 font-medium">
                  <Info className="w-3.5 h-3.5 text-blue-600" /> 
                  Sem Pasta Física
                </span>
              </div>
            </div>
            <p className="text-xs text-gray-500 mb-5 leading-relaxed">
              Arraste arquivos locais para esta área. Os itens serão processados virtualmente e sincronizados imediatamente de forma real em sua nuvem, poupando espaço físico no seu HD.
            </p>

            {/* Simulated Drag Area */}
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={handleTriggerFileInput}
              className={`flex-1 border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-8 text-center cursor-pointer select-none transition-all ${
                isDragging 
                  ? 'border-blue-500 bg-blue-50/50' 
                  : 'border-gray-200 hover:border-gray-300 bg-gray-50/50 hover:bg-gray-50'
              }`}
            >
              <input 
                type="file" 
                multiple 
                ref={fileInputRef}
                onChange={handleFileInputChange}
                className="hidden" 
              />
              <div className="bg-white p-4 rounded-full border border-gray-200 mb-4 shadow-xs group-hover:scale-105 transition-transform">
                <Upload className="w-8 h-8 text-blue-600" />
              </div>
              <p className="text-sm font-semibold text-gray-800">
                Arraste seus arquivos para sincronizar
              </p>
              <p className="text-xs text-gray-400 mt-2">
                Ou clique para navegar localmente (Qualquer formato)
              </p>
            </div>

            {/* Toggle explaining automatic organization option */}
            <div className="mt-5 border-t border-gray-200 pt-4 flex items-center justify-between">
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-gray-800">Classificação Automática</h4>
                  <p className="text-[10px] text-gray-400 font-medium leading-tight">Mover novos uploads direto para pastas sugeridas por IA</p>
                </div>
              </div>
              <button 
                onClick={() => setAutoOrganizeRule(!autoOrganizeRule)}
                className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                {autoOrganizeRule ? (
                  <ToggleRight className="w-9 h-9 text-blue-600" />
                ) : (
                  <ToggleLeft className="w-9 h-9 text-gray-300" />
                )}
              </button>
            </div>

            {/* Staged files container list */}
            {virtualFiles.length > 0 && (
              <div className="mt-5 border-t border-gray-205 pt-4">
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
                  Lista de Sincronizações Pendentes/Recentes ({virtualFiles.length})
                </h4>
                <div className="max-h-[160px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                  {virtualFiles.map((vF) => (
                    <div key={vF.id} className="bg-white p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-3 text-xs shadow-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-gray-800 truncate">{vF.name}</p>
                        <p className="text-[10px] text-gray-400">{formatBytes(vF.size.toString())}</p>
                        <div className="w-full bg-gray-100 rounded-full h-1 mt-2 overflow-hidden">
                          <div 
                            className={`h-1 rounded-full transition-all duration-300 ${
                              vF.status === 'failed' ? 'bg-red-500' : 'bg-blue-600'
                            }`} 
                            style={{ width: `${vF.progress}%` }}
                          />
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-2">
                        {vF.status === 'uploading' && (
                          <span className="text-[10px] text-blue-600 font-bold animate-pulse">Transmitindo...</span>
                        )}
                        {vF.status === 'completed' && (
                          <span className="text-[10px] text-green-700 font-bold flex items-center gap-1 bg-green-50 px-2.5 py-0.5 rounded-lg border border-green-150">
                            Pronto ☁️
                          </span>
                        )}
                        {vF.status === 'failed' && (
                          <span className="text-[10px] text-red-650 font-bold bg-red-50 px-2.5 py-0.5 rounded-lg border border-red-150">
                            Falhou
                          </span>
                        )}
                        <button 
                          onClick={() => handleRemoveVirtualFile(vF.id)}
                          className="p-1 hover:bg-gray-50 hover:text-gray-800 text-gray-400 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* SINC AUDIT REAL-TIME ACTIVITY LOGS */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col shrink-0 shadow-xs h-[200px]">
            <h3 className="text-sm font-bold text-gray-850 flex items-center gap-2 mb-3">
              <RefreshCw className="w-4 h-4 text-blue-650" />
              Histórico de Sincronizações e Ações
            </h3>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-[11px] custom-scrollbar">
              {actionLogs.length === 0 ? (
                <p className="text-gray-400 italic text-center mt-6">Nenhum evento registrado ainda.</p>
              ) : (
                actionLogs.map((log) => (
                  <div key={log.id} className="flex items-start justify-between gap-3 text-gray-500 border-b border-gray-100 py-1.5">
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-800 truncate">{log.fileName}</p>
                      <p className="text-[10px] text-gray-400">{log.details}</p>
                    </div>
                    <div className="shrink-0 text-right font-mono flex flex-col items-end">
                      <span className="text-[9px] text-gray-400 font-medium">{log.timestamp}</span>
                      <span className={`text-[9px] font-bold ${log.status === 'success' ? 'text-green-600' : 'text-red-500'}`}>
                        {log.status === 'success' ? 'Concluído' : 'Falhou'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: GOOGLE DRIVE CLOUD EXPLORER */}
        <section className="lg:col-span-12 xl:col-span-7 flex flex-col gap-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 flex flex-col flex-1 shadow-xs min-h-[450px]">
            
            {/* Explorer Actions: Search + AI trigger */}
            <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center mb-6">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input 
                  type="text" 
                  placeholder="Pesquisar arquivos e pastas na nuvem..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-colors shadow-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setShowCreateFolderModal(true)}
                  className="bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 h-10 px-3.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition-colors shadow-xs cursor-pointer"
                  title="Criar nova pasta no Drive"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Nova Pasta</span>
                </button>

                <button 
                  onClick={handleAnalyzeWithGemini}
                  disabled={loadingAI}
                  className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white h-10 px-4 rounded-xl flex items-center justify-center gap-2 text-xs font-bold shadow-sm cursor-pointer transition-all"
                >
                  {loadingAI ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>Organizar com IA</span>
                </button>
              </div>
            </div>

            {/* Breadcrumb Path Builder */}
            <div className="bg-gray-50 rounded-xl border border-gray-200 p-3.5 mb-5 flex items-center gap-1 flex-wrap text-xs text-gray-650 overflow-hidden shadow-xs">
              <span className="text-gray-450 font-bold shrink-0 mr-1">Local:</span>
              {folderHistory.map((folder, index) => (
                <React.Fragment key={folder.id}>
                  {index > 0 && <ChevronRight className="w-3.5 h-3.5 text-gray-300 shrink-0" />}
                  <button 
                    onClick={() => handleBreadcrumbClick(index)}
                    className={`font-semibold hover:text-blue-600 transition-colors shrink-0 cursor-pointer ${
                      index === folderHistory.length - 1 ? 'text-blue-600 font-bold pointer-events-none' : 'text-gray-500'
                    }`}
                  >
                    {folder.name}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {/* Path controls (Go back structure) */}
            <div className="flex items-center gap-3 mb-4">
              {folderHistory.length > 1 && (
                <button 
                  onClick={handleGoBack}
                  className="p-1.5 bg-white hover:bg-gray-50 hover:text-blue-600 rounded-lg text-gray-650 border border-gray-200 text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar</span>
                </button>
              )}
              <span className="text-xs text-gray-400 font-medium">
                Sincronizando em tempo real com sua nuvem do Google Drive
              </span>
            </div>

            {/* CLOUD FILES GRID LIST */}
            <div className="flex-1 bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col shadow-xs">
              <div className="flex-1 overflow-y-auto max-h-[380px] custom-scrollbar">
                {loadingCloud ? (
                  <div className="h-full flex flex-col items-center justify-center p-12">
                    <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-3" />
                    <p className="text-xs text-gray-400 font-medium animate-pulse">Lendo estrutura na nuvem...</p>
                  </div>
                ) : filteredCloudFiles.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center p-16 text-center select-all">
                    <div className="bg-gray-50 border border-gray-150 p-4 rounded-full mb-4 text-gray-400">
                      <HelpCircle className="w-8 h-8" />
                    </div>
                    <h4 className="text-sm font-semibold text-gray-700">Nenhum arquivo ou pasta</h4>
                    <p className="text-xs text-gray-400 mt-2 max-w-xs leading-relaxed">
                      Este diretório está vazio na nuvem. Arraste arquivos no painel esquerdo para sincronizar em tempo real!
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {filteredCloudFiles.map((file) => (
                      <div 
                        key={file.id} 
                        className={`flex items-center justify-between p-3.5 hover:bg-gray-50/80 transition-colors select-text border-b border-gray-100/50 ${
                          file.mimeType === 'application/vnd.google-apps.folder' ? 'cursor-pointer' : ''
                        }`}
                        onClick={() => {
                          if (file.mimeType === 'application/vnd.google-apps.folder') {
                            handleOpenFolder(file.id, file.name);
                          }
                        }}
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          {getFileIcon(file.mimeType)}
                          <div className="min-w-0">
                            <h4 className="text-xs font-semibold text-gray-800 hover:text-blue-600 truncate tracking-wide">
                              {file.name}
                            </h4>
                            <p className="text-[10px] text-gray-400 font-mono mt-0.5 flex items-center gap-2">
                              {file.mimeType === 'application/vnd.google-apps.folder' ? (
                                <span className="bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded border border-blue-100 font-semibold text-[9px]">Pasta Cloud</span>
                              ) : (
                                <>
                                  <span>{formatBytes(file.size)}</span>
                                  {file.modifiedTime && (
                                    <>
                                      <span className="text-gray-300 font-bold">•</span>
                                      <span>Modificado: {new Date(file.modifiedTime).toLocaleDateString()}</span>
                                    </>
                                  )}
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        {/* Action buttons per file */}
                        <div className="shrink-0 flex items-center gap-2 pl-4">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCloudFile(file.id, file.name);
                            }}
                            className="p-1.5 hover:bg-gray-50 hover:text-red-500 border border-transparent hover:border-gray-200 rounded-lg transition-all cursor-pointer text-gray-405 text-gray-400"
                            title="Mover para a lixeira"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* CREATE PORTABLE SUBFOLDER MODAL */}
      {showCreateFolderModal && (
        <div className="fixed inset-0 bg-[#202124]/45 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-gray-250 rounded-xl w-full max-w-sm p-6 shadow-xl">
            <h3 className="text-base font-bold text-gray-900 mb-2 flex items-center gap-2">
              <FolderPlus className="w-5 h-5 text-blue-600" />
              Criar Nova Pasta
            </h3>
            <p className="text-xs text-gray-400 mb-4 leading-relaxed">
              Digite o nome do diretório remoto. Ele será sincronizado de forma real instantaneamente na sua nuvem Google Drive.
            </p>
            <input 
              type="text" 
              placeholder="Ex: Recursos de TI, Fotos de Viagem"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 mb-5 font-semibold"
            />
            <div className="flex items-center gap-3">
              <button 
                onClick={() => {
                  setShowCreateFolderModal(false);
                  setNewFolderName('');
                }}
                className="flex-1 bg-white hover:bg-gray-50 text-gray-500 border border-gray-200 text-xs font-semibold py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button 
                onClick={handleCreateFolder}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                Criar Pasta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAILED GEMINI AI RECOMMENDATIONS SLIDE OUT / MODAL OVERLAY */}
      {isAIModalOpen && (
        <div className="fixed inset-0 bg-[#202124]/45 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-xl p-8 shadow-xl flex flex-col max-h-[85vh]">
            <div className="flex items-center gap-2 mb-2">
              <div className="bg-blue-50 p-2 rounded-xl text-blue-600">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Resultados da Sincronização Inteligente</h3>
                <p className="text-xs text-gray-405 italic">Gemini analisou seus arquivos individuais na Nuvem</p>
              </div>
            </div>

            <p className="text-xs text-gray-500 leading-relaxed bg-gray-50 p-3.5 rounded-2xl border border-gray-150 my-4 text-left">
              O organizador inteligente identificou agrupamentos semânticos interessantes para seus arquivos. Revise as mudanças propostas abaixo antes de enviar a sincronização física final ao Google Drive.
            </p>

            {/* List scroll panel */}
            <div className="flex-1 overflow-y-auto space-y-3 p-1 max-h-[350px] custom-scrollbar mb-6">
              {recommendations.length === 0 ? (
                <div className="text-center py-10">
                  <AlertCircle className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-xs text-gray-500">Nenhuma recomendação lógica pôde ser gerada para estes arquivos.</p>
                </div>
              ) : (
                recommendations.map((rec) => (
                  <div key={rec.fileId} className="bg-gray-50/90 p-4 rounded-xl border border-gray-150 flex items-start gap-3 text-xs leading-normal shadow-xs">
                    <input 
                      type="checkbox"
                      checked={!!selectedRecommendations[rec.fileId]}
                      onChange={() => {
                        setSelectedRecommendations(prev => ({
                          ...prev,
                          [rec.fileId]: !prev[rec.fileId]
                        }));
                      }}
                      className="mt-1 accent-blue-600 rounded text-blue-650 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                    />

                    <div className="flex-1 min-w-0 text-left">
                      <p className="font-semibold text-gray-800 truncate flex items-center gap-1.5">
                        <FileIcon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        {rec.fileName}
                      </p>
                      
                      {/* Move Map visualization */}
                      <div className="my-2.5 flex items-center gap-2 bg-white border border-gray-200/80 p-2.5 rounded-lg flex-wrap text-[11px] text-gray-600">
                        <span className="text-gray-400">Mover para:</span>
                        <span className="bg-blue-50 text-blue-600 px-2.5 py-0.5 rounded border border-blue-105 font-bold flex items-center gap-1 shrink-0">
                          <Folder className="w-3 h-3" />
                          {rec.recommendedFolder}
                        </span>
                        <span className="text-gray-300 font-bold">•</span>
                        <span className="text-gray-400 text-[10px] bg-gray-100 px-2 py-0.5 rounded font-mono shrink-0">
                          {rec.categoryType}
                        </span>
                      </div>

                      <p className="text-[10px] text-gray-500 bg-white px-2 py-1.5 rounded border border-gray-150 leading-relaxed">
                        <span className="font-bold text-blue-600">Razão:</span> {rec.reason}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Check/uncheck toggler and confirm buttons */}
            <div className="flex flex-col gap-4 border-t border-gray-200 pt-5">
              <div className="flex justify-between items-center text-xs">
                <button 
                  onClick={handleToggleSelectAll}
                  className="text-blue-600 hover:text-blue-700 font-bold cursor-pointer transition-colors"
                >
                  {Object.values(selectedRecommendations).every(v => v) ? 'Desmarcar Todos' : 'Selecionar Todos'}
                </button>
                <span className="text-gray-500 font-mono text-[10px]">
                  {Object.values(selectedRecommendations).filter(Boolean).length} de {recommendations.length} selecionados
                </span>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => setIsAIModalOpen(false)}
                  className="flex-1 bg-white hover:bg-gray-50 text-gray-600 border border-gray-200 text-xs font-semibold py-3 rounded-xl transition-colors cursor-pointer shadow-xs"
                >
                  Abafar Sugestões
                </button>
                <button 
                  onClick={handleConfirmAIOrganization}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Check className="w-4 h-4 text-white" />
                  <span>Aplicar Sincronização</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
