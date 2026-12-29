import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { HubAuthService } from '../../core/hub-auth.service';
import { ChatMessage, Conversation } from '../../core/models/chat.model';
import { ChatService, ChatSocket } from '../../core/services/chat.service';
import { apiErrorMessage } from '../../core/utils/http-error';

@Component({
  selector: 'app-messages-page',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './messages-page.component.html',
  styleUrl: './messages-page.component.css',
})
export class MessagesPageComponent {
  private readonly chatService = inject(ChatService);
  private readonly auth = inject(HubAuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly conversations = signal<Conversation[]>([]);
  readonly selectedConversation = signal<Conversation | null>(null);
  readonly messages = signal<ChatMessage[]>([]);
  readonly activeSocket = signal<ChatSocket | null>(null);
  readonly loadingConversations = signal(false);
  readonly loadingMessages = signal(false);
  readonly error = signal<string | null>(null);
  readonly draft = signal('');
  readonly sending = signal(false);
  readonly currentUserEmail = computed(() => this.auth.activeEmail());

  private readonly messageList = viewChild<ElementRef<HTMLDivElement>>('messageList');
  private readonly initialConversationId = this.readInitialConversationId();
  private initialConversationHandled = false;
  private socketSubscription?: Subscription;

  constructor() {
    // Reload conversations whenever the connected account changes (account switcher modal).
    // untracked(): the resets below touch signals that must NOT re-trigger this effect,
    // otherwise selecting a conversation (which sets activeSocket) would reload everything.
    effect(() => {
      const email = this.auth.activeEmail();
      untracked(() => {
        this.disconnectSocket();
        this.selectedConversation.set(null);
        this.messages.set([]);
        this.conversations.set([]);
        this.error.set(null);
        this.sending.set(false);
        this.initialConversationHandled = false;
        if (email) {
          this.loadConversations(email);
        }
      });
    });

    // Close the live socket when the user leaves the /messages page.
    this.destroyRef.onDestroy(() => {
      this.socketSubscription?.unsubscribe();
      this.activeSocket()?.close();
    });
  }

  refresh(): void {
    const email = this.currentUserEmail();
    if (!email) {
      return;
    }
    this.loadConversations(email);
  }

  selectConversation(conversation: Conversation): void {
    const email = this.currentUserEmail();
    if (!email) {
      return;
    }

    this.disconnectSocket();
    this.selectedConversation.set(conversation);
    this.messages.set([]);
    this.error.set(null);
    this.loadingMessages.set(true);

    this.chatService
      .getMessages(conversation.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          if (this.selectedConversation()?.id !== conversation.id) {
            return;
          }
          this.loadingMessages.set(false);
          this.messages.set(page.content);
          this.connectSocket(conversation.id, email);
          this.scrollToBottom();
        },
        error: (error) => {
          if (this.selectedConversation()?.id !== conversation.id) {
            return;
          }
          this.loadingMessages.set(false);
          this.error.set(apiErrorMessage(error, 'Impossible de charger les messages.'));
        },
      });
  }

  sendMessage(): void {
    const conversation = this.selectedConversation();
    const email = this.currentUserEmail();
    const content = this.draft().trim();
    if (!conversation || !email || !content || this.sending()) {
      return;
    }

    const socket = this.activeSocket();
    if (socket?.status() === 'open') {
      // Live path: the server persists the message then broadcasts it to every subscriber
      // (including this socket), so the message is appended from the incoming frame.
      if (socket.send(content)) {
        this.draft.set('');
        this.error.set(null);
      }
      return;
    }

    // REST fallback while the WebSocket is still connecting or unavailable.
    this.sending.set(true);
    this.chatService
      .sendMessage(conversation.id, email, content)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (message) => {
          this.sending.set(false);
          this.draft.set('');
          this.error.set(null);
          if (this.selectedConversation()?.id === conversation.id) {
            this.appendMessage(message);
          }
        },
        error: (error) => {
          this.sending.set(false);
          this.error.set(apiErrorMessage(error, "Le message n'a pas pu être envoyé."));
        },
      });
  }

  onComposerKeydown(event: Event): void {
    const keyboardEvent = event as KeyboardEvent;
    if (keyboardEvent.key === 'Enter' && !keyboardEvent.shiftKey) {
      keyboardEvent.preventDefault();
      this.sendMessage();
    }
  }

  isOwnMessage(message: ChatMessage): boolean {
    return message.senderId === this.currentUserEmail();
  }

  counterpart(conversation: Conversation): string {
    return conversation.buyerId === this.currentUserEmail()
      ? conversation.sellerId
      : conversation.buyerId;
  }

  counterpartRole(conversation: Conversation): string {
    return conversation.buyerId === this.currentUserEmail() ? 'Vendeur' : 'Acheteur';
  }

  private loadConversations(email: string): void {
    this.loadingConversations.set(true);
    this.chatService
      .getConversations(email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (conversations) => {
          this.loadingConversations.set(false);
          this.conversations.set(conversations);
          this.openInitialConversation(conversations, email);
        },
        error: (error) => {
          this.loadingConversations.set(false);
          this.error.set(apiErrorMessage(error, 'Impossible de charger les conversations.'));
        },
      });
  }

  /** Opens the conversation passed as ?conversation=ID (from "Contacter le vendeur"). */
  private openInitialConversation(conversations: Conversation[], email: string): void {
    const requestedId = this.initialConversationId;
    if (requestedId === null || this.initialConversationHandled || this.selectedConversation()) {
      return;
    }
    this.initialConversationHandled = true;

    const match = conversations.find((conversation) => conversation.id === requestedId);
    if (match) {
      this.selectConversation(match);
      return;
    }

    // The conversation may not be in the list yet (e.g. created after the list was loaded).
    this.chatService
      .getConversation(requestedId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (conversation) => {
          if (!this.isParticipant(conversation, email)) {
            return;
          }
          this.conversations.update((list) => [
            conversation,
            ...list.filter((item) => item.id !== conversation.id),
          ]);
          this.selectConversation(conversation);
        },
        error: () => {
          // Unknown conversation or another user's thread: stay on the empty state.
        },
      });
  }

  private isParticipant(conversation: Conversation, email: string): boolean {
    return conversation.buyerId === email || conversation.sellerId === email;
  }

  private connectSocket(conversationId: number, email: string): void {
    this.disconnectSocket();
    const socket = this.chatService.connect(conversationId, email);
    this.activeSocket.set(socket);

    this.socketSubscription = socket.messages$.subscribe((message) => {
      if (this.selectedConversation()?.id !== conversationId) {
        return;
      }
      this.appendMessage(message);
    });
    this.socketSubscription.add(
      socket.errors$.subscribe((message) => this.error.set(message)),
    );
  }

  private appendMessage(message: ChatMessage): void {
    this.messages.update((list) =>
      list.some((item) => item.id === message.id) ? list : [...list, message],
    );
    this.conversations.update((list) =>
      list.map((conversation) =>
        conversation.id === message.conversationId
          ? {
              ...conversation,
              lastMessage: message.content,
              lastMessageAt: message.sentAt,
            }
          : conversation,
      ),
    );
    const selected = this.selectedConversation();
    if (selected && selected.id === message.conversationId) {
      this.selectedConversation.set({
        ...selected,
        lastMessage: message.content,
        lastMessageAt: message.sentAt,
      });
    }
    this.scrollToBottom();
  }

  private disconnectSocket(): void {
    this.socketSubscription?.unsubscribe();
    this.socketSubscription = undefined;
    this.activeSocket()?.close();
    this.activeSocket.set(null);
  }

  private scrollToBottom(): void {
    window.setTimeout(() => {
      const element = this.messageList()?.nativeElement;
      if (element) {
        element.scrollTop = element.scrollHeight;
      }
    }, 0);
  }

  private readInitialConversationId(): number | null {
    const raw = this.route.snapshot.queryParamMap.get('conversation');
    if (!raw) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
}
