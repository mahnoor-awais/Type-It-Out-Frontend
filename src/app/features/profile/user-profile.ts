import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, HostListener, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  catchError,
  distinctUntilChanged,
  finalize,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
} from 'rxjs';
import { Article } from '../../core/models/article.models';
import { UserConnection, UserProfile } from '../../core/models/user.models';
import { ArticleService } from '../../core/services/article';
import { AuthService } from '../../core/services/auth';
import { UserService } from '../../core/services/user';
import { ArticleCard } from '../../shared/article-card/article-card';

@Component({
  standalone: true,
  imports: [ArticleCard, RouterLink],
  selector: 'app-user-profile-page',
  styleUrl: './user-profile.css',
  templateUrl: './user-profile.html',
})
export class UserProfilePage implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly articleService = inject(ArticleService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly userService = inject(UserService);

  private readonly targetUsername$ = this.route.paramMap.pipe(
    map((params) => params.get('username')?.trim() || null),
    distinctUntilChanged(),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly profile = signal<UserProfile | null>(null);
  readonly articles = signal<Article[]>([]);
  readonly targetUsername = signal<string | null>(null);
  readonly viewerId = signal<number | null>(null);
  readonly followingIds = signal<ReadonlySet<number>>(new Set());
  readonly connectionsListType = signal<'followers' | 'following' | null>(null);
  readonly connections = signal<UserConnection[]>([]);
  readonly pendingConnectionFollowIds = signal<ReadonlySet<number>>(new Set());
  readonly connectionFollowErrors = signal<Readonly<Record<number, string>>>({});
  readonly isLoadingProfile = signal(true);
  readonly isLoadingArticles = signal(true);
  readonly isLoadingFollowState = signal(true);
  readonly isLoadingConnections = signal(false);
  readonly isFollowRequestPending = signal(false);
  readonly profileError = signal('');
  readonly articlesError = signal('');
  readonly followStateError = signal('');
  readonly followError = signal('');
  readonly connectionsError = signal('');

  ngOnInit(): void {
    const viewerId = this.authService.getUserId();
    if (viewerId === null) {
      this.handleUnauthorized();
      return;
    }

    this.viewerId.set(viewerId);
    this.targetUsername$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((username) => this.resetPageState(username));
    this.loadProfileAndArticles();
    this.loadFollowing(viewerId);
  }

  getInitial(username: string): string {
    return username.trim().charAt(0).toUpperCase() || '?';
  }

  isFollowingProfile(): boolean {
    const targetUserId = this.profile()?.id;
    return targetUserId !== undefined && this.followingIds().has(targetUserId);
  }

  isFollowingConnection(userId: number): boolean {
    return this.followingIds().has(userId);
  }

  openConnections(type: 'followers' | 'following'): void {
    const profile = this.profile();
    if (!profile) {
      return;
    }

    this.connectionsListType.set(type);
    this.connections.set([]);
    this.connectionsError.set('');
    this.connectionFollowErrors.set({});
    this.isLoadingConnections.set(true);

    const connections$ =
      type === 'followers'
        ? this.userService.getFollowers(profile.id).pipe(map((response) => response.followers))
        : this.userService.getFollowing(profile.id).pipe(map((response) => response.following));

    connections$
      .pipe(
        finalize(() => {
          if (this.profile()?.id === profile.id && this.connectionsListType() === type) {
            this.isLoadingConnections.set(false);
          }
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (users) => {
          if (this.profile()?.id === profile.id && this.connectionsListType() === type) {
            this.connections.set(users);
          }
        },
        error: (error: unknown) => {
          if (this.profile()?.id === profile.id && this.connectionsListType() === type) {
            this.connectionsError.set(
              this.getErrorMessage(error, `Unable to load this user's ${type}.`),
            );
          }
        },
      });
  }

  closeConnections(): void {
    this.connectionsListType.set(null);
    this.connections.set([]);
    this.connectionsError.set('');
    this.isLoadingConnections.set(false);
  }

  toggleConnectionFollow(user: UserConnection): void {
    if (
      user.id === this.viewerId() ||
      this.pendingConnectionFollowIds().has(user.id) ||
      this.followStateError() ||
      this.isLoadingFollowState()
    ) {
      return;
    }

    const shouldFollow = !this.isFollowingConnection(user.id);
    this.pendingConnectionFollowIds.update((ids) => new Set(ids).add(user.id));
    this.connectionFollowErrors.update(({ [user.id]: _previousError, ...errors }) => errors);

    const request = shouldFollow
      ? this.userService.followUser(user.id)
      : this.userService.unfollowUser(user.id);

    request
      .pipe(
        finalize(() => this.removePendingConnectionFollow(user.id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.followingIds.update((ids) => {
            const updatedIds = new Set(ids);
            if (shouldFollow) {
              updatedIds.add(user.id);
            } else {
              updatedIds.delete(user.id);
            }
            return updatedIds;
          });
        },
        error: (error: unknown) => {
          this.connectionFollowErrors.update((errors) => ({
            ...errors,
            [user.id]: this.getErrorMessage(
              error,
              shouldFollow ? 'Unable to follow this user.' : 'Unable to unfollow this user.',
            ),
          }));
        },
      });
  }

  @HostListener('document:keydown.escape')
  closeConnectionsOnEscape(): void {
    if (this.connectionsListType()) {
      this.closeConnections();
    }
  }

  toggleFollow(): void {
    const profile = this.profile();
    if (
      !profile ||
      profile.id === this.viewerId() ||
      this.isLoadingFollowState() ||
      this.isFollowRequestPending() ||
      this.followStateError()
    ) {
      return;
    }

    const shouldFollow = !this.isFollowingProfile();
    this.followError.set('');
    this.isFollowRequestPending.set(true);

    const request = shouldFollow
      ? this.userService.followUser(profile.id)
      : this.userService.unfollowUser(profile.id);

    request.pipe(finalize(() => this.isFollowRequestPending.set(false))).subscribe({
      next: () => {
        this.followingIds.update((ids) => {
          const updatedIds = new Set(ids);
          if (shouldFollow) {
            updatedIds.add(profile.id);
          } else {
            updatedIds.delete(profile.id);
          }
          return updatedIds;
        });
        if (this.targetUsername() === profile.username) {
          this.profile.update((currentProfile) =>
            currentProfile
              ? {
                  ...currentProfile,
                  followersCount: Math.max(
                    0,
                    currentProfile.followersCount + (shouldFollow ? 1 : -1),
                  ),
                }
              : currentProfile,
          );
        }
      },
      error: (error: unknown) => {
        if (this.targetUsername() === profile.username) {
          this.followError.set(
            this.getErrorMessage(
              error,
              shouldFollow ? 'Unable to follow this user.' : 'Unable to unfollow this user.',
            ),
          );
        }
      },
    });
  }

  private resetPageState(username: string | null): void {
    this.closeConnections();
    this.connectionFollowErrors.set({});
    this.targetUsername.set(username);
    this.profile.set(null);
    this.articles.set([]);
    this.profileError.set('');
    this.articlesError.set('');
    this.followError.set('');
    this.isLoadingProfile.set(username !== null);
    this.isLoadingArticles.set(username !== null);

    if (username === null) {
      this.profileError.set('Invalid user profile.');
      this.isLoadingProfile.set(false);
      this.isLoadingArticles.set(false);
    }
  }

  private loadProfileAndArticles(): void {
    this.targetUsername$
      .pipe(
        switchMap((username) => {
          if (username === null) {
            return EMPTY;
          }

          return this.resolveUserId(username).pipe(
            switchMap((userId) => {
              if (userId === null) {
                if (this.isCurrentTarget(username)) {
                  this.profileError.set(
                    `Unable to resolve "${username}" to a user ID from the available article data. Open this profile from an article or a followers/following list.`,
                  );
                  this.isLoadingProfile.set(false);
                  this.isLoadingArticles.set(false);
                }
                return EMPTY;
              }

              return this.userService.getUserById(userId).pipe(
                switchMap((profile) => {
                  if (profile.username !== username) {
                    if (this.isCurrentTarget(username)) {
                      this.profileError.set(
                        'The available profile data does not match this username. Open the profile from a current user or article link.',
                      );
                      this.isLoadingProfile.set(false);
                      this.isLoadingArticles.set(false);
                    }
                    return EMPTY;
                  }

                  this.profile.set(profile);
                  this.isLoadingProfile.set(false);
                  return this.articleService.getUserArticles(profile.id).pipe(
                    tap((articles) => this.articles.set(articles)),
                    catchError((error: unknown) => {
                      if (this.isCurrentTarget(username)) {
                        this.articlesError.set(
                          this.getErrorMessage(error, "Unable to load this user's articles."),
                        );
                      }
                      return EMPTY;
                    }),
                    finalize(() => {
                      if (this.isCurrentTarget(username)) {
                        this.isLoadingArticles.set(false);
                      }
                    }),
                  );
                }),
              );
            }),
            catchError((error: unknown) => {
              if (this.isCurrentTarget(username)) {
                this.profileError.set(this.getErrorMessage(error, 'Unable to load this profile.'));
                this.isLoadingArticles.set(false);
              }
              return EMPTY;
            }),
            finalize(() => {
              if (this.isCurrentTarget(username)) {
                this.isLoadingProfile.set(false);
              }
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private resolveUserId(username: string) {
    const navigationState = history.state as { username?: unknown; userId?: unknown } | null;
    const navigationUserId = navigationState?.userId;
    if (
      navigationState?.username === username &&
      typeof navigationUserId === 'number' &&
      Number.isSafeInteger(navigationUserId) &&
      navigationUserId > 0
    ) {
      return of(navigationUserId);
    }

    return this.articleService
      .getArticles()
      .pipe(
        map(
          (articles) =>
            articles.find((article) => article.author.username === username)?.author.id ?? null,
        ),
      );
  }

  private loadFollowing(viewerId: number): void {
    this.userService
      .getFollowing(viewerId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.followingIds.set(new Set(response.following.map((user) => user.id)));
          this.isLoadingFollowState.set(false);
        },
        error: (error: unknown) => {
          this.followStateError.set(
            this.getErrorMessage(error, 'Unable to determine your follow status.'),
          );
          this.isLoadingFollowState.set(false);
        },
      });
  }

  private isCurrentTarget(username: string): boolean {
    return this.targetUsername() === username;
  }

  private removePendingConnectionFollow(userId: number): void {
    this.pendingConnectionFollowIds.update((ids) => {
      const updatedIds = new Set(ids);
      updatedIds.delete(userId);
      return updatedIds;
    });
  }

  private handleUnauthorized(): void {
    this.authService.removeToken();
    void this.router.navigateByUrl('/login');
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.handleUnauthorized();
      return 'Your session has expired. Please log in again.';
    }

    if (error instanceof HttpErrorResponse && error.status === 0) {
      return 'Unable to reach the server. Check your connection and try again.';
    }

    if (
      error instanceof HttpErrorResponse &&
      typeof error.error === 'object' &&
      error.error !== null &&
      'message' in error.error &&
      typeof error.error.message === 'string'
    ) {
      return error.error.message;
    }

    if (error instanceof HttpErrorResponse && typeof error.error === 'string') {
      return error.error;
    }

    return fallback;
  }
}
