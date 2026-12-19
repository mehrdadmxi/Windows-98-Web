const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export const FOLDER_MIME = 'application/vnd.google-apps.folder';

export interface DriveCapabilities {
  canEdit?: boolean;
  canDelete?: boolean;
  canRename?: boolean;
  canMoveItemWithinDrive?: boolean;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  createdTime?: string;
  parents?: string[];
  iconLink?: string;
  thumbnailLink?: string;
  webViewLink?: string;
  capabilities?: DriveCapabilities;
}

export interface DriveAboutInfo {
  user?: {
    displayName?: string;
    emailAddress?: string;
    photoLink?: string;
  };
  storageQuota?: {
    limit?: string;
    usage?: string;
    usageInDrive?: string;
    usageInDriveTrash?: string;
  };
}

export interface DriveListResult {
  files: DriveFileItem[];
  nextPageToken?: string;
}

export interface DrivePreviewData {
  kind: 'text' | 'image' | 'pdf' | 'unsupported';
  text?: string;
  objectUrl?: string;
  mimeType: string;
  fileName: string;
  truncated?: boolean;
  message?: string;
}

export class DriveApiError extends Error {
  public readonly status: number;
  public readonly isAuthError: boolean;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
    this.isAuthError = status === 401;
  }
}

export function isDriveFolder(file: DriveFileItem): boolean {
  return file.mimeType === FOLDER_MIME;
}

function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data?.error?.message) return String(data.error.message);
  } catch {
    // Fallback to HTTP status text
  }
  return res.statusText || `Google Drive request failed (${res.status})`;
}

async function driveFetch(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    const msg = await parseErrorMessage(res);
    throw new DriveApiError(msg, res.status);
  }
  return res;
}

const FILE_FIELDS =
  'id,name,mimeType,size,modifiedTime,createdTime,parents,iconLink,thumbnailLink,webViewLink,capabilities(canEdit,canDelete,canRename,canMoveItemWithinDrive)';

export async function getDriveAbout(token: string): Promise<DriveAboutInfo> {
  const params = new URLSearchParams({
    fields: 'user(displayName,emailAddress,photoLink),storageQuota(limit,usage,usageInDrive,usageInDriveTrash)',
  });
  const res = await driveFetch(token, `${DRIVE_API}/about?${params.toString()}`);
  return res.json();
}

