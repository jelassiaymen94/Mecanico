import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreatePostRequest,
  CreateThreadRequest,
  ForumCategory,
  ForumPost,
  ForumPostPage,
  ForumThread,
  ForumThreadPage,
  PostStatus,
  ThreadStatus,
  UpdateThreadRequest,
} from '../models/forum.model';

@Injectable({ providedIn: 'root' })
export class ForumService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.forumApiBaseUrl}/api/forum`;

  getCategories(): Observable<ForumCategory[]> {
    return this.http.get<ForumCategory[]>(`${this.baseUrl}/categories`);
  }

  getThreads(categoryId: string | null, page = 0, size = 10): Observable<ForumThreadPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (categoryId) {
      params = params.set('categoryId', categoryId);
    }
    return this.http.get<ForumThreadPage>(`${this.baseUrl}/threads`, { params });
  }

  getThread(id: string): Observable<ForumThread> {
    return this.http.get<ForumThread>(`${this.baseUrl}/threads/${id}`);
  }

  createThread(request: CreateThreadRequest): Observable<ForumThread> {
    return this.http.post<ForumThread>(`${this.baseUrl}/threads`, request);
  }

  updateThread(id: string, request: UpdateThreadRequest): Observable<ForumThread> {
    return this.http.put<ForumThread>(`${this.baseUrl}/threads/${id}`, request);
  }

  deleteThread(id: string): Observable<ForumThread> {
    return this.http.delete<ForumThread>(`${this.baseUrl}/threads/${id}`);
  }

  getPosts(threadId: string, page = 0, size = 20): Observable<ForumPostPage> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<ForumPostPage>(`${this.baseUrl}/threads/${threadId}/posts`, { params });
  }

  createPost(threadId: string, request: CreatePostRequest): Observable<ForumPost> {
    return this.http.post<ForumPost>(`${this.baseUrl}/threads/${threadId}/posts`, request);
  }

  updatePost(id: string, request: CreatePostRequest): Observable<ForumPost> {
    return this.http.put<ForumPost>(`${this.baseUrl}/posts/${id}`, request);
  }

  deletePost(id: string): Observable<ForumPost> {
    return this.http.delete<ForumPost>(`${this.baseUrl}/posts/${id}`);
  }

  getAdminThreads(
    status: ThreadStatus | '',
    categoryId: string | null,
    page = 0,
    size = 10,
  ): Observable<ForumThreadPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (status) {
      params = params.set('status', status);
    }
    if (categoryId) {
      params = params.set('categoryId', categoryId);
    }
    return this.http.get<ForumThreadPage>(`${this.baseUrl}/admin/threads`, { params });
  }

  moderateThread(id: string, status: ThreadStatus): Observable<ForumThread> {
    return this.http.put<ForumThread>(`${this.baseUrl}/admin/threads/${id}/status`, { status });
  }

  moderatePost(id: string, status: PostStatus): Observable<ForumPost> {
    return this.http.put<ForumPost>(`${this.baseUrl}/admin/posts/${id}/status`, { status });
  }
}
