import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Article, ArticleComment } from '../../core/models/article.models';
import { AuthService } from '../../core/services/auth';
import { ArticleService } from '../../core/services/article';
import { UserProfile } from '../../core/models/user.models';
import { UserService } from '../../core/services/user';
import { formatArticleDate } from '../../shared/utils/date-format';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-article-detail',
  styleUrl: './article-detail.css',
  templateUrl: './article-detail.html',
})
export class ArticleDetail implements OnInit {
  private readonly articleService = inject(ArticleService);
  private readonly authService = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly article = signal<Article | null>(null);
  readonly comments = signal<ArticleComment[]>([]);
  readonly currentUser = signal<UserProfile | null>(null);
  readonly isLoadingArticle = signal(true);
  readonly isLoadingComments = signal(true);
  readonly isSubmittingComment = signal(false);
  readonly pendingCommentDeletes = signal<ReadonlySet<number>>(new Set());
  readonly commentDeleteErrors = signal<Readonly<Record<number, string>>>({});
  readonly isLikeRequestPending = signal(true);
  readonly articleError = signal('');
  readonly commentsError = signal('');
  readonly commentError = signal('');
  readonly likeError = signal('');
  readonly currentUserError = signal('');
  readonly isLiked = signal(false);
  readonly canToggleLike = signal(false);
  readonly likesCount = signal(0);
  readonly commentForm = new FormGroup({
    content: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(2000)],
    }),
  });

  private articleId: number | null = null;

  ngOnInit(): void {
    const articleId = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(articleId) || articleId <= 0) {
      this.isLoadingArticle.set(false);
      this.articleError.set('Invalid article.');
      return;
    }

    this.articleId = articleId;
    this.loadArticle(articleId);
    this.loadComments(articleId);
    this.loadCurrentUser();
  }

  get formattedCreatedAt(): string {
    return formatArticleDate(this.article()?.createdAt);
  }

  getInitial(username: string | null | undefined): string {
    return username?.trim().charAt(0).toUpperCase() || '?';
  }

  formatCommentDate(value: string): string {
    return formatArticleDate(value);
  }

  toggleLike(): void {
    const article = this.article();
    if (!article || this.isLikeRequestPending() || !this.canToggleLike()) {
      return;
    }

    const shouldLike = !this.isLiked();
    const request = shouldLike
      ? this.articleService.likeArticle(article.id)
      : this.articleService.unlikeArticle(article.id);

    this.likeError.set('');
    this.isLikeRequestPending.set(true);
    request.pipe(finalize(() => this.isLikeRequestPending.set(false))).subscribe({
      next: (response) => {
        this.likesCount.set(response.likesCount);
        this.isLiked.set(shouldLike);
      },
      error: (error: unknown) => this.handleLikeError(error),
    });
  }

  submitComment(): void {
    const articleId = this.articleId;
    if (!articleId || this.commentForm.invalid || this.isSubmittingComment()) {
      this.commentForm.markAllAsTouched();
      return;
    }

    this.commentError.set('');
    this.isSubmittingComment.set(true);
    this.articleService
      .addArticleComment(articleId, this.commentForm.getRawValue())
      .pipe(finalize(() => this.isSubmittingComment.set(false)))
      .subscribe({
        next: () => {
          this.commentForm.reset({ content: '' });
          this.loadComments(articleId);
        },
        error: (error: unknown) => {
          this.commentError.set(
            this.getErrorMessage(error, 'Unable to post your comment. Please try again.'),
          );
        },
      });
  }

  requestDeleteComment(commentId: number): void {
    const articleId = this.articleId;
    const currentUserId = this.currentUser()?.id;
    const comment = this.comments().find((item) => item.id === commentId);
    if (
      !articleId ||
      currentUserId === undefined ||
      comment?.user.id !== currentUserId ||
      this.pendingCommentDeletes().has(commentId) ||
      !globalThis.confirm('Delete your comment? This cannot be undone.')
    ) {
      return;
    }

    this.commentDeleteErrors.update((errors) => ({ ...errors, [commentId]: '' }));
    this.pendingCommentDeletes.update((ids) => new Set(ids).add(commentId));
    this.articleService
      .deleteArticleComment(articleId, commentId)
      .pipe(finalize(() => this.removePendingCommentDelete(commentId)))
      .subscribe({
        next: () => {
          this.comments.update((comments) => comments.filter((item) => item.id !== commentId));
          this.article.update((article) =>
            article
              ? { ...article, commentsCount: Math.max(0, article.commentsCount - 1) }
              : article,
          );
        },
        error: (error: unknown) => {
          this.commentDeleteErrors.update((errors) => ({
            ...errors,
            [commentId]: this.getErrorMessage(
              error,
              error instanceof HttpErrorResponse && error.status === 403
                ? 'You can only delete your own comments.'
                : 'Unable to delete this comment. Please try again.',
            ),
          }));
        },
      });
  }

  private loadArticle(articleId: number): void {
    this.articleService
      .getArticleById(articleId)
      .pipe(finalize(() => this.isLoadingArticle.set(false)))
      .subscribe({
        next: (article) => {
          this.article.set(article);
          this.likesCount.set(article.likesCount);
          this.loadLikeState(articleId);
        },
        error: (error: unknown) => {
          this.articleError.set(
            this.getErrorMessage(error, 'Unable to load this article. Please try again later.'),
          );
        },
      });
  }

  private loadComments(articleId: number): void {
    this.isLoadingComments.set(true);
    this.commentsError.set('');
    this.articleService
      .getArticleComments(articleId)
      .pipe(finalize(() => this.isLoadingComments.set(false)))
      .subscribe({
        next: (response) => {
          this.comments.set(response.comments);
          const article = this.article();
          if (article) {
            this.article.set({ ...article, commentsCount: response.commensCount });
          }
        },
        error: (error: unknown) => {
          this.commentsError.set(
            this.getErrorMessage(error, 'Unable to load comments. Please try again.'),
          );
        },
      });
  }

  private loadCurrentUser(): void {
    const userId = this.authService.getUserId();
    if (userId === null) {
      this.handleUnauthorized();
      return;
    }

    this.userService.getUserById(userId).subscribe({
      next: (user) => this.currentUser.set(user),
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.handleUnauthorized();
          return;
        }
        this.currentUserError.set(this.getErrorMessage(error, 'Unable to load your profile.'));
      },
    });
  }

  private loadLikeState(articleId: number): void {
    const userId = this.authService.getUserId();
    this.articleService
      .getArticleLikes(articleId)
      .pipe(finalize(() => this.isLikeRequestPending.set(false)))
      .subscribe({
        next: (response) => {
          this.likesCount.set(response.likesCount);
          this.isLiked.set(userId !== null && response.users.some((user) => user.id === userId));
          this.canToggleLike.set(userId !== null);
        },
        error: (error: unknown) => {
          this.likeError.set(
            this.getErrorMessage(error, "Unable to load this article's like status."),
          );
        },
      });
  }

  private handleLikeError(error: unknown): void {
    this.likeError.set(
      this.getErrorMessage(error, 'Unable to update this like. Please try again.'),
    );
  }

  private handleUnauthorized(): void {
    this.authService.removeToken();
    void this.router.navigateByUrl('/login');
  }

  private removePendingCommentDelete(commentId: number): void {
    this.pendingCommentDeletes.update((ids) => {
      const updatedIds = new Set(ids);
      updatedIds.delete(commentId);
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

    if (error instanceof HttpErrorResponse && typeof error.error === 'string') {
      return error.error;
    }

    return fallback;
  }
}