export async function listDriveFiles(
  token: string,
  options: {
    folderId?: string;
    searchQuery?: string;
    pageToken?: string;
    pageSize?: number;
  } = {}
): Promise<DriveListResult> {
  const { folderId = 'root', searchQuery = '', pageToken, pageSize = 50 } = options;
  const clauses: string[] = ['trashed = false'];
  const trimmedSearch = searchQuery.trim();

  if (trimmedSearch) {
    clauses.push(`name contains '${escapeDriveQuery(trimmedSearch)}'`);
  } else {
    clauses.push(`'${escapeDriveQuery(folderId)}' in parents`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: `nextPageToken,files(${FILE_FIELDS})`,
    orderBy: 'folder,name',
    pageSize: String(pageSize),
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  if (pageToken) {
    params.set('pageToken', pageToken);
  }

  const res = await driveFetch(token, `${DRIVE_API}/files?${params.toString()}`);
  const data = (await res.json()) as DriveListResult;
  return {
    files: Array.isArray(data.files) ? data.files : [],
    nextPageToken: data.nextPageToken,
  };
}

export async function listDriveFolders(token: string): Promise<DriveFileItem[]> {
  const params = new URLSearchParams({
    q: `mimeType = '${FOLDER_MIME}' and trashed = false`,
    fields: 'files(id,name,mimeType,parents)',
    orderBy: 'name',
    pageSize: '100',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const res = await driveFetch(token, `${DRIVE_API}/files?${params.toString()}`);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function createDriveFolder(
  token: string,
  name: string,
  parentId = 'root'
): Promise<DriveFileItem> {
  const res = await driveFetch(token, `${DRIVE_API}/files?fields=${encodeURIComponent(FILE_FIELDS)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: name.trim(),
      mimeType: FOLDER_MIME,
      parents: [parentId],
    }),
  });
  return res.json();
}

export async function uploadDriveFile(
  token: string,
  options: {
    name: string;
    blob: Blob;
    mimeType?: string;
    parentId?: string;
  }
): Promise<DriveFileItem> {
  const { name, blob, parentId = 'root' } = options;
  const mimeType = options.mimeType || blob.type || 'application/octet-stream';
  const metadata = {
    name,
    parents: [parentId],
  };

  const boundary = `win98_drive_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const body = new Blob(
    [
      `--${boundary}\r\n`,
      'Content-Type: application/json; charset=UTF-8\r\n\r\n',
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\n`,
      `Content-Type: ${mimeType}\r\n\r\n`,
      blob,
      `\r\n--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const res = await driveFetch(
    token,
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=${encodeURIComponent(FILE_FIELDS)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  return res.json();
}

export async function overwriteDriveFile(
  token: string,
  fileId: string,
  blob: Blob,
  mimeType?: string
): Promise<DriveFileItem> {
  const contentType = mimeType || blob.type || 'application/octet-stream';
  const res = await driveFetch(
    token,
    `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(fileId)}?uploadType=media&fields=${encodeURIComponent(FILE_FIELDS)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': contentType,
      },
      body: blob,
    }
  );
  return res.json();
}

export async function renameDriveFile(
  token: string,
  fileId: string,
  newName: string
): Promise<DriveFileItem> {
  const res = await driveFetch(
    token,
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=${encodeURIComponent(FILE_FIELDS)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    }
  );
  return res.json();
}

export async function moveDriveFile(
  token: string,
  fileId: string,
  newParentId: string,
  previousParents: string[]
): Promise<DriveFileItem> {
  const params = new URLSearchParams({
    addParents: newParentId,
    supportsAllDrives: 'true',
    fields: FILE_FIELDS,
  });
  const filteredOld = previousParents.filter((p) => p !== newParentId);
  if (filteredOld.length > 0) {
    params.set('removeParents', filteredOld.join(','));
  }

  const res = await driveFetch(
    token,
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?${params.toString()}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }
  );
  return res.json();
}

export async function trashDriveFile(token: string, fileId: string): Promise<void> {
  await driveFetch(
    token,
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    }
  );
}

export async function deleteDriveFilePermanently(token: string, fileId: string): Promise<void> {
  await driveFetch(
    token,
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'DELETE',
    }
  );
}

function getExportSpec(mimeType: string, forPreview: boolean): { mime: string; ext: string } | null {
  switch (mimeType) {
    case 'application/vnd.google-apps.document':
      return forPreview
        ? { mime: 'text/plain', ext: '.txt' }
        : { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: '.docx' };
    case 'application/vnd.google-apps.spreadsheet':
      return forPreview
        ? { mime: 'text/csv', ext: '.csv' }
        : { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: '.xlsx' };
    case 'application/vnd.google-apps.presentation':
      return forPreview
        ? { mime: 'application/pdf', ext: '.pdf' }
        : { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ext: '.pptx' };
    case 'application/vnd.google-apps.drawing':
      return { mime: 'image/png', ext: '.png' };
    default:
      return null;
  }
}

export async function downloadDriveFile(
  token: string,
  file: DriveFileItem,
  forPreview = false
): Promise<{ blob: Blob; fileName: string; mimeType: string }> {
  const exportSpec = getExportSpec(file.mimeType, forPreview);
  if (exportSpec) {
    const params = new URLSearchParams({ mimeType: exportSpec.mime });
    const res = await driveFetch(
      token,
      `${DRIVE_API}/files/${encodeURIComponent(file.id)}/export?${params.toString()}`
    );
    const blob = await res.blob();
    const hasExt = file.name.toLowerCase().endsWith(exportSpec.ext);
    return {
      blob,
      fileName: hasExt ? file.name : `${file.name}${exportSpec.ext}`,
      mimeType: exportSpec.mime,
    };
  }

  if (file.mimeType.startsWith('application/vnd.google-apps.')) {
    throw new DriveApiError('This Google Workspace file type cannot be downloaded directly.', 400);
  }

  const res = await driveFetch(
    token,
    `${DRIVE_API}/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`
  );
  const blob = await res.blob();
  return {
    blob,
    fileName: file.name,
    mimeType: file.mimeType || blob.type || 'application/octet-stream',
  };
}

export function isTextLikeFile(name: string, mimeType: string): boolean {
  if (mimeType.startsWith('text/')) return true;
  if (
    mimeType === 'application/json' ||
    mimeType === 'application/xml' ||
    mimeType === 'application/javascript' ||
    mimeType === 'application/x-javascript'
  ) {
    return true;
  }
  const lower = name.toLowerCase();
  return (
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.json') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.ini') ||
    lower.endsWith('.bat') ||
    lower.endsWith('.sys') ||
    lower.endsWith('.log') ||
    lower.endsWith('.xml') ||
    lower.endsWith('.html') ||
    lower.endsWith('.htm') ||
    lower.endsWith('.css') ||
    lower.endsWith('.js') ||
    lower.endsWith('.ts')
  );
}

const MAX_PREVIEW_BYTES = 512 * 1024; // 512 KB for inline text preview

export async function loadDriveFilePreview(
  token: string,
  file: DriveFileItem
): Promise<DrivePreviewData> {
  if (isDriveFolder(file)) {
    return {
      kind: 'unsupported',
      mimeType: file.mimeType,
      fileName: file.name,
      message: 'Folders cannot be previewed. Double-click to open.',
    };
  }

  if (file.mimeType.startsWith('image/') || file.mimeType === 'application/vnd.google-apps.drawing') {
    const dl = await downloadDriveFile(token, file, true);
    const objectUrl = URL.createObjectURL(dl.blob);
    return {
      kind: 'image',
      objectUrl,
      mimeType: dl.mimeType,
      fileName: dl.fileName,
    };
  }

  if (file.mimeType === 'application/pdf' || file.mimeType === 'application/vnd.google-apps.presentation') {
    const dl = await downloadDriveFile(token, file, true);
    const objectUrl = URL.createObjectURL(dl.blob);
    return {
      kind: 'pdf',
      objectUrl,
      mimeType: dl.mimeType,
      fileName: dl.fileName,
    };
  }

  if (
    isTextLikeFile(file.name, file.mimeType) ||
    file.mimeType === 'application/vnd.google-apps.document' ||
    file.mimeType === 'application/vnd.google-apps.spreadsheet'
  ) {
    const dl = await downloadDriveFile(token, file, true);
    const rawText = await dl.blob.text();
    const truncated = rawText.length > MAX_PREVIEW_BYTES;
    return {
      kind: 'text',
      text: truncated ? rawText.slice(0, MAX_PREVIEW_BYTES) : rawText,
      mimeType: dl.mimeType,
      fileName: dl.fileName,
      truncated,
    };
  }

  return {
    kind: 'unsupported',
    mimeType: file.mimeType,
    fileName: file.name,
    message: `No inline preview available for ${getFriendlyMimeLabel(file.mimeType)}. You can download it to your device instead.`,
  };
}

export function formatDriveBytes(value?: string | number): string {
  const num = typeof value === 'string' ? Number(value) : value;
  if (!num || !Number.isFinite(num) || num <= 0) return '0 B';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  if (num < 1024 * 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(2)} MB`;
  return `${(num / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDriveDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getFriendlyMimeLabel(mimeType: string): string {
  switch (mimeType) {
    case FOLDER_MIME:
      return 'Folder';
    case 'application/vnd.google-apps.document':
      return 'Google Doc';
    case 'application/vnd.google-apps.spreadsheet':
      return 'Google Sheet';
    case 'application/vnd.google-apps.presentation':
      return 'Google Slides';
    case 'application/vnd.google-apps.drawing':
      return 'Google Drawing';
    case 'application/vnd.google-apps.form':
      return 'Google Form';
    case 'application/pdf':
      return 'PDF Document';
    case 'text/plain':
      return 'Text Document';
    case 'text/html':
      return 'HTML Document';
    case 'text/csv':
      return 'CSV Spreadsheet';
    case 'application/json':
      return 'JSON File';
    default:
      if (mimeType.startsWith('image/')) return `${mimeType.slice(6).toUpperCase()} Image`;
      if (mimeType.startsWith('audio/')) return 'Audio File';
      if (mimeType.startsWith('video/')) return 'Video File';
      if (mimeType.startsWith('text/')) return 'Text File';
      if (mimeType.includes('zip') || mimeType.includes('archive')) return 'Archive';
      return 'File';
  }
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
