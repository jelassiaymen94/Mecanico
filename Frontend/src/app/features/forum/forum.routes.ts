import { Routes } from '@angular/router';
import { adminGuard } from '../../core/admin.guard';

export const FORUM_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Forum · Mecanico',
    loadComponent: () =>
      import('./pages/forum-list/forum-list.component').then((module) => module.ForumListComponent),
  },
  {
    path: 'new',
    title: 'Nouveau sujet · Mecanico',
    loadComponent: () =>
      import('./pages/forum-thread-form/forum-thread-form.component').then(
        (module) => module.ForumThreadFormComponent,
      ),
  },
  {
    path: 'moderation',
    canActivate: [adminGuard],
    title: 'Modération du forum · Mecanico',
    loadComponent: () =>
      import('./pages/forum-moderation/forum-moderation.component').then(
        (module) => module.ForumModerationComponent,
      ),
  },
  {
    path: ':id',
    title: 'Sujet du forum · Mecanico',
    loadComponent: () =>
      import('./pages/forum-thread/forum-thread.component').then(
        (module) => module.ForumThreadComponent,
      ),
  },
];
