import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ChatMessage,
  ChatMessagePage,
  ChatOutboundFrame,
  ChatSocketStatus,
  Conversation,
} from '../models/chat.model';

/**
 * Native WebSocket connection to one conversation.
 *
 * Frames sent by the server are either a persisted ChatMessage (broadcast to every
 * participant) or an error frame { type: 'error', message }. No STOMP/SockJS dependency:
 * one socket, one conversation, JSON text frames.
 */
export class ChatSocket {
  readonly status = signal<ChatSocketStatus>('connecting');
  readonly messages$ = new Subject<ChatMessage>();
  readonly errors$ = new Subject<string>();

  private readonly socket: WebSocket;
  private manualClose = false;

  constructor(
    private readonly conversationId: number,
    private readonly userId: string,
    url: string,
  ) {
    this.socket = new WebSocket(url);
    this.socket.onopen = () => this.status.set('open');
    this.socket.onmessage = (event: MessageEvent<string>) => this.handleFrame(event.data);
    this.socket.onerror = () => {
      if (this.status() === 'connecting' && !this.manualClose) {
        this.errors$.next(
          'Connexion temps réel impossible. Vérifie que marketplace-service est démarré et joignable.',
        );
      }
    };
    this.socket.onclose = (event: CloseEvent) => {
      const previousStatus = this.status();
      this.status.set('closed');
      if (this.manualClose) {
        return;
      }
      if (event.reason) {
        this.errors$.next(`Connexion fermée : ${event.reason}`);
      } else if (previousStatus === 'open') {
        this.errors$.next('Connexion temps réel interrompue.');
      }
    };
  }

  send(content: string): boolean {
    const trimmed = content.trim();
    if (!trimmed) {
      return false;
    }
    if (this.socket.readyState !== WebSocket.OPEN) {
      this.errors$.next("Connexion en cours : le message n'a pas pu être envoyé.");
      return false;
    }
    const frame: ChatOutboundFrame = {
      conversationId: this.conversationId,
      senderId: this.userId,
      content: trimmed,
    };
    this.socket.send(JSON.stringify(frame));
    return true;
  }

  close(): void {
    this.manualClose = true;
    if (
      this.socket.readyState === WebSocket.OPEN ||
      this.socket.readyState === WebSocket.CONNECTING
    ) {
      this.socket.close();
    }
    this.status.set('closed');
  }

  private handleFrame(raw: string): void {
    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return;
    }
    if (!payload || typeof payload !== 'object') {
      return;
    }
    if ('type' in payload && (payload as { type?: unknown }).type === 'error') {
      const message = (payload as { message?: unknown }).message;
      this.errors$.next(typeof message === 'string' ? message : 'Erreur du chat.');
      return;
    }
    if ('id' in payload && 'content' in payload && 'senderId' in payload) {
      this.messages$.next(payload as ChatMessage);
    }
  }
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/v1/conversations`;

  getConversations(userId: string): Observable<Conversation[]> {
    const params = new HttpParams().set('userId', userId);
    return this.http.get<Conversation[]>(this.baseUrl, { params });
  }

  getConversation(conversationId: number): Observable<Conversation> {
    return this.http.get<Conversation>(`${this.baseUrl}/${conversationId}`);
  }

  openConversation(listingId: number, buyerId: string): Observable<Conversation> {
    return this.http.post<Conversation>(this.baseUrl, { listingId, buyerId });
  }

  getMessages(conversationId: number, page = 0, size = 200): Observable<ChatMessagePage> {
    const params = new HttpParams().set('page', String(page)).set('size', String(size));
    return this.http.get<ChatMessagePage>(`${this.baseUrl}/${conversationId}/messages`, { params });
  }

  /** REST fallback when the WebSocket is not open: persisted and broadcast to WS subscribers. */
  sendMessage(conversationId: number, senderId: string, content: string): Observable<ChatMessage> {
    return this.http.post<ChatMessage>(`${this.baseUrl}/${conversationId}/messages`, {
      senderId,
      content: content.trim(),
    });
  }

  connect(conversationId: number, userId: string): ChatSocket {
    const wsBase = environment.apiBaseUrl.replace(/^http/i, 'ws');
    const url =
      `${wsBase}/ws/chat?conversationId=${conversationId}` +
      `&userId=${encodeURIComponent(userId)}`;
    return new ChatSocket(conversationId, userId, url);
  }
}
