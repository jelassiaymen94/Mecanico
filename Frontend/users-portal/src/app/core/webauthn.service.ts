import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthResponse } from './models';

export interface PublicKeyCredentialCreationOptionsJSON {
  [key: string]: unknown;
}

export interface PublicKeyCredentialRequestOptionsJSON {
  [key: string]: unknown;
}

export interface RegistrationStartResponse {
  challengeId: string;
  publicKeyCredentialCreationOptions: PublicKeyCredentialCreationOptionsJSON;
}

export interface AuthenticationStartResponse {
  challengeId: string;
  publicKeyCredentialRequestOptions: PublicKeyCredentialRequestOptionsJSON;
  userId: string;
}

export interface RegisterFinishRequest {
  challengeId: string;
  clientDataJson: string;
  attestationObject: string;
}

export interface AuthenticateStartRequest {
  username: string;
}

export interface AuthenticateFinishRequest {
  username?: string;
  challengeId: string;
  clientDataJson: string;
  authenticatorData: string;
  signature: string;
  userHandle?: string;
}

/**
 * WebAuthn / Passkeys client service. Relies on the browser's built-in
 * {@link PublicKeyCredential} API (FaceID, TouchID, Windows Hello, security keys).
 * All calls go through the Users service `/api/auth/webauthn/*` endpoints.
 */
@Injectable({ providedIn: 'root' })
export class WebAuthnService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/auth/webauthn`;

  /** True when the browser supports platform authenticators (passkeys). */
  isAvailable(): boolean {
    return typeof window !== 'undefined' && Boolean((window as any).PublicKeyCredential);
  }

  /** Check whether the current device can create a passkey. */
  async isUserVerifyingPlatformAuthenticatorAvailable(): Promise<boolean> {
    if (!this.isAvailable()) {
      return false;
    }
    try {
      return await (PublicKeyCredential as any).isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }

  /** Begin passkey registration for the signed-in user. */
  startRegistration(): Promise<RegistrationStartResponse> {
    return firstValueFrom(this.http.post<RegistrationStartResponse>(`${this.base}/register/start`, {}));
  }

  /** Complete passkey registration with the client attestation response. */
  finishRegistration(request: RegisterFinishRequest): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${this.base}/register/finish`, request));
  }

  /** Begin passkey authentication for the given username/email. */
  startAuthentication(username: string): Promise<AuthenticationStartResponse> {
    return firstValueFrom(
      this.http.post<AuthenticationStartResponse>(`${this.base}/authenticate/start`, { username }),
    );
  }

  /** Complete passkey authentication with the client assertion response. */
  finishAuthentication(request: AuthenticateFinishRequest): Promise<AuthResponse> {
    return firstValueFrom(this.http.post<AuthResponse>(`${this.base}/authenticate/finish`, request));
  }

  /* ------------------------------------------------------------------------
   * Helpers to convert between base64url (WebAuthn) and the raw types the browser expects.
   * ------------------------------------------------------------------------ */

  /** Decode a base64url string to a Uint8Array. */
  static decodeBase64Url(input: string): Uint8Array {
    let base64 = input.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) {
      base64 += '=';
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  /** Encode a Uint8Array to base64url (no padding). */
  static encodeBase64Url(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  /**
   * Converts the options object returned by the server into the format
   * {@code navigator.credentials.create} expects (challenge, user.id, credential ids as Uint8Array).
   */
  toCreateOptions(options: PublicKeyCredentialCreationOptionsJSON): any {
    const clone: any = JSON.parse(JSON.stringify(options));
    if (clone.challenge) {
      clone.challenge = WebAuthnService.decodeBase64Url(String(clone.challenge));
    }
    if (clone.user?.id) {
      clone.user.id = WebAuthnService.decodeBase64Url(String(clone.user.id));
    }
    if (Array.isArray(clone.excludeCredentials)) {
      clone.excludeCredentials = (clone.excludeCredentials as any[]).map((c: any) => ({
        ...c,
        id: c.id ? WebAuthnService.decodeBase64Url(String(c.id)) : c.id,
      }));
    }
    return clone;
  }

  /**
   * Converts the options object returned by the server into the format
   * {@code navigator.credentials.get} expects.
   */
  toGetOptions(options: PublicKeyCredentialRequestOptionsJSON): any {
    const clone: any = JSON.parse(JSON.stringify(options));
    if (clone.challenge) {
      clone.challenge = WebAuthnService.decodeBase64Url(String(clone.challenge));
    }
    if (Array.isArray(clone.allowCredentials)) {
      clone.allowCredentials = (clone.allowCredentials as any[]).map((c: any) => ({
        ...c,
        id: c.id ? WebAuthnService.decodeBase64Url(String(c.id)) : c.id,
      }));
    }
    return clone;
  }

  /**
   * Encodes the raw WebAuthn credential creation response into base64url strings
   * suitable for sending to the /register/finish endpoint.
   */
  encodeCreationResponse(credential: any): RegisterFinishRequest {
    const clientDataJSON = WebAuthnService.encodeBase64Url(
      new Uint8Array(credential.response.clientDataJSON as ArrayBuffer),
    );
    const attestationObject = WebAuthnService.encodeBase64Url(
      new Uint8Array(credential.response.attestationObject as ArrayBuffer),
    );
    return {
      challengeId: '', // filled by caller
      clientDataJson: clientDataJSON,
      attestationObject: attestationObject,
    };
  }

  /**
   * Encodes the raw WebAuthn assertion response into base64url strings for
   * the /authenticate/finish endpoint.
   */
  encodeAssertionResponse(assertion: any): AuthenticateFinishRequest {
    const clientDataJSON = WebAuthnService.encodeBase64Url(
      new Uint8Array(assertion.response.clientDataJSON as ArrayBuffer),
    );
    const authenticatorData = WebAuthnService.encodeBase64Url(
      new Uint8Array(assertion.response.authenticatorData as ArrayBuffer),
    );
    const signature = WebAuthnService.encodeBase64Url(
      new Uint8Array(assertion.response.signature as ArrayBuffer),
    );
    const userHandle = assertion.response.userHandle
      ? WebAuthnService.encodeBase64Url(new Uint8Array(assertion.response.userHandle as ArrayBuffer))
      : undefined;
    return {
      challengeId: '', // filled by caller
      clientDataJson: clientDataJSON,
      authenticatorData: authenticatorData,
      signature: signature,
      userHandle: userHandle,
    };
  }
}
