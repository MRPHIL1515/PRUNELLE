// Client-side cryptography utilities using Web Crypto API (SHA-256 for PIN + AES-256-GCM for sensitive health notes)

const ENC_PREFIX = 'ENC:';
const CHECK_PLAIN = 'CYCLE_CARE_VAULT_OK_V1';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSalt(byteLength = 16): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return toBase64(bytes);
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}::${pin}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return toBase64(new Uint8Array(hashBuffer));
}

export async function deriveAesKey(passphrase: string, saltB64: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const saltBytes = fromBase64(saltB64);
  const saltBuffer = saltBytes.buffer.slice(
    saltBytes.byteOffset,
    saltBytes.byteOffset + saltBytes.byteLength
  ) as ArrayBuffer;

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptText(plainText: string, key: CryptoKey | null): Promise<{ value: string; isEncrypted: boolean }> {
  if (!key || !plainText.trim()) {
    return { value: plainText, isEncrypted: false };
  }
  const encoder = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(plainText)
  );
  const combined = new Uint8Array(iv.length + encryptedBuffer.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(encryptedBuffer), iv.length);
  return {
    value: `${ENC_PREFIX}${toBase64(combined)}`,
    isEncrypted: true,
  };
}

export async function decryptText(storedValue: string, key: CryptoKey | null): Promise<{ text: string; locked: boolean }> {
  if (!storedValue) {
    return { text: '', locked: false };
  }
  if (!storedValue.startsWith(ENC_PREFIX)) {
    return { text: storedValue, locked: false };
  }
  if (!key) {
    return { text: '', locked: true };
  }
  try {
    const raw = fromBase64(storedValue.slice(ENC_PREFIX.length));
    const iv = raw.slice(0, 12);
    const cipherBytes = raw.slice(12);
    const decryptedBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipherBytes
    );
    return {
      text: new TextDecoder().decode(decryptedBuffer),
      locked: false,
    };
  } catch {
    return { text: '', locked: true };
  }
}

export async function createEncryptionCheck(key: CryptoKey): Promise<string> {
  const res = await encryptText(CHECK_PLAIN, key);
  return res.value;
}

export async function verifyEncryptionCheck(checkValue: string, key: CryptoKey): Promise<boolean> {
  if (!checkValue) return false;
  const res = await decryptText(checkValue, key);
  return !res.locked && res.text === CHECK_PLAIN;
}

export function isEncryptedPayload(val: string): boolean {
  return val.startsWith(ENC_PREFIX);
}
