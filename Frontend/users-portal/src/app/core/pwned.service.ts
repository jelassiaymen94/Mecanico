import { Injectable } from '@angular/core';

/**
 * Have I Been Pwned (Pwned Passwords) check using the k-anonymity model.
 *
 * Only the first 5 hex characters of the SHA-1 hash of the password are sent to
 * https://api.pwnedpasswords.com/range/{prefix}. The plaintext password and its full
 * hash never leave the browser.
 */
@Injectable({ providedIn: 'root' })
export class PwnedPasswordsService {
  private readonly baseUrl = 'https://api.pwnedpasswords.com/range/';

  async isPwned(password: string): Promise<boolean> {
    if (!password || password.length < 8) {
      return false;
    }
    try {
      const hash = (await sha1(password)).toUpperCase();
      const prefix = hash.substring(0, 5);
      const suffix = hash.substring(5);

      const res = await fetch(`${this.baseUrl}${prefix}`, { cache: 'no-store' });
      if (!res.ok) {
        // Fail open: if the Pwned API is unreachable, do not block the user.
        return false;
      }
      const body = await res.text();
      const suffixes = body
        .split('\n')
        .map((line) => line.trim().split(':')[0]?.toUpperCase())
        .filter(Boolean);
      return suffixes.includes(suffix);
    } catch {
      return false;
    }
  }
}

async function sha1(password: string): Promise<string> {
  const buffer = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password));
  const bytes = Array.from(new Uint8Array(buffer));
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}
