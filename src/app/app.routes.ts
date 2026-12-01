import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { Login } from './features/auth/login/login';
import { Register } from './features/auth/register/register';
import { ArticleFeedPage } from './features/home/article-feed-page';
import { ArticleDetail } from './features/home/article-detail';
import { Home } from './features/home/home';
import { EditArticle } from './features/home/edit-article';
import { Profile } from './features/profile/profile';
import { UserProfilePage } from './features/profile/user-profile';
import { WriteArticle } from './features/home/write-article';

export const routes: Routes = [
  {
    path: '',
    component: Home,
    pathMatch: 'full',
    canActivate: [authGuard],
  },
  {
    path: 'home',
    redirectTo: '/',
    pathMatch: 'full',
  },
  {
    path: 'following',
    component: ArticleFeedPage,
    canActivate: [authGuard],
    data: { feedType: 'following' },
  },
  {
    path: 'write',
    component: WriteArticle,
    canActivate: [authGuard],
  },
  {
    path: 'my-articles',
    component: ArticleFeedPage,
    canActivate: [authGuard],
    data: { feedType: 'mine' },
  },
  {
    path: 'liked-articles',
    component: ArticleFeedPage,
    canActivate: [authGuard],
    data: { feedType: 'liked' },
  },
  {
    path: 'articles/:id/edit',
    component: EditArticle,
    canActivate: [authGuard],
  },
  {
    path: 'articles/:id',
    component: ArticleDetail,
    canActivate: [authGuard],
  },
  {
    path: 'profile',
    component: Profile,
    canActivate: [authGuard],
  },
  {
    path: 'profile/:username',
    component: UserProfilePage,
    canActivate: [authGuard],
  },
  {
    path: 'users/:username',
    redirectTo: 'profile/:username',
    pathMatch: 'full',
  },
  {
    path: 'register',
    component: Register,
    canActivate: [authGuard],
    data: { guestOnly: true },
  },
  {
    path: 'login',
    component: Login,
    canActivate: [authGuard],
    data: { guestOnly: true },
  },
  {
    path: '**',
    redirectTo: '',
  },
];
