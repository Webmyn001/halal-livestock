import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import multer from 'multer';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;

export interface StoredDocument {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
}

const EXTENSION_BY_TYPE: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

export const PRIVATE_UPLOAD_ROOT = resolve(process.cwd(), env.PRIVATE_UPLOAD_DIR);

export function supplierDocumentFolder(supplierId: string): string {
  return `suppliers/${supplierId}/documents`;
}

function isSafeSegment(value: string): boolean {
  return /^[a-zA-Z0-9/_-]+$/.test(value) && !value.includes('..');
}

function sniffMime(buffer: Buffer): string | null {
  if (buffer.length >= 4 && buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) return 'application/pdf';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 && buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a) return 'image/png';
  return null;
}

export const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ACCEPTED_DOCUMENT_TYPES.includes(file.mimetype as (typeof ACCEPTED_DOCUMENT_TYPES)[number])) {
      cb(ApiError.badRequest('Only PDF, JPG, and PNG documents are accepted'));
      return;
    }
    cb(null, true);
  },
});

export async function storePrivateDocument(file: Express.Multer.File, folder: string): Promise<StoredDocument> {
  if (!isSafeSegment(folder)) throw ApiError.badRequest('Invalid document folder');
  const sniffed = sniffMime(file.buffer);
  if (!sniffed || sniffed !== file.mimetype) {
    throw ApiError.badRequest('Document content does not match the uploaded file type');
  }
  const ext = EXTENSION_BY_TYPE[sniffed];
  const id = randomUUID();
  const storageKey = `${folder}/${id}.${ext}`;
  const absolute = resolve(PRIVATE_UPLOAD_ROOT, storageKey);
  const root = resolve(PRIVATE_UPLOAD_ROOT);
  if (!absolute.startsWith(root)) throw ApiError.badRequest('Invalid document path');
  await mkdir(join(root, folder), { recursive: true });
  await writeFile(absolute, file.buffer);
  const checksum = createHash('sha256').update(file.buffer).digest('hex');
  const safeName = (file.originalname || `document.${ext}`).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
  return { storageKey, fileName: safeName, mimeType: sniffed, sizeBytes: file.size, checksum };
}

export function resolvePrivateDocumentPath(storageKey: string): string {
  if (!isSafeSegment(storageKey)) throw ApiError.badRequest('Invalid document key');
  const root = resolve(PRIVATE_UPLOAD_ROOT);
  const absolute = resolve(root, storageKey);
  if (!absolute.startsWith(root)) throw ApiError.badRequest('Invalid document path');
  return absolute;
}

export function openPrivateDocument(storageKey: string) {
  return createReadStream(resolvePrivateDocumentPath(storageKey));
}

export async function deletePrivateDocument(storageKey: string): Promise<void> {
  const absolute = resolvePrivateDocumentPath(storageKey);
  await unlink(absolute).catch(() => undefined);
}
