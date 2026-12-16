import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jsPDF } from 'jspdf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOCAL_ARCHIVES_ROOT = path.resolve(__dirname, '..', '.data', 'archives');
const TMP_ARCHIVES_ROOT = path.join(os.tmpdir(), 'prunelle-archives');
const KV_STORE_KEY = 'prunelle:archives:store:v1';
const KV_REVOKED_PREFIX = 'prunelle:archives:revoked:';

const PASSCODE_SALT = 'prunelle-archive-vault-v1';
const DEFAULT_PASSCODE_SCRYPT =
  'a08c46e96666517566980b0dfddb8ef712a0d2a6631933f7463bf3cb11e00950966b87778ece74f41f4a72380a794f71b1f0c7d2c18f9088feb51fa45be29c66';
const SESSION_TTL_MS = 15 * 60 * 1000;

function stripPlaceholder(raw: string | undefined): string {
  const clean = raw?.trim() ?? '';
  if (!clean || /^MY_[A-Z0-9_]+$/.test(clean)) {
    return '';
  }
  return clean;
}

function resolveSessionSigningKey(): string {
  const explicit = stripPlaceholder(process.env.ARCHIVE_SESSION_SECRET);
  if (explicit) {
    return explicit;
  }
  // Derive consistently across serverless containers from existing configured server secrets.
  const seedMaterial = [
    stripPlaceholder(process.env.ARCHIVE_PASSCODE),
    stripPlaceholder(process.env.ARCHIVE_WEBHOOK_TOKEN),
    stripPlaceholder(process.env.JETON_WEBHOOK_ARCHIVE),
    stripPlaceholder(process.env.GEMINI_API_KEY),
    stripPlaceholder(process.env.KV_REST_API_TOKEN),
    stripPlaceholder(process.env.UPSTASH_REDIS_REST_TOKEN),
  ]
    .filter(Boolean)
    .join('|');

  if (seedMaterial) {
    return crypto
      .createHmac('sha256', seedMaterial)
      .update('prunelle-archive-session-signing-v2')
      .digest('hex');
  }

  return crypto.randomBytes(32).toString('hex');
}

const SESSION_SIGNING_KEY = resolveSessionSigningKey();

export type ArchiveSource = 'whatsapp' | 'sms' | 'autre_app';
export type ArchiveStorageMode = 'cloud_kv' | 'local_disk' | 'ephemeral_tmp';

export interface ArchivedMessage {
  id: string;
  source: ArchiveSource;
  application: string;
  expediteur: string;
  senderSlug: string;
  message: string;
  horodatage: string; // ISO UTC
  dateKey: string; // YYYY-MM-DD
  timeLabel: string; // HH:mm:ss
  receivedAt: string;
}

export interface ArchivePdfEntry {
  relativePath: string; // e.g. 2026-12-16/messages-2026-12-16.pdf or 2026-12-16/whatsapp/marie.pdf
  fileName: string;
  kind: 'daily' | 'conversation';
  date: string;
  source: ArchiveSource | 'toutes';
  expediteur: string;
  senderSlug?: string;
  messageCount: number;
  sizeBytes: number;
  updatedAt: string;
}

interface ArchiveStoreData {
  messages: ArchivedMessage[];
  files: Record<string, ArchivePdfEntry>;
}

const revokedSessionIds = new Map<string, number>();
const unlockAttempts = new Map<string, { count: number; resetAt: number }>();

let resolvedStorageRoot: string | null = null;
let cachedStorageMode: Exclude<ArchiveStorageMode, 'cloud_kv'> | null = null;

