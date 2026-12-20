import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { IconName, VfsNode, WindowInstance } from '../../types/os';
import { useOSStore } from '../../state/useOSStore';
import { Win98Icon } from '../../components/icons/Win98Icons';
import { vfs } from '../../filesystem/vfs';
import {
  clearCachedAccessToken,
  diagnoseGoogleAuthIssue,
  getGoogleOAuthPublicInfo,
  googleDirectSignIn,
  googleLogout,
  googleSignIn,
  initGoogleAuth,
  isLikelyMobileOrEmbeddedBrowser,
} from '../../utils/googleAuth';
import {
  createDriveFolder,
  deleteDriveFilePermanently,
  downloadDriveFile,
  DriveAboutInfo,
  DriveApiError,
  DriveFileItem,
  DrivePreviewData,
  FOLDER_MIME,
  formatDriveBytes,
  formatDriveDate,
  getDriveAbout,
  getFriendlyMimeLabel,
  isDriveFolder,
  isTextLikeFile,
  listDriveFiles,
  listDriveFolders,
  loadDriveFilePreview,
  moveDriveFile,
  overwriteDriveFile,
  renameDriveFile,
  trashDriveFile,
  triggerBlobDownload,
  uploadDriveFile,
} from '../../utils/googleDriveClient';

interface CloudStorageAppProps {
  win: WindowInstance;
}

interface BreadcrumbItem {
  id: string;
  name: string;
}

interface PendingUpload {
  name: string;
  blob: Blob;
  mimeType: string;
  parentId: string;
}

type ModalState =
  | null
  | { type: 'new-folder'; name: string }
  | { type: 'rename'; file: DriveFileItem; name: string }
  | { type: 'delete'; files: DriveFileItem[]; mode: 'trash' | 'delete' }
  | {
      type: 'move';
      file: DriveFileItem;
      folders: DriveFileItem[];
      targetFolderId: string;
      loading: boolean;
    }
  | { type: 'overwrite'; pending: PendingUpload; existing: DriveFileItem }
  | { type: 'save-local'; nodes: VfsNode[]; selectedNodeId: string }
  | { type: 'restore-local'; file: DriveFileItem; targetFolderId: string }
  | {
      type: 'preview';
      file: DriveFileItem;
      loading: boolean;
      error?: string;
      data?: DrivePreviewData;
    };

function pickIconForDriveItem(file: DriveFileItem): IconName {
  if (file.mimeType === FOLDER_MIME) return 'folder';
  if (file.mimeType.startsWith('image/') || file.mimeType === 'application/vnd.google-apps.drawing') {
    return 'file-image';
  }
  if (file.mimeType.startsWith('audio/')) return 'file-audio';
  if (file.mimeType === 'text/html') return 'file-html';
  if (
    file.mimeType === 'application/vnd.google-apps.document' ||
    file.mimeType === 'application/vnd.google-apps.spreadsheet' ||
    file.mimeType === 'application/vnd.google-apps.presentation' ||
    file.mimeType === 'application/pdf'
  ) {
    return 'file-doc';
  }
  if (isTextLikeFile(file.name, file.mimeType)) return 'file-text';
  return 'file-unknown';
}

function getUniqueCopyName(desiredName: string, existingNames: Set<string>): string {
  if (!existingNames.has(desiredName.toLowerCase())) return desiredName;
  const dotIdx = desiredName.lastIndexOf('.');
  const base = dotIdx > 0 ? desiredName.slice(0, dotIdx) : desiredName;
  const ext = dotIdx > 0 ? desiredName.slice(dotIdx) : '';
  let i = 2;
  while (existingNames.has(`${base} (${i})${ext}`.toLowerCase())) i++;
  return `${base} (${i})${ext}`;
}

async function vfsNodeToBlob(node: VfsNode): Promise<{ blob: Blob; mimeType: string }> {
  const content = node.content ?? '';
  if (content.startsWith('data:')) {
    const res = await fetch(content);
    const blob = await res.blob();
    return { blob, mimeType: node.mimeType || blob.type || 'application/octet-stream' };
  }
  if (content.startsWith('/src/assets/') || content.startsWith('/assets/')) {
    const res = await fetch(content);
    if (!res.ok) {
      throw new Error(`Could not read local asset "${node.name}".`);
    }
    const blob = await res.blob();
    return { blob, mimeType: node.mimeType || blob.type || 'application/octet-stream' };
  }
  const mimeType = node.mimeType || 'text/plain';
  return { blob: new Blob([content], { type: mimeType }), mimeType };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file data.'));
    reader.readAsDataURL(blob);
  });
}

