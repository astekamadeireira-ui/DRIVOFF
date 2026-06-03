/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
}

export interface DriveFolder {
  id: string;
  name: string;
}

export interface VirtualFile {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  status: 'queued' | 'uploading' | 'completed' | 'failed';
  progress: number;
  uploadedUrl?: string;
}

export interface GeminiRecommendation {
  fileId: string;
  fileName: string;
  recommendedFolder: string;
  categoryType: string;
  reason: string;
}

export interface ActionLog {
  id: string;
  timestamp: string;
  fileName: string;
  action: 'upload' | 'organize' | 'create_folder';
  details: string;
  status: 'success' | 'failed';
}

export interface AutoRule {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  type: 'mime' | 'name' | 'ai';
  targetFolder: string;
  condition: string;
}