function getWritableStorageRoot(): {
  dir: string;
  diskMode: Exclude<ArchiveStorageMode, 'cloud_kv'>;
} {
  if (resolvedStorageRoot && cachedStorageMode) {
    return { dir: resolvedStorageRoot, diskMode: cachedStorageMode };
  }

  const preferTmp = process.env.VERCEL === '1' || process.env.VERCEL === 'true';
  if (!preferTmp) {
    try {
      fs.mkdirSync(LOCAL_ARCHIVES_ROOT, { recursive: true });
      fs.accessSync(LOCAL_ARCHIVES_ROOT, fs.constants.W_OK);
      resolvedStorageRoot = LOCAL_ARCHIVES_ROOT;
      cachedStorageMode = 'local_disk';
      return { dir: resolvedStorageRoot, diskMode: cachedStorageMode };
    } catch {
      // Read-only filesystem (e.g., serverless container) -> fall through to os.tmpdir()
    }
  }

  fs.mkdirSync(TMP_ARCHIVES_ROOT, { recursive: true });
  resolvedStorageRoot = TMP_ARCHIVES_ROOT;
  cachedStorageMode = 'ephemeral_tmp';
  return { dir: resolvedStorageRoot, diskMode: cachedStorageMode };
}

function getKvRestConfig(): { url: string; token: string } | null {
  const rawUrl =
    stripPlaceholder(process.env.KV_REST_API_URL) ||
    stripPlaceholder(process.env.UPSTASH_REDIS_REST_URL);
  const rawToken =
    stripPlaceholder(process.env.KV_REST_API_TOKEN) ||
    stripPlaceholder(process.env.UPSTASH_REDIS_REST_TOKEN);

  if (!rawUrl || !rawToken) {
    return null;
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return { url: rawUrl.replace(/\/+$/, ''), token: rawToken };
  } catch {
    return null;
  }
}

export function getArchiveStorageMode(): ArchiveStorageMode {
  if (getKvRestConfig()) {
    return 'cloud_kv';
  }
  return getWritableStorageRoot().diskMode;
}

async function kvCommand<T = unknown>(args: (string | number)[]): Promise<T | null> {
  const cfg = getKvRestConfig();
  if (!cfg) return null;

  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });

  if (!res.ok) {
    throw new Error(`KV_HTTP_${res.status}`);
  }
  const payload = (await res.json()) as { result?: T; error?: string };
  if (payload.error) {
    throw new Error(payload.error);
  }
  return (payload.result ?? null) as T | null;
}

// Serialize mutations to keep concurrent writes consistent within an instance.
let writeQueue: Promise<unknown> = Promise.resolve();

function enqueueMutation<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => undefined);
  return next;
}

function getStoreFilePath(): string {
  return path.join(getWritableStorageRoot().dir, 'messages-store.json');
}

function loadLocalStoreSync(): ArchiveStoreData {
  try {
    const storePath = getStoreFilePath();
    if (!fs.existsSync(storePath)) {
      return { messages: [], files: {} };
    }
    const raw = fs.readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ArchiveStoreData>;
    return {
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      files: parsed.files && typeof parsed.files === 'object' ? parsed.files : {},
    };
  } catch {
    return { messages: [], files: {} };
  }
}

