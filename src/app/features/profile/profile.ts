import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import {
  UpdateUserProfileRequest,
  UserConnection,
  UserProfile,
} from '../../core/models/user.models';
import { AuthService } from '../../core/services/auth';
import { UserService } from '../../core/services/user';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-profile',
  styleUrl: './profile.css',
  templateUrl: './profile.html',
})
export class Profile implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);

  readonly profile = signal<UserProfile | null>(null);
  readonly followers = signal<UserConnection[]>([]);
  readonly following = signal<UserConnection[]>([]);
  readonly isLoadingProfile = signal(true);
  readonly isLoadingFollowers = signal(true);
  readonly isLoadingFollowing = signal(true);
  readonly isSavingProfile = signal(false);
  readonly pendingFollowIds = signal<ReadonlySet<number>>(new Set());
  readonly followErrors = signal<Readonly<Record<number, string>>>({});
  readonly profileError = signal('');
  readonly followersError = signal('');
  readonly followingError = signal('');
  readonly updateError = signal('');
  readonly updateSuccess = signal('');
  readonly profileForm = new FormGroup({
    username: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3), Validators.maxLength(50)],
    }),
    bio: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
    profileImageUrl: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/)],
    }),
  });

  ngOnInit(): void {
    const userId = this.authService.getUserId();
    if (userId === null) {
      this.isLoadingProfile.set(false);
      this.handleUnauthorized();
      return;
    }

    this.loadProfile(userId);
    this.loadFollowers(userId);
    this.loadFollowing(userId);
  }

  getInitial(username: string): string {
    return username.trim().charAt(0).toUpperCase() || '?';
  }

  isFollowingUser(userId: number): boolean {
    return this.following().some((user) => user.id === userId);
  }

  toggleFollow(user: UserConnection): void {
    if (this.pendingFollowIds().has(user.id)) {
      return;
    }

    const shouldUnfollow = this.isFollowingUser(user.id);
    this.pendingFollowIds.update((ids) => new Set(ids).add(user.id));
    this.followErrors.update(({ [user.id]: _previousError, ...errors }) => errors);

    const request = shouldUnfollow
      ? this.userService.unfollowUser(user.id)
      : this.userService.followUser(user.id);

    request.pipe(finalize(() => this.removePendingFollow(user.id))).subscribe({
      next: () => {
        this.following.update((users) =>
          shouldUnfollow
            ? users.filter((followingUser) => followingUser.id !== user.id)
            : users.some((followingUser) => followingUser.id === user.id)
              ? users
              : [...users, user],
        );
        this.profile.update((profile) =>
          profile
            ? {
                ...profile,
                followingCount: Math.max(0, profile.followingCount + (shouldUnfollow ? -1 : 1)),
              }
            : profile,
        );
      },
      error: (error: unknown) => {
        this.followErrors.update((errors) => ({
          ...errors,
          [user.id]: this.getErrorMessage(
            error,
            shouldUnfollow ? 'Unable to unfollow this user.' : 'Unable to follow this user.',
          ),
        }));
      },
    });
  }

  saveProfile(): void {
    if (this.profileForm.invalid || this.isSavingProfile()) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const values = this.profileForm.getRawValue();
    const request: UpdateUserProfileRequest = {
      username: values.username.trim(),
      bio: values.bio.trim() || null,
      profileImageUrl: values.profileImageUrl.trim() || null,
    };

    this.updateError.set('');
    this.updateSuccess.set('');
    this.isSavingProfile.set(true);
    this.userService
      .updateProfile(request)
      .pipe(finalize(() => this.isSavingProfile.set(false)))
      .subscribe({
        next: (response) => {
          this.profile.update((profile) =>
            profile
              ? {
                  ...profile,
                  username: response.username,
                  bio: response.bio,
                  profileImageUrl: response.profileImageUrl,
                }
              : profile,
          );
          this.profileForm.patchValue({
            username: response.username,
            bio: response.bio ?? '',
            profileImageUrl: response.profileImageUrl ?? '',
          });
          this.updateSuccess.set(response.message);
        },
        error: (error: unknown) => {
          this.updateError.set(this.getErrorMessage(error, 'Unable to update your profile.'));
        },
      });
  }

  private loadProfile(userId: number): void {
    this.userService
      .getUserById(userId)
      .pipe(finalize(() => this.isLoadingProfile.set(false)))
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.profileForm.patchValue({
            username: profile.username,
            bio: profile.bio ?? '',
            profileImageUrl: profile.profileImageUrl ?? '',
          });
        },
        error: (error: unknown) => {
          this.profileError.set(this.getErrorMessage(error, 'Unable to load your profile.'));
        },
      });
  }

  private loadFollowers(userId: number): void {
    this.userService
      .getFollowers(userId)
      .pipe(finalize(() => this.isLoadingFollowers.set(false)))
      .subscribe({
        next: (response) => this.followers.set(response.followers),
        error: (error: unknown) => {
          this.followersError.set(this.getErrorMessage(error, 'Unable to load followers.'));
        },
      });
  }

  private loadFollowing(userId: number): void {
    this.userService
      .getFollowing(userId)
      .pipe(finalize(() => this.isLoadingFollowing.set(false)))
      .subscribe({
        next: (response) => this.following.set(response.following),
        error: (error: unknown) => {
          this.followingError.set(this.getErrorMessage(error, 'Unable to load following.'));
        },
      });
  }

  private handleUnauthorized(): void {
    this.authService.removeToken();
    void this.router.navigateByUrl('/login');
  }

  private removePendingFollow(userId: number): void {
    this.pendingFollowIds.update((ids) => {
      const updatedIds = new Set(ids);
      updatedIds.delete(userId);
      return updatedIds;
    });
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