export const CloudStorageApp: React.FC<CloudStorageAppProps> = ({ win }) => {
  const bumpVfsVersion = useOSStore((s) => s.bumpVfsVersion);
  const vfsVersion = useOSStore((s) => s.vfsVersion);
  const edition = useOSStore((s) => s.preferences.windowsEdition);

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [authHint, setAuthHint] = useState<string | null>(null);
  const [canTryDirectSignIn, setCanTryDirectSignIn] = useState(false);

  const [about, setAbout] = useState<DriveAboutInfo | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([{ id: 'root', name: 'My Drive' }]);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [viewMode, setViewMode] = useState<'details' | 'icons'>('details');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [modal, setModal] = useState<ModalState>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewObjectUrlRef = useRef<string | null>(null);

  const currentFolder = breadcrumbs[breadcrumbs.length - 1] ?? { id: 'root', name: 'My Drive' };

  const revokePreviewUrl = useCallback(() => {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => revokePreviewUrl();
  }, [revokePreviewUrl]);

  const handleAuthExpired = useCallback(
    (message = 'Your Google Drive session expired. Please sign in again.') => {
      clearCachedAccessToken();
      revokePreviewUrl();
      setToken(null);
      setNeedsAuth(true);
      setModal(null);
      setAuthNotice(message);
    },
    [revokePreviewUrl]
  );

  const handleDriveError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof DriveApiError && err.isAuthError) {
        handleAuthExpired();
        return;
      }
      const msg = err instanceof Error ? err.message : fallbackMessage;
      setErrorMsg(msg || fallbackMessage);
    },
    [handleAuthExpired]
  );

  const loadAccountInfo = useCallback(
    async (activeToken: string) => {
      try {
        const info = await getDriveAbout(activeToken);
        setAbout(info);
      } catch (err) {
        if (err instanceof DriveApiError && err.isAuthError) {
          handleAuthExpired();
        }
      }
    },
    [handleAuthExpired]
  );

  const fetchFiles = useCallback(
    async (
      activeToken: string,
      folderId: string,
      searchQuery: string,
      pageToken?: string,
      append = false
    ) => {
      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoadingFiles(true);
        setErrorMsg(null);
      }

      try {
        const res = await listDriveFiles(activeToken, {
          folderId,
          searchQuery,
          pageToken,
          pageSize: 50,
        });
        setFiles((prev) => (append ? [...prev, ...res.files] : res.files));
        setNextPageToken(res.nextPageToken);
        if (!append) {
          setSelectedIds([]);
        }
      } catch (err) {
        handleDriveError(err, 'Unable to load files from Google Drive.');
      } finally {
        setIsLoadingFiles(false);
        setIsLoadingMore(false);
      }
    },
    [handleDriveError]
  );

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setAbout(null);
        setFiles([]);
        setSelectedIds([]);
        setBreadcrumbs([{ id: 'root', name: 'My Drive' }]);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!token || needsAuth) return;
    void loadAccountInfo(token);
  }, [token, needsAuth, loadAccountInfo]);

  useEffect(() => {
    if (!token || needsAuth) return;
    void fetchFiles(token, currentFolder.id, activeSearch);
  }, [token, needsAuth, currentFolder.id, activeSearch, fetchFiles]);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setAuthErrorCode(null);
    setAuthHint(null);
    setCanTryDirectSignIn(false);
    setErrorMsg(null);
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setToken(res.accessToken);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      setAuthErrorCode(code || null);
      if (code === 'auth/popup-blocked') {
        setAuthNotice('Pop-up was blocked by your browser. Please allow pop-ups and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthNotice('This domain is not authorized for Google sign-in in Firebase Authentication.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthNotice('Sign-in was cancelled or closed before completing.');
      } else {
        setAuthNotice(
          err instanceof Error
            ? err.message
            : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
        );
      }

      setIsLoggingIn(false);

      const diag = await diagnoseGoogleAuthIssue();
      const oauthInfo = getGoogleOAuthPublicInfo();
      if (diag.isAuthorizedDomain === false && diag.hostname) {
        setAuthHint(
          `"${diag.hostname}" is not listed in Firebase Authentication → Settings → Authorized domains (project "${oauthInfo.projectId}"). Add this domain in Firebase Console, or open Cloud Storage on https://windowsweb.ai.studio.`
        );
        setCanTryDirectSignIn(false);
      } else if (!diag.configReachable) {
        setAuthHint(
          'Your browser or VPN could not reach Firebase Identity Toolkit (www.googleapis.com), which can make the sign-in window show "The requested action is invalid." Check your VPN/ad-blocker, or try Direct Google Sign-In below.'
        );
        setCanTryDirectSignIn(true);
      } else if (diag.isMobileOrCustomTab) {
        setAuthHint(
          'If the pop-up showed "The requested action is invalid." inside a mobile or in-app tab, try Direct Google Sign-In below or open this page directly in Chrome.'
        );
        setCanTryDirectSignIn(true);
      } else {
        setAuthHint(
          `If the Firebase sign-in window displayed an error, try Direct Google Sign-In below (ensure "${oauthInfo.origin}" is added under Authorized JavaScript origins on OAuth client "${oauthInfo.oAuthClientId}" in project "${oauthInfo.projectId}").`
        );
        setCanTryDirectSignIn(true);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDirectSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setAuthErrorCode(null);
    setAuthHint(null);
    setErrorMsg(null);
    try {
      const res = await googleDirectSignIn();
      setUser(res.user);
      setToken(res.accessToken);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
      setCanTryDirectSignIn(false);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      setAuthErrorCode(code || null);
      setAuthNotice(
        err instanceof Error
          ? err.message
          : 'Direct Google Sign-In could not be completed. Please try again.'
      );
      const isPopupOrOriginError =
        code === 'gis/popup_closed' ||
        code === 'gis/popup_failed_to_open' ||
        code === 'origin_mismatch' ||
        code === 'access_denied';
      if (isPopupOrOriginError) {
        const oauthInfo = getGoogleOAuthPublicInfo();
        const originHint = `If the popup showed Error 400 (origin_mismatch), add "${oauthInfo.origin}" (without trailing slash) to Authorized JavaScript origins for OAuth Client ID "${oauthInfo.oAuthClientId}" in Google Cloud project "${oauthInfo.projectId}" and click Save (changes can take a few minutes to apply).`;
        setAuthHint(
          isLikelyMobileOrEmbeddedBrowser()
            ? `${originHint} On mobile, also try opening this site directly in standard Chrome with pop-ups enabled.`
            : originHint
        );
        setCanTryDirectSignIn(true);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    revokePreviewUrl();
    setModal(null);
    setStatusNotice(null);
    setErrorMsg(null);
    setAuthNotice(null);
    setAuthErrorCode(null);
    setAuthHint(null);
    setCanTryDirectSignIn(false);
    await googleLogout();
    setUser(null);
    setToken(null);
    setAbout(null);
    setFiles([]);
    setSelectedIds([]);
    setBreadcrumbs([{ id: 'root', name: 'My Drive' }]);
    setSearchInput('');
    setActiveSearch('');
    setNeedsAuth(true);
  };

  const selectedFiles = useMemo(
    () => files.filter((f) => selectedIds.includes(f.id)),
    [files, selectedIds]
  );

  const primarySelected = selectedFiles.length === 1 ? selectedFiles[0] : null;

  const refreshCurrent = useCallback(async () => {
    if (!token) return;
    setStatusNotice(null);
    await Promise.all([
      loadAccountInfo(token),
      fetchFiles(token, currentFolder.id, activeSearch),
    ]);
  }, [token, currentFolder.id, activeSearch, fetchFiles, loadAccountInfo]);

  const openFolder = (folder: DriveFileItem) => {
    setActiveSearch('');
    setSearchInput('');
    setStatusNotice(null);
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const navigateBreadcrumb = (index: number) => {
    setActiveSearch('');
    setSearchInput('');
    setStatusNotice(null);
    setBreadcrumbs((prev) => prev.slice(0, index + 1));
  };

  const goUpFolder = () => {
    if (activeSearch) {
      setActiveSearch('');
      setSearchInput('');
      return;
    }
    if (breadcrumbs.length > 1) {
      setBreadcrumbs((prev) => prev.slice(0, -1));
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusNotice(null);
    setActiveSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveSearch('');
  };

  const toggleSelect = (id: string, multi: boolean) => {
    setSelectedIds((prev) => {
      if (!multi) return [id];
      return prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    });
  };

  const performUploadWithConflictCheck = async (uploads: PendingUpload[]) => {
    if (!token || uploads.length === 0) return;

    // Check first conflict against visible items in the target folder when not searching
    if (!activeSearch && uploads.length === 1) {
      const target = uploads[0];
      const existing = files.find(
        (f) => !isDriveFolder(f) && f.name.toLowerCase() === target.name.toLowerCase()
      );
      if (existing) {
        setModal({ type: 'overwrite', pending: target, existing });
        return;
      }
    }

    setIsBusy(true);
    setErrorMsg(null);
    let uploadedCount = 0;
    try {
      for (const item of uploads) {
        await uploadDriveFile(token, {
          name: item.name,
          blob: item.blob,
          mimeType: item.mimeType,
          parentId: item.parentId,
        });
        uploadedCount++;
      }
      setStatusNotice(
        uploadedCount === 1
          ? `Uploaded "${uploads[0].name}" to ${currentFolder.name}.`
          : `Uploaded ${uploadedCount} files to ${currentFolder.name}.`
      );
      await refreshCurrent();
    } catch (err) {
      handleDriveError(err, 'Failed to upload file(s) to Google Drive.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (picked.length === 0) return;
    const uploads: PendingUpload[] = picked.map((f) => ({
      name: f.name,
      blob: f,
      mimeType: f.type || 'application/octet-stream',
      parentId: currentFolder.id,
    }));
    await performUploadWithConflictCheck(uploads);
  };

  const handleConfirmOverwrite = async (mode: 'overwrite' | 'copy') => {
    if (!token || !modal || modal.type !== 'overwrite') return;
    const { pending, existing } = modal;
    setModal(null);
    setIsBusy(true);
    setErrorMsg(null);
    try {
      if (mode === 'overwrite') {
        await overwriteDriveFile(token, existing.id, pending.blob, pending.mimeType);
        setStatusNotice(`Updated "${existing.name}" in Google Drive.`);
      } else {
        const names = new Set(files.map((f) => f.name.toLowerCase()));
        const copyName = getUniqueCopyName(pending.name, names);
        await uploadDriveFile(token, {
          name: copyName,
          blob: pending.blob,
          mimeType: pending.mimeType,
          parentId: pending.parentId,
        });
        setStatusNotice(`Uploaded as "${copyName}".`);
      }
      await refreshCurrent();
    } catch (err) {
      handleDriveError(err, 'Failed to save file to Google Drive.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !modal || modal.type !== 'new-folder') return;
    const name = modal.name.trim();
    if (!name) return;
    setModal(null);
    setIsBusy(true);
    setErrorMsg(null);
    try {
      await createDriveFolder(token, name, currentFolder.id);
      setStatusNotice(`Created folder "${name}".`);
      await refreshCurrent();
    } catch (err) {
      handleDriveError(err, 'Could not create folder.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !modal || modal.type !== 'rename') return;
    const nextName = modal.name.trim();
    const targetFile = modal.file;
    if (!nextName || nextName === targetFile.name) {
      setModal(null);
      return;
    }
    setModal(null);
    setIsBusy(true);
    setErrorMsg(null);
    try {
      await renameDriveFile(token, targetFile.id, nextName);
      setStatusNotice(`Renamed "${targetFile.name}" to "${nextName}".`);
      await refreshCurrent();
    } catch (err) {
      handleDriveError(err, 'Could not rename item.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!token || !modal || modal.type !== 'delete') return;
    const { files: targets, mode } = modal;
    setModal(null);
    setIsBusy(true);
    setErrorMsg(null);
    let done = 0;
    try {
      for (const item of targets) {
        if (mode === 'delete') {
          await deleteDriveFilePermanently(token, item.id);
        } else {
          await trashDriveFile(token, item.id);
        }
        done++;
      }
      setStatusNotice(
        mode === 'delete'
          ? `Permanently deleted ${done} item(s).`
          : `Moved ${done} item(s) to Google Drive Trash.`
      );
      await refreshCurrent();
    } catch (err) {
      handleDriveError(err, mode === 'delete' ? 'Failed to delete item(s).' : 'Failed to move item(s) to Trash.');
    } finally {
      setIsBusy(false);
    }
  };

  const openMoveModal = async (file: DriveFileItem) => {
    if (!token) return;
    setModal({
      type: 'move',
      file,
      folders: [],
      targetFolderId: 'root',
      loading: true,
    });
    try {
      const folders = await listDriveFolders(token);
      setModal({
        type: 'move',
        file,
        folders: folders.filter((f) => f.id !== file.id),
        targetFolderId: 'root',
        loading: false,
      });
    } catch (err) {
      setModal(null);
      handleDriveError(err, 'Could not load destination folders.');
    }
  };

  const handleConfirmMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !modal || modal.type !== 'move') return;
    const { file, targetFolderId } = modal;
    setModal(null);
    setIsBusy(true);
    setErrorMsg(null);
    try {
      await moveDriveFile(token, file.id, targetFolderId, file.parents ?? []);
      setStatusNotice(`Moved "${file.name}".`);
      await refreshCurrent();
    } catch (err) {
      handleDriveError(err, 'Could not move item.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownload = async (file: DriveFileItem) => {
    if (!token || isDriveFolder(file)) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const dl = await downloadDriveFile(token, file, false);
      triggerBlobDownload(dl.blob, dl.fileName);
      setStatusNotice(`Downloaded "${dl.fileName}".`);
    } catch (err) {
      handleDriveError(err, `Could not download "${file.name}".`);
    } finally {
      setIsBusy(false);
    }
  };

  const openPreview = async (file: DriveFileItem) => {
    if (!token) return;
    if (isDriveFolder(file)) {
      openFolder(file);
      return;
    }
    revokePreviewUrl();
    setModal({ type: 'preview', file, loading: true });
    try {
      const data = await loadDriveFilePreview(token, file);
      if (data.objectUrl) {
        previewObjectUrlRef.current = data.objectUrl;
      }
      setModal({ type: 'preview', file, loading: false, data });
    } catch (err) {
      if (err instanceof DriveApiError && err.isAuthError) {
        handleAuthExpired();
        return;
      }
      setModal({
        type: 'preview',
        file,
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to preview this file.',
      });
    }
  };

  const closeModal = () => {
    if (modal?.type === 'preview') {
      revokePreviewUrl();
    }
    setModal(null);
  };

  const openSaveLocalModal = () => {
    void vfsVersion;
    const localFiles = vfs
      .getAllNodes()
      .filter((n) => n.type === 'file' && !n.trashed && n.parentId !== 'dir-games')
      .sort((a, b) => a.name.localeCompare(b.name));
    setModal({
      type: 'save-local',
      nodes: localFiles,
      selectedNodeId: localFiles[0]?.id ?? '',
    });
  };

  const handleConfirmSaveLocal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal || modal.type !== 'save-local' || !modal.selectedNodeId) return;
    const node = modal.nodes.find((n) => n.id === modal.selectedNodeId);
    setModal(null);
    if (!node) return;
    try {
      const { blob, mimeType } = await vfsNodeToBlob(node);
      await performUploadWithConflictCheck([
        {
          name: node.name,
          blob,
          mimeType,
          parentId: currentFolder.id,
        },
      ]);
    } catch (err) {
      handleDriveError(err, `Failed to read local file "${node.name}".`);
    }
  };

  const handleConfirmRestoreLocal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !modal || modal.type !== 'restore-local') return;
    const { file, targetFolderId } = modal;
    setModal(null);
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const dl = await downloadDriveFile(token, file, true);
      if (dl.blob.size > 4 * 1024 * 1024) {
        setErrorMsg(`"${dl.fileName}" exceeds 4 MB for local desktop storage. Use Download instead.`);
        return;
      }
      if (isTextLikeFile(dl.fileName, dl.mimeType) || dl.mimeType === 'text/csv') {
        const text = await dl.blob.text();
        await vfs.createFile(targetFolderId, dl.fileName, text, dl.mimeType);
      } else if (dl.mimeType.startsWith('image/')) {
        const dataUrl = await blobToDataUrl(dl.blob);
        await vfs.createFile(targetFolderId, dl.fileName, dataUrl, dl.mimeType);
      } else {
        setErrorMsg(
          `"${dl.fileName}" is a binary file type (${getFriendlyMimeLabel(dl.mimeType)}). Use Download to save it to your device.`
        );
        return;
      }
      bumpVfsVersion();
      const folderLabel = targetFolderId === 'dir-desktop' ? 'C:\\Desktop' : 'C:\\My Documents';
      setStatusNotice(`Restored "${dl.fileName}" to ${folderLabel}.`);
    } catch (err) {
      handleDriveError(err, `Failed to restore "${file.name}" to local storage.`);
    } finally {
      setIsBusy(false);
    }
  };

  // Compute quota stats
  const quotaUsage = Number(about?.storageQuota?.usage ?? 0);
  const quotaLimit = Number(about?.storageQuota?.limit ?? 0);
  const quotaPct = quotaLimit > 0 ? Math.min(100, Math.round((quotaUsage / quotaLimit) * 100)) : 0;

  // Keep win referenced cleanly
  void win;

  const isModern = edition === 'win10' || edition === 'win11';

  // Auth loading state
  if (isCheckingAuth) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[var(--win-face)] text-[var(--win-text)] p-6 gap-3">
        <Win98Icon name="cloud-drive" size={40} />
        <div className="text-[12px] font-bold">Connecting to Cloud Storage...</div>
        <div className="w-[180px] h-[10px] win98-sunken overflow-hidden">
          <div className="h-full w-full win98-boot-strip" />
        </div>
      </div>
    );
  }

  // Signed-out connect screen (never displays fake or seeded Drive files)
  if (needsAuth) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[var(--win-face)] text-[var(--win-text)] p-5 overflow-auto">
        <div
          className={`w-full max-w-[440px] p-5 sm:p-6 flex flex-col items-center text-center gap-4 ${
            isModern ? 'bg-white border border-black/10 rounded-win11 shadow-sm' : 'win98-panel'
          }`}
        >
          <div className="flex items-center gap-3">
            <Win98Icon name="cloud-drive" size={44} />
            <div className="text-left">
              <div className="text-[15px] font-bold leading-tight">Windows 98 Cloud Storage</div>
              <div className="text-[11px] opacity-75">Personal Google Drive Integration</div>
            </div>
          </div>

          <p className="text-[11.5px] leading-relaxed max-w-[380px]">
            Sign in with your Google account to browse, search, upload, download, and organize your personal
            Google Drive files right inside Windows 98 Web.
          </p>

          <div className="w-full win98-sunken bg-[var(--win-window-bg)] p-3 text-left text-[11px] space-y-1.5">
            <div className="font-bold text-[11px]">What connecting unlocks:</div>
            <ul className="list-disc pl-4 space-y-1">
              <li>Browse folders, preview images, PDFs, and text documents</li>
              <li>Create folders, upload files, rename, move, and delete with confirmation</li>
              <li>Back up local desktop files to Drive and restore them to My Documents</li>
              <li>Keep local profiles and IndexedDB files completely separate and preserved</li>
            </ul>
          </div>

          {authNotice && (
            <div
              role="alert"
              className="w-full border border-[#c00000] bg-[#fff0f0] text-[#800000] px-3 py-2 text-[11px] text-left space-y-1.5"
            >
              <div className="font-bold">{authNotice}</div>
              {authHint && <div className="text-[10.5px] leading-snug text-[#5a1a1a]">{authHint}</div>}
              {authErrorCode && (
                <div className="text-[10px] opacity-75 font-mono">Code: {authErrorCode}</div>
              )}
              {canTryDirectSignIn && (
                <div className="pt-1">
                  <button
                    type="button"
                    className="win98-btn px-2.5 py-1 text-[11px] text-[var(--win-text)]"
                    onClick={() => void handleDirectSignIn()}
                    disabled={isLoggingIn}
                  >
                    Try Direct Google Sign-In
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            className="gsi-material-button"
            onClick={handleSignIn}
            disabled={isLoggingIn}
          >
            <div className="gsi-material-button-state" />
            <div className="gsi-material-button-content-wrapper">
              <div className="gsi-material-button-icon">
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  style={{ display: 'block' }}
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              </div>
              <span className="gsi-material-button-contents">
                {isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
              </span>
            </div>
          </button>

          <div className="text-[10px] opacity-70">
            Access tokens stay in memory for this session only and are cleared when you sign out.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[var(--win-face)] text-[var(--win-text)] relative select-none">
      {/* Hidden device file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Account & Storage Quota Bar */}
      <div className="px-2 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--win-shadow)]">
        <div className="flex items-center gap-2 min-w-0">
          {about?.user?.photoLink ? (
            <img
              src={about.user.photoLink}
              alt=""
              className="w-[22px] h-[22px] object-cover border border-[var(--win-shadow)] shrink-0"
              style={{ borderRadius: isModern ? '9999px' : '0' }}
            />
          ) : (
            <Win98Icon name="users" size={20} />
          )}
          <div className="min-w-0">
            <div className="text-[11px] font-bold truncate">
              {about?.user?.displayName || user?.displayName || 'Google Drive Account'}
            </div>
            <div className="text-[10px] opacity-75 truncate">
              {about?.user?.emailAddress || user?.email || ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {about?.storageQuota && (
            <div className="flex items-center gap-1.5 text-[10px]" title="Google Drive storage usage">
              <div className="w-[82px] h-[10px] win98-sunken bg-[var(--win-window-bg)] overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${quotaPct}%`,
                    backgroundColor: quotaPct > 85 ? '#c00000' : 'var(--win-select)',
                  }}
                />
              </div>
              <span className="tabular-nums whitespace-nowrap">
                {formatDriveBytes(quotaUsage)}
                {quotaLimit > 0 ? ` / ${formatDriveBytes(quotaLimit)}` : ''}
              </span>
            </div>
          )}
          <button
            type="button"
            className="win98-btn px-2 py-[2px] text-[11px]"
            onClick={handleSignOut}
            disabled={isBusy}
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Primary Action Toolbar */}
      <div className="px-2 py-1 flex flex-wrap items-center gap-1 border-b border-[var(--win-shadow)]">
        <button
          type="button"
          className="win98-btn px-2 py-[3px] text-[11px] flex items-center gap-1"
          onClick={() => setModal({ type: 'new-folder', name: 'New Folder' })}
          disabled={isBusy || Boolean(activeSearch)}
          title={activeSearch ? 'Clear search to create a folder' : 'Create a new folder here'}
        >
          <Win98Icon name="folder" size={14} />
          <span>New Folder</span>
        </button>

        <button
          type="button"
          className="win98-btn px-2 py-[3px] text-[11px]"
          onClick={() => fileInputRef.current?.click()}
          disabled={isBusy}
          title="Upload files from your device"
        >
          Upload
        </button>

        <button
          type="button"
          className="win98-btn px-2 py-[3px] text-[11px]"
          onClick={openSaveLocalModal}
          disabled={isBusy}
          title="Save a file from your local Windows 98 VFS to Google Drive"
        >
          Save Local File
        </button>

        <span className="win98-vr h-[18px] mx-0.5 hidden sm:inline-block" />

        <button
          type="button"
          className="win98-btn px-2 py-[3px] text-[11px]"
          onClick={() => primarySelected && void openPreview(primarySelected)}
          disabled={isBusy || !primarySelected || isDriveFolder(primarySelected)}
        >
          Preview
        </button>

        <button
          type="button"
          className="win98-btn px-2 py-[3px] text-[11px]"
          onClick={() => primarySelected && void handleDownload(primarySelected)}
          disabled={isBusy || !primarySelected || isDriveFolder(primarySelected)}
        >
          Download
        </button>

        <button
          type="button"
          className="win98-btn px-2 py-[3px] text-[11px]"
          onClick={() =>
            primarySelected &&
            !isDriveFolder(primarySelected) &&
            setModal({ type: 'restore-local', file: primarySelected, targetFolderId: 'dir-mydocs' })
          }
          disabled={isBusy || !primarySelected || isDriveFolder(primarySelected)}
          title="Restore this Drive file into local C:\My Documents or C:\Desktop"
        >
          Restore to PC
        </button>

        <button
          type="button"
          className="win98-btn px-2 py-[3px] text-[11px]"
          onClick={() =>
            primarySelected && setModal({ type: 'rename', file: primarySelected, name: primarySelected.name })
          }
          disabled={isBusy || !primarySelected}
        >
          Rename
        </button>

        <button
          type="button"
          className="win98-btn px-2 py-[3px] text-[11px]"
          onClick={() => primarySelected && void openMoveModal(primarySelected)}
          disabled={isBusy || !primarySelected}
        >
          Move
        </button>

        <button
          type="button"
          className="win98-btn px-2 py-[3px] text-[11px] text-[#800000]"
          onClick={() =>
            selectedFiles.length > 0 &&
            setModal({ type: 'delete', files: selectedFiles, mode: 'trash' })
          }
          disabled={isBusy || selectedFiles.length === 0}
        >
          Delete{selectedFiles.length > 1 ? ` (${selectedFiles.length})` : ''}
        </button>

        <div className="flex-1" />

        <button
          type="button"
          className="win98-btn px-2 py-[3px] text-[11px]"
          onClick={() => setViewMode((m) => (m === 'details' ? 'icons' : 'details'))}
          title="Toggle Details / Icons view"
        >
          {viewMode === 'details' ? 'Icons' : 'Details'}
        </button>
      </div>

      {/* Navigation, Breadcrumbs & Search Bar */}
      <div className="px-2 py-1 flex flex-wrap items-center gap-1.5 border-b border-[var(--win-shadow)]">
        <button
          type="button"
          className="win98-btn px-2 py-[2px] text-[11px]"
          onClick={goUpFolder}
          disabled={breadcrumbs.length <= 1 && !activeSearch}
          title="Up one level"
        >
          Up
        </button>
        <button
          type="button"
          className="win98-btn px-2 py-[2px] text-[11px]"
          onClick={() => void refreshCurrent()}
          disabled={isLoadingFiles || isBusy}
          title="Refresh folder"
        >
          Refresh
        </button>

        <div className="flex-1 min-w-[140px] win98-sunken bg-[var(--win-window-bg)] px-2 py-[2px] flex items-center gap-1 overflow-x-auto no-scrollbar">
          {activeSearch ? (
            <span className="text-[11px] whitespace-nowrap">
              Search results for: <strong>{activeSearch}</strong>
            </span>
          ) : (
            breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                {idx > 0 && <span className="opacity-50 text-[10px]">›</span>}
                <button
                  type="button"
                  onClick={() => navigateBreadcrumb(idx)}
                  className={`text-[11px] whitespace-nowrap hover:underline ${
                    idx === breadcrumbs.length - 1 ? 'font-bold' : ''
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))
          )}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-1">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search Drive..."
            aria-label="Search Google Drive"
            className="win98-sunken bg-[var(--win-window-bg)] px-2 py-[2px] text-[11px] w-[125px] sm:w-[160px]"
          />
          <button type="submit" className="win98-btn px-2 py-[2px] text-[11px]" disabled={isLoadingFiles}>
            Find
          </button>
          {activeSearch && (
            <button type="button" className="win98-btn px-1.5 py-[2px] text-[11px]" onClick={handleClearSearch}>
              Clear
            </button>
          )}
        </form>
      </div>

      {/* Inline error / status banners */}
      {errorMsg && (
        <div
          role="alert"
          className="mx-2 mt-1.5 px-2.5 py-1.5 border border-[#c00000] bg-[#fff0f0] text-[#800000] text-[11px] flex items-center justify-between gap-2"
        >
          <span className="min-w-0 break-words">{errorMsg}</span>
          <div className="flex items-center gap-1 shrink-0">
            <button type="button" className="win98-btn px-2 py-[1px] text-[10px]" onClick={() => void refreshCurrent()}>
              Retry
            </button>
            <button type="button" className="win98-btn px-1.5 py-[1px] text-[10px]" onClick={() => setErrorMsg(null)}>
              ×
            </button>
          </div>
        </div>
      )}

      {statusNotice && !errorMsg && (
        <div className="mx-2 mt-1.5 px-2.5 py-1 border border-[#2f6f2f] bg-[#f1fbf1] text-[#1b4d1b] text-[11px] flex items-center justify-between gap-2">
          <span className="min-w-0 break-words">{statusNotice}</span>
          <button type="button" className="win98-btn px-1.5 py-[1px] text-[10px]" onClick={() => setStatusNotice(null)}>
            ×
          </button>
        </div>
      )}

      {/* Main File Listing Pane */}
      <div
        className="flex-1 min-h-0 m-2 win98-sunken bg-[var(--win-window-bg)] text-[var(--win-window-text)] overflow-auto"
        onClick={() => setSelectedIds([])}
      >
        {isLoadingFiles ? (
          <div className="p-3 space-y-2">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="h-[22px] bg-black/5 animate-pulse" />
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center gap-2 opacity-75">
            <Win98Icon name={activeSearch ? 'find' : 'folder'} size={36} />
            <div className="text-[12px] font-bold">
              {activeSearch ? 'No matching files found' : 'This folder is empty'}
            </div>
            <div className="text-[11px] max-w-[280px]">
              {activeSearch
                ? `No files or folders in your Google Drive matched "${activeSearch}".`
                : 'Use Upload, Save Local File, or New Folder to add items to your Google Drive.'}
            </div>
          </div>
        ) : viewMode === 'details' ? (
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 bg-[var(--win-face)] text-[var(--win-text)] border-b border-[var(--win-shadow)] z-[1]">
              <tr>
                <th className="py-1 px-2 font-normal border-r border-[var(--win-shadow)]">Name</th>
                <th className="py-1 px-2 font-normal border-r border-[var(--win-shadow)] hidden sm:table-cell">
                  Type
                </th>
                <th className="py-1 px-2 font-normal border-r border-[var(--win-shadow)] w-[86px]">Size</th>
                <th className="py-1 px-2 font-normal hidden md:table-cell w-[155px]">Modified</th>
              </tr>
            </thead>
            <tbody>
              {files.map((file) => {
                const selected = selectedIds.includes(file.id);
                const folder = isDriveFolder(file);
                return (
                  <tr
                    key={file.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(file.id, e.ctrlKey || e.metaKey || e.shiftKey);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (folder) openFolder(file);
                      else void openPreview(file);
                    }}
                    className={`cursor-pointer ${
                      selected
                        ? 'bg-[var(--win-select)] text-[var(--win-select-text)]'
                        : 'hover:bg-black/5'
                    }`}
                  >
                    <td className="py-1 px-2 max-w-[240px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <Win98Icon name={pickIconForDriveItem(file)} size={16} />
                        <span className="truncate">{file.name}</span>
                      </div>
                    </td>
                    <td className="py-1 px-2 hidden sm:table-cell whitespace-nowrap opacity-85">
                      {getFriendlyMimeLabel(file.mimeType)}
                    </td>
                    <td className="py-1 px-2 whitespace-nowrap tabular-nums">
                      {folder ? '—' : formatDriveBytes(file.size)}
                    </td>
                    <td className="py-1 px-2 hidden md:table-cell whitespace-nowrap tabular-nums opacity-85">
                      {formatDriveDate(file.modifiedTime)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="p-2.5 grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
            {files.map((file) => {
              const selected = selectedIds.includes(file.id);
              const folder = isDriveFolder(file);
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSelect(file.id, e.ctrlKey || e.metaKey || e.shiftKey);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (folder) openFolder(file);
                    else void openPreview(file);
                  }}
                  className={`flex flex-col items-center gap-1 p-2 text-center cursor-pointer ${
                    selected
                      ? 'bg-[var(--win-select)] text-[var(--win-select-text)]'
                      : 'hover:bg-black/5'
                  }`}
                >
                  <Win98Icon name={pickIconForDriveItem(file)} size={32} />
                  <span className="text-[10.5px] leading-tight line-clamp-2 break-words w-full">
                    {file.name}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {nextPageToken && !isLoadingFiles && (
          <div className="p-2 flex justify-center border-t border-black/10">
            <button
              type="button"
              className="win98-btn px-3 py-1 text-[11px]"
              onClick={(e) => {
                e.stopPropagation();
                if (token) void fetchFiles(token, currentFolder.id, activeSearch, nextPageToken, true);
              }}
              disabled={isLoadingMore}
            >
              {isLoadingMore ? 'Loading more...' : 'Load More Items'}
            </button>
          </div>
        )}
      </div>

      {/* Status Bar */}
      <div className="px-2 py-1 border-t border-[var(--win-shadow)] flex items-center justify-between gap-2 text-[10.5px]">
        <div className="flex items-center gap-3 truncate">
          <span>
            {files.length} item{files.length === 1 ? '' : 's'}
          </span>
          {selectedFiles.length > 0 && (
            <span className="truncate">
              Selected: {selectedFiles.length === 1 ? selectedFiles[0].name : `${selectedFiles.length} items`}
            </span>
          )}
        </div>
        <span className="opacity-75 whitespace-nowrap">
          {isBusy ? 'Working...' : 'Google Drive Connected'}
        </span>
      </div>

      {/* In-App Modals & Explicit Confirmation Dialogs */}
      {modal && (
        <div
          className="absolute inset-0 z-20 bg-black/35 flex items-center justify-center p-3"
          onClick={closeModal}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="win98-window w-full max-w-[420px] flex flex-col max-h-[90%]"
            style={modal.type === 'preview' ? { maxWidth: 'min(94%, 640px)', height: '82%' } : undefined}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Titlebar */}
            <div className="win98-titlebar-active px-2 py-1 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold truncate">
                {modal.type === 'new-folder' && 'New Folder'}
                {modal.type === 'rename' && 'Rename Item'}
                {modal.type === 'delete' && 'Confirm Delete'}
                {modal.type === 'move' && `Move "${modal.file.name}"`}
                {modal.type === 'overwrite' && 'File Already Exists'}
                {modal.type === 'save-local' && 'Save Local File to Google Drive'}
                {modal.type === 'restore-local' && 'Restore to Local Desktop'}
                {modal.type === 'preview' && `Preview - ${modal.file.name}`}
              </span>
              <button
                type="button"
                onClick={closeModal}
                className="win98-btn px-1.5 py-0 text-[10px] font-bold leading-[14px]"
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>

            {/* Body */}
            <div className="p-3 bg-[var(--win-face)] text-[var(--win-text)] flex-1 min-h-0 overflow-auto">
              {modal.type === 'new-folder' && (
                <form onSubmit={handleCreateFolderSubmit} className="space-y-3">
                  <label className="block text-[11px]">
                    Enter a name for the new folder in <strong>{currentFolder.name}</strong>:
                    <input
                      type="text"
                      autoFocus
                      value={modal.name}
                      onChange={(e) => setModal({ ...modal, name: e.target.value })}
                      className="mt-1.5 w-full win98-sunken bg-[var(--win-window-bg)] px-2 py-1 text-[11px]"
                    />
                  </label>
                  <div className="flex justify-end gap-2">
                    <button type="submit" className="win98-btn win98-btn-default px-3 py-1 text-[11px]">
                      Create
                    </button>
                    <button type="button" className="win98-btn px-3 py-1 text-[11px]" onClick={closeModal}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {modal.type === 'rename' && (
                <form onSubmit={handleRenameSubmit} className="space-y-3">
                  <label className="block text-[11px]">
                    Rename <strong>{modal.file.name}</strong> to:
                    <input
                      type="text"
                      autoFocus
                      value={modal.name}
                      onChange={(e) => setModal({ ...modal, name: e.target.value })}
                      className="mt-1.5 w-full win98-sunken bg-[var(--win-window-bg)] px-2 py-1 text-[11px]"
                    />
                  </label>
                  <div className="flex justify-end gap-2">
                    <button type="submit" className="win98-btn win98-btn-default px-3 py-1 text-[11px]">
                      Rename
                    </button>
                    <button type="button" className="win98-btn px-3 py-1 text-[11px]" onClick={closeModal}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {modal.type === 'delete' && (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Win98Icon name="msg-warning" size={28} />
                    <div className="text-[11px] space-y-1.5 min-w-0">
                      <p className="font-bold">
                        {modal.mode === 'delete'
                          ? `Permanently delete ${modal.files.length} item(s) from Google Drive?`
                          : `Move ${modal.files.length} item(s) to Google Drive Trash?`}
                      </p>
                      <p className="opacity-85">
                        {modal.mode === 'delete'
                          ? 'This action cannot be undone.'
                          : 'You can restore items from Google Drive Trash later.'}
                      </p>
                    </div>
                  </div>

                  <div className="win98-sunken bg-[var(--win-window-bg)] p-2 max-h-[110px] overflow-auto text-[11px] space-y-0.5">
                    {modal.files.map((f) => (
                      <div key={f.id} className="truncate flex items-center gap-1.5">
                        <Win98Icon name={pickIconForDriveItem(f)} size={14} />
                        <span className="truncate">{f.name}</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1 text-[11px]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        className="win98-radio"
                        checked={modal.mode === 'trash'}
                        onChange={() => setModal({ ...modal, mode: 'trash' })}
                      />
                      <span>Move to Google Drive Trash (recommended)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        className="win98-radio"
                        checked={modal.mode === 'delete'}
                        onChange={() => setModal({ ...modal, mode: 'delete' })}
                      />
                      <span className="text-[#800000]">Permanently delete (cannot be undone)</span>
                    </label>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      className="win98-btn px-3 py-1 text-[11px] font-bold text-[#800000]"
                      onClick={() => void handleConfirmDelete()}
                    >
                      {modal.mode === 'delete' ? 'Permanently Delete' : 'Move to Trash'}
                    </button>
                    <button type="button" className="win98-btn px-3 py-1 text-[11px]" onClick={closeModal}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {modal.type === 'move' && (
                <form onSubmit={handleConfirmMove} className="space-y-3">
                  <div className="text-[11px]">
                    Select a destination folder for <strong>{modal.file.name}</strong>:
                  </div>
                  {modal.loading ? (
                    <div className="p-3 text-[11px]">Loading folders from Google Drive...</div>
                  ) : (
                    <select
                      size={7}
                      value={modal.targetFolderId}
                      onChange={(e) => setModal({ ...modal, targetFolderId: e.target.value })}
                      className="w-full win98-sunken bg-[var(--win-window-bg)] p-1 text-[11px]"
                    >
                      <option value="root">My Drive (Root)</option>
                      {modal.folders.map((folder) => (
                        <option key={folder.id} value={folder.id}>
                          {folder.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="submit"
                      className="win98-btn win98-btn-default px-3 py-1 text-[11px]"
                      disabled={modal.loading}
                    >
                      Move Here
                    </button>
                    <button type="button" className="win98-btn px-3 py-1 text-[11px]" onClick={closeModal}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {modal.type === 'overwrite' && (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Win98Icon name="msg-question" size={28} />
                    <div className="text-[11px] space-y-1">
                      <p className="font-bold">
                        "{modal.existing.name}" already exists in {currentFolder.name}.
                      </p>
                      <p>
                        Do you want to overwrite the existing Google Drive file or upload this file as a new copy?
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      className="win98-btn px-3 py-1 text-[11px] font-bold"
                      onClick={() => void handleConfirmOverwrite('overwrite')}
                    >
                      Overwrite
                    </button>
                    <button
                      type="button"
                      className="win98-btn px-3 py-1 text-[11px]"
                      onClick={() => void handleConfirmOverwrite('copy')}
                    >
                      Upload as Copy
                    </button>
                    <button type="button" className="win98-btn px-3 py-1 text-[11px]" onClick={closeModal}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {modal.type === 'save-local' && (
                <form onSubmit={handleConfirmSaveLocal} className="space-y-3">
                  <div className="text-[11px]">
                    Choose a file from your local Windows 98 storage to upload into{' '}
                    <strong>{currentFolder.name}</strong>:
                  </div>
                  {modal.nodes.length === 0 ? (
                    <div className="win98-sunken bg-[var(--win-window-bg)] p-3 text-[11px] opacity-75">
                      No local files found in your virtual file system.
                    </div>
                  ) : (
                    <select
                      size={7}
                      value={modal.selectedNodeId}
                      onChange={(e) => setModal({ ...modal, selectedNodeId: e.target.value })}
                      className="w-full win98-sunken bg-[var(--win-window-bg)] p-1 text-[11px]"
                    >
                      {modal.nodes.map((node) => (
                        <option key={node.id} value={node.id}>
                          {vfs.getPath(node.id)} ({formatDriveBytes(node.size)})
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="submit"
                      className="win98-btn win98-btn-default px-3 py-1 text-[11px]"
                      disabled={!modal.selectedNodeId}
                    >
                      Upload to Drive
                    </button>
                    <button type="button" className="win98-btn px-3 py-1 text-[11px]" onClick={closeModal}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {modal.type === 'restore-local' && (
                <form onSubmit={handleConfirmRestoreLocal} className="space-y-3">
                  <div className="text-[11px]">
                    Restore a copy of <strong>{modal.file.name}</strong> to your local Windows 98 desktop storage:
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        className="win98-radio"
                        checked={modal.targetFolderId === 'dir-mydocs'}
                        onChange={() => setModal({ ...modal, targetFolderId: 'dir-mydocs' })}
                      />
                      <span>C:\My Documents</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        className="win98-radio"
                        checked={modal.targetFolderId === 'dir-desktop'}
                        onChange={() => setModal({ ...modal, targetFolderId: 'dir-desktop' })}
                      />
                      <span>C:\Desktop</span>
                    </label>
                  </div>
                  <div className="text-[10px] opacity-75">
                    Supports text documents and images up to 4 MB. For other file types, use Download.
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="submit" className="win98-btn win98-btn-default px-3 py-1 text-[11px]">
                      Restore Copy
                    </button>
                    <button type="button" className="win98-btn px-3 py-1 text-[11px]" onClick={closeModal}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {modal.type === 'preview' && (
                <div className="h-full flex flex-col gap-2 min-h-[220px]">
                  <div className="flex-1 min-h-0 win98-sunken bg-[var(--win-window-bg)] overflow-auto flex items-center justify-center">
                    {modal.loading && <div className="text-[11px] p-4">Loading preview...</div>}
                    {!modal.loading && modal.error && (
                      <div className="p-4 text-[11px] text-[#800000] text-center">{modal.error}</div>
                    )}
                    {!modal.loading && modal.data?.kind === 'image' && modal.data.objectUrl && (
                      <img
                        src={modal.data.objectUrl}
                        alt={modal.data.fileName}
                        className="max-w-full max-h-full object-contain p-2"
                      />
                    )}
                    {!modal.loading && modal.data?.kind === 'pdf' && modal.data.objectUrl && (
                      <iframe
                        src={modal.data.objectUrl}
                        title={modal.data.fileName}
                        className="w-full h-full border-0"
                      />
                    )}
                    {!modal.loading && modal.data?.kind === 'text' && (
                      <div className="w-full h-full overflow-auto p-3 text-left self-start">
                        {modal.data.truncated && (
                          <div className="mb-2 px-2 py-1 bg-[#ffffe1] border border-[#b5b58a] text-[10px]">
                            Preview truncated at 512 KB. Download the file to view the full contents.
                          </div>
                        )}
                        <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed select-text">
                          {modal.data.text}
                        </pre>
                      </div>
                    )}
                    {!modal.loading && modal.data?.kind === 'unsupported' && (
                      <div className="p-5 text-center space-y-2 text-[11px]">
                        <Win98Icon name={pickIconForDriveItem(modal.file)} size={36} />
                        <div>{modal.data.message}</div>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] opacity-75 truncate">
                      {getFriendlyMimeLabel(modal.file.mimeType)}
                      {modal.file.size ? ` • ${formatDriveBytes(modal.file.size)}` : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="win98-btn px-3 py-1 text-[11px]"
                        onClick={() => void handleDownload(modal.file)}
                      >
                        Download
                      </button>
                      <button type="button" className="win98-btn px-3 py-1 text-[11px]" onClick={closeModal}>
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CloudStorageApp;