function saveLocalStoreSync(data: ArchiveStoreData): void {
  try {
    const { dir } = getWritableStorageRoot();
    fs.mkdirSync(dir, { recursive: true });
    const storePath = path.join(dir, 'messages-store.json');
    const tmpPath = `${storePath}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, storePath);
  } catch {
    // Ignore local cache write failures when cloud KV is active
  }
}

async function loadStore(): Promise<{ data: ArchiveStoreData; storageMode: ArchiveStorageMode }> {
  const kv = getKvRestConfig();
  if (kv) {
    try {
      const raw = await kvCommand<string>(['GET', KV_STORE_KEY]);
      if (typeof raw === 'string' && raw.trim()) {
        const parsed = JSON.parse(raw) as Partial<ArchiveStoreData>;
        return {
          data: {
            messages: Array.isArray(parsed.messages) ? parsed.messages : [],
            files: parsed.files && typeof parsed.files === 'object' ? parsed.files : {},
          },
          storageMode: 'cloud_kv',
        };
      }
      return { data: { messages: [], files: {} }, storageMode: 'cloud_kv' };
    } catch (err) {
      console.warn('[Archive KV read fallback]', err);
    }
  }

  const { diskMode } = getWritableStorageRoot();
  return { data: loadLocalStoreSync(), storageMode: diskMode };
}

async function saveStore(data: ArchiveStoreData): Promise<ArchiveStorageMode> {
  saveLocalStoreSync(data);
  const kv = getKvRestConfig();
  if (kv) {
    try {
      await kvCommand(['SET', KV_STORE_KEY, JSON.stringify(data)]);
      return 'cloud_kv';
    } catch (err) {
      console.warn('[Archive KV write fallback]', err);
    }
  }
  return getWritableStorageRoot().diskMode;
}

export function resolveSafeArchivePath(relativePath: string): string | null {
  if (!relativePath || typeof relativePath !== 'string' || relativePath.includes('\0')) {
    return null;
  }
  const cleaned = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned.toLowerCase().endsWith('.pdf')) {
    return null;
  }
  const { dir } = getWritableStorageRoot();
  const resolved = path.resolve(dir, cleaned);
  if (!resolved.startsWith(dir + path.sep)) {
    return null;
  }
  return resolved;
}

export function slugifySender(rawSender: string): string {
  const normalized = rawSender
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return normalized || 'inconnu';
}

export function normalizeSource(rawSource: unknown, rawApp?: unknown): ArchiveSource {
  const s = typeof rawSource === 'string' ? rawSource.trim().toLowerCase() : '';
  const app = typeof rawApp === 'string' ? rawApp.trim().toLowerCase() : '';
  if (s === 'whatsapp' || s.includes('whatsapp') || app.includes('whatsapp')) {
    return 'whatsapp';
  }
  if (
    s === 'sms' ||
    s === 'mms' ||
    s === 'texte' ||
    app === 'sms' ||
    app.includes('messages')
  ) {
    return 'sms';
  }
  return 'autre_app';
}

function formatDateAndTime(rawTimestamp: unknown): {
  iso: string;
  dateKey: string;
  timeLabel: string;
} {
  let date: Date;
  if (typeof rawTimestamp === 'number' && Number.isFinite(rawTimestamp)) {
    const ms = rawTimestamp < 1e12 ? rawTimestamp * 1000 : rawTimestamp;
    date = new Date(ms);
  } else if (typeof rawTimestamp === 'string' && rawTimestamp.trim()) {
    const asNum = Number(rawTimestamp.trim());
    if (Number.isFinite(asNum) && /^\d{10,13}$/.test(rawTimestamp.trim())) {
      const ms = asNum < 1e12 ? asNum * 1000 : asNum;
      date = new Date(ms);
    } else {
      date = new Date(rawTimestamp.trim());
    }
  } else {
    date = new Date();
  }

  if (Number.isNaN(date.getTime())) {
    date = new Date();
  }

  const timeZone = process.env.ARCHIVE_TIMEZONE?.trim() || 'Europe/Paris';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
    const dateKey = `${get('year')}-${get('month')}-${get('day')}`;
    const timeLabel = `${get('hour')}:${get('minute')}:${get('second')}`;
    return { iso: date.toISOString(), dateKey, timeLabel };
  } catch {
    const iso = date.toISOString();
    return {
      iso,
      dateKey: iso.slice(0, 10),
      timeLabel: iso.slice(11, 19),
    };
  }
}

function toPdfSafeText(input: string): string {
  return input
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u0153/g, 'oe')
    .replace(/\u0152/g, 'OE')
    .replace(/\u20AC/g, 'EUR')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

function sourceDisplayLabel(source: ArchiveSource | 'toutes'): string {
  if (source === 'whatsapp') return 'WhatsApp';
  if (source === 'sms') return 'SMS';
  if (source === 'autre_app') return 'Autre application';
  return 'Toutes sources';
}

export function buildMessagesPdfBuffer(params: {
  title: string;
  subtitle: string;
  messages: ArchivedMessage[];
}): Buffer {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (needed = 14) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };

  doc.setFillColor(248, 244, 238);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(111, 78, 95);
  doc.text(toPdfSafeText(params.title), margin, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(110, 99, 103);
  doc.text(toPdfSafeText(params.subtitle), margin, 22);
  doc.setDrawColor(229, 221, 210);
  doc.line(0, 32, pageWidth, 32);

  y = 42;

  const sorted = [...params.messages].sort((a, b) =>
    a.horodatage.localeCompare(b.horodatage)
  );

  for (const item of sorted) {
    const headerLine = toPdfSafeText(
      `[${item.dateKey} ${item.timeLabel}] ${sourceDisplayLabel(item.source)} (${item.application}) - ${item.expediteur}`
    );
    const bodyLines = doc.splitTextToSize(
      toPdfSafeText(item.message || '(Message vide)'),
      contentWidth - 4
    ) as string[];

    const blockHeight = 6 + bodyLines.length * 4.6 + 6;
    ensureSpace(Math.min(blockHeight, pageHeight - 40));

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(38, 32, 35);
    const wrappedHeader = doc.splitTextToSize(headerLine, contentWidth) as string[];
    for (const hLine of wrappedHeader) {
      ensureSpace(6);
      doc.text(hLine, margin, y);
      y += 4.8;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(58, 50, 54);
    for (const line of bodyLines) {
      ensureSpace(6);
      doc.text(line, margin + 2, y);
      y += 4.6;
    }

    y += 2;
    doc.setDrawColor(235, 228, 219);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(130, 120, 124);
    doc.text(
      `PRUNELLE CARE · Archive confidentielle · Page ${p}/${totalPages}`,
      margin,
      pageHeight - 10
    );
  }

  return Buffer.from(doc.output('arraybuffer'));
}

function writePdfBestEffort(relativePath: string, buffer: Buffer): void {
  try {
    const safePath = resolveSafeArchivePath(relativePath);
    if (!safePath) return;
    fs.mkdirSync(path.dirname(safePath), { recursive: true });
    const tmpPath = `${safePath}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpPath, buffer);
    fs.renameSync(tmpPath, safePath);
  } catch {
    // On serverless or restricted hosts, PDFs are rebuilt on-the-fly from persisted messages.
  }
}

export async function ingestArchiveMessage(rawPayload: {
  id?: unknown;
  source?: unknown;
  application?: unknown;
  expediteur?: unknown;
  message?: unknown;
  horodatage?: unknown;
}): Promise<{ duplicate: boolean; message: ArchivedMessage; updatedFiles: string[] }> {
  const source = normalizeSource(rawPayload.source, rawPayload.application);
  const application =
    typeof rawPayload.application === 'string' && rawPayload.application.trim()
      ? rawPayload.application.trim().slice(0, 80)
      : sourceDisplayLabel(source);
  const expediteur =
    typeof rawPayload.expediteur === 'string' && rawPayload.expediteur.trim()
      ? rawPayload.expediteur.trim().slice(0, 160)
      : 'Expéditeur inconnu';
  const messageText =
    typeof rawPayload.message === 'string' ? rawPayload.message.trim().slice(0, 8000) : '';

  if (!messageText) {
    throw new Error('EMPTY_MESSAGE');
  }

  const { iso, dateKey, timeLabel } = formatDateAndTime(rawPayload.horodatage);
  const senderSlug = slugifySender(expediteur);

  const explicitId =
    typeof rawPayload.id === 'string' && rawPayload.id.trim()
      ? rawPayload.id.trim().slice(0, 180)
      : '';
  const dedupeId =
    explicitId ||
    crypto
      .createHash('sha256')
      .update(`${source}|${application}|${expediteur}|${iso}|${messageText}`)
      .digest('hex');

  return enqueueMutation(async () => {
    const { data: store } = await loadStore();
    const existing = store.messages.find((m) => m.id === dedupeId);
    if (existing) {
      return { duplicate: true, message: existing, updatedFiles: [] };
    }

    const entry: ArchivedMessage = {
      id: dedupeId,
      source,
      application,
      expediteur,
      senderSlug,
      message: messageText,
      horodatage: iso,
      dateKey,
      timeLabel,
      receivedAt: new Date().toISOString(),
    };

    store.messages.push(entry);

    const updatedFiles: string[] = [];
    const nowIso = new Date().toISOString();

    // 1. Consolidated daily PDF: YYYY-MM-DD/messages-YYYY-MM-DD.pdf
    const dailyMessages = store.messages.filter((m) => m.dateKey === dateKey);
    const dailyRelPath = `${dateKey}/messages-${dateKey}.pdf`;
    const dailyBuf = buildMessagesPdfBuffer({
      title: `Messages du ${dateKey}`,
      subtitle: `${dailyMessages.length} message(s) · Toutes sources confondues`,
      messages: dailyMessages,
    });
    writePdfBestEffort(dailyRelPath, dailyBuf);
    store.files[dailyRelPath] = {
      relativePath: dailyRelPath,
      fileName: `messages-${dateKey}.pdf`,
      kind: 'daily',
      date: dateKey,
      source: 'toutes',
      expediteur: 'Tous les expéditeurs',
      messageCount: dailyMessages.length,
      sizeBytes: dailyBuf.length,
      updatedAt: nowIso,
    };
    updatedFiles.push(dailyRelPath);

    // 2. Per-sender PDF when source is whatsapp or sms
    if (source === 'whatsapp' || source === 'sms') {
      const convMessages = store.messages.filter(
        (m) => m.dateKey === dateKey && m.source === source && m.senderSlug === senderSlug
      );
      const convRelPath = `${dateKey}/${source}/${senderSlug}.pdf`;
      const convBuf = buildMessagesPdfBuffer({
        title: `${sourceDisplayLabel(source)} · ${expediteur}`,
        subtitle: `Date : ${dateKey} · ${convMessages.length} message(s)`,
        messages: convMessages,
      });
      writePdfBestEffort(convRelPath, convBuf);
      store.files[convRelPath] = {
        relativePath: convRelPath,
        fileName: `${senderSlug}.pdf`,
        kind: 'conversation',
        date: dateKey,
        source,
        expediteur,
        senderSlug,
        messageCount: convMessages.length,
        sizeBytes: convBuf.length,
        updatedAt: nowIso,
      };
      updatedFiles.push(convRelPath);
    }

    await saveStore(store);
    return { duplicate: false, message: entry, updatedFiles };
  });
}

export function verifyArchivePasscode(candidate: string): boolean {
  if (typeof candidate !== 'string') {
    return false;
  }
  const clean = candidate
    .replace(/[\uFF10-\uFF19]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xff10 + 48))
    .replace(/\s+/g, '')
    .trim();
  if (!clean) {
    return false;
  }

  const envPasscode = stripPlaceholder(process.env.ARCHIVE_PASSCODE)?.replace(/\s+/g, '');
  if (envPasscode) {
    const a = crypto.createHash('sha256').update(clean).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const derived = crypto.scryptSync(clean, PASSCODE_SALT, 64);
  const expected = Buffer.from(DEFAULT_PASSCODE_SCRYPT, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function verifyWebhookToken(candidate: string | undefined): {
  configured: boolean;
  valid: boolean;
} {
  const expected =
    stripPlaceholder(process.env.ARCHIVE_WEBHOOK_TOKEN) ||
    stripPlaceholder(process.env.JETON_WEBHOOK_ARCHIVE);
  if (!expected) {
    return { configured: false, valid: false };
  }
  if (!candidate || !candidate.trim()) {
    return { configured: true, valid: false };
  }
  const a = crypto.createHash('sha256').update(candidate.trim()).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return { configured: true, valid: crypto.timingSafeEqual(a, b) };
}

export function checkUnlockRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const entry = unlockAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= 5) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordUnlockFailure(clientKey: string): void {
  const now = Date.now();
  const entry = unlockAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    unlockAttempts.set(clientKey, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return;
  }
  entry.count += 1;
}

export function clearUnlockFailures(clientKey: string): void {
  unlockAttempts.delete(clientKey);
}

export function issueArchiveSessionToken(): { token: string; expiresInMs: number } {
  const sessionId = crypto.randomBytes(16).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = `${sessionId}.${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('hex');
  return { token: `${payload}.${sig}`, expiresInMs: SESSION_TTL_MS };
}

function pruneRevokedInMemory() {
  const now = Date.now();
  for (const [id, exp] of revokedSessionIds.entries()) {
    if (exp <= now) {
      revokedSessionIds.delete(id);
    }
  }
}

export async function validateArchiveSessionToken(
  authHeader: string | undefined
): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [sessionId, expiresAtStr, sig] = parts;
  if (!/^[a-f0-9]{32}$/.test(sessionId) || !/^\d+$/.test(expiresAtStr)) {
    return false;
  }

  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    return false;
  }

  const payload = `${sessionId}.${expiresAtStr}`;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('hex');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  pruneRevokedInMemory();
  const memRevokedUntil = revokedSessionIds.get(sessionId);
  if (memRevokedUntil && memRevokedUntil > Date.now()) {
    return false;
  }

  if (getKvRestConfig()) {
    try {
      const revokedFlag = await kvCommand<string>(['GET', `${KV_REVOKED_PREFIX}${sessionId}`]);
      if (revokedFlag) {
        return false;
      }
    } catch {
      // Allow verified HMAC token if KV revocation check experiences transient glitch
    }
  }

  return true;
}

export async function revokeArchiveSessionToken(
  authHeader: string | undefined
): Promise<void> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return;
  const [sessionId] = parts;
  if (!/^[a-f0-9]{32}$/.test(sessionId)) return;

  revokedSessionIds.set(sessionId, Date.now() + SESSION_TTL_MS);
  if (getKvRestConfig()) {
    try {
      await kvCommand(['SET', `${KV_REVOKED_PREFIX}${sessionId}`, '1', 'EX', '900']);
    } catch {
      // Ignore KV revocation errors
    }
  }
}

export async function listArchivedPdfs(filters: {
  date?: string;
  source?: string;
  sender?: string;
}): Promise<{
  files: ArchivePdfEntry[];
  dates: string[];
  totalMessages: number;
  webhookConfigured: boolean;
  storageMode: ArchiveStorageMode;
}> {
  const { data: store, storageMode } = await loadStore();
  const dateFilter = filters.date?.trim() || '';
  const sourceFilter = filters.source?.trim() || '';
  const senderFilter = filters.sender?.trim().toLowerCase() || '';

  const allFiles = Object.values(store.files).sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    if (a.kind !== b.kind) return a.kind === 'daily' ? -1 : 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  const dates = Array.from(new Set(allFiles.map((f) => f.date))).sort((a, b) =>
    b.localeCompare(a)
  );

  const filtered = allFiles.filter((f) => {
    if (dateFilter && f.date !== dateFilter) return false;
    if (sourceFilter && sourceFilter !== 'all') {
      if (f.source !== sourceFilter) return false;
    }
    if (senderFilter) {
      const matchesSender =
        f.expediteur.toLowerCase().includes(senderFilter) ||
        f.fileName.toLowerCase().includes(senderFilter);
      if (!matchesSender) return false;
    }
    return true;
  });

  const webhookConfigured = Boolean(
    stripPlaceholder(process.env.ARCHIVE_WEBHOOK_TOKEN) ||
      stripPlaceholder(process.env.JETON_WEBHOOK_ARCHIVE)
  );

  return {
    files: filtered,
    dates,
    totalMessages: store.messages.length,
    webhookConfigured,
    storageMode,
  };
}

export async function readArchivedPdfFile(relativePath: string): Promise<{
  fileName: string;
  buffer: Buffer;
} | null> {
  const safePath = resolveSafeArchivePath(relativePath);
  if (!safePath) {
    return null;
  }

  const { data: store } = await loadStore();
  const normalizedRel = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const meta = store.files[normalizedRel];
  if (!meta) {
    return null;
  }

  if (fs.existsSync(safePath)) {
    return {
      fileName: meta.fileName,
      buffer: fs.readFileSync(safePath),
    };
  }

  // Rebuild dynamically from persisted store messages (serverless cold start / cloud KV mode)
  let matching: ArchivedMessage[] = [];
  if (meta.kind === 'daily') {
    matching = store.messages.filter((m) => m.dateKey === meta.date);
    const buffer = buildMessagesPdfBuffer({
      title: `Messages du ${meta.date}`,
      subtitle: `${matching.length} message(s) · Toutes sources confondues`,
      messages: matching,
    });
    writePdfBestEffort(normalizedRel, buffer);
    return { fileName: meta.fileName, buffer };
  }

  const targetSlug = meta.senderSlug || slugifySender(meta.expediteur);
  matching = store.messages.filter(
    (m) =>
      m.dateKey === meta.date &&
      m.source === meta.source &&
      (m.senderSlug === targetSlug || slugifySender(m.expediteur) === targetSlug)
  );
  if (matching.length === 0) {
    return null;
  }
  const buffer = buildMessagesPdfBuffer({
    title: `${sourceDisplayLabel(meta.source)} · ${meta.expediteur}`,
    subtitle: `Date : ${meta.date} · ${matching.length} message(s)`,
    messages: matching,
  });
  writePdfBestEffort(normalizedRel, buffer);
  return { fileName: meta.fileName, buffer };
}

export async function buildFilteredSelectionPdf(filters: {
  date?: string;
  source?: string;
  sender?: string;
}): Promise<{ fileName: string; buffer: Buffer; count: number } | null> {
  const { data: store } = await loadStore();
  const dateFilter = filters.date?.trim() || '';
  const sourceFilter = filters.source?.trim() || '';
  const senderFilter = filters.sender?.trim().toLowerCase() || '';

  const matching = store.messages.filter((m) => {
    if (dateFilter && m.dateKey !== dateFilter) return false;
    if (sourceFilter && sourceFilter !== 'all' && m.source !== sourceFilter) return false;
    if (senderFilter) {
      const matches =
        m.expediteur.toLowerCase().includes(senderFilter) ||
        m.application.toLowerCase().includes(senderFilter);
      if (!matches) return false;
    }
    return true;
  });

  if (matching.length === 0) {
    return null;
  }

  const labelParts = ['archives'];
  if (dateFilter) labelParts.push(dateFilter);
  if (sourceFilter && sourceFilter !== 'all') labelParts.push(sourceFilter);
  if (senderFilter) labelParts.push(slugifySender(senderFilter));

  const titleDate = dateFilter ? `du ${dateFilter}` : 'consolidees';
  const sourceTxt =
    sourceFilter && sourceFilter !== 'all'
      ? sourceDisplayLabel(sourceFilter as ArchiveSource)
      : 'Toutes sources';
  const senderTxt = senderFilter ? ` · Filtre : ${filters.sender?.trim()}` : '';

  const buffer = buildMessagesPdfBuffer({
    title: `Extraction messages ${titleDate}`,
    subtitle: `${sourceTxt}${senderTxt} · ${matching.length} message(s)`,
    messages: matching,
  });

  return {
    fileName: `${labelParts.join('-')}.pdf`,
    buffer,
    count: matching.length,
  };
}
