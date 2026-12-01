import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Article } from '../../core/models/article.models';
import { ArticleService } from '../../core/services/article';
import { AuthService } from '../../core/services/auth';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-edit-article',
  styleUrl: './edit-article.css',
  templateUrl: './edit-article.html',
})
export class EditArticle implements OnInit {
  private readonly articleService = inject(ArticleService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly article = signal<Article | null>(null);
  readonly isLoadingArticle = signal(true);
  readonly isSavingArticle = signal(false);
  readonly loadError = signal('');
  readonly saveError = signal('');
  readonly articleForm = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    content: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  private articleId: number | null = null;

  ngOnInit(): void {
    const rawArticleId = this.route.snapshot.paramMap.get('id');
    const articleId = rawArticleId && /^\d+$/.test(rawArticleId) ? Number(rawArticleId) : NaN;
    if (!Number.isSafeInteger(articleId) || articleId <= 0) {
      this.isLoadingArticle.set(false);
      this.loadError.set('Invalid article.');
      return;
    }

    const currentUserId = this.authService.getUserId();
    if (currentUserId === null) {
      this.isLoadingArticle.set(false);
      this.handleUnauthorized();
      return;
    }

    this.articleId = articleId;
    this.articleService
      .getArticleById(articleId)
      .pipe(finalize(() => this.isLoadingArticle.set(false)))
      .subscribe({
        next: (article) => {
          if (article.author.id !== currentUserId) {
            this.loadError.set('You can only edit your own articles.');
            return;
          }

          this.article.set(article);
          this.articleForm.patchValue({
            title: article.title,
            content: article.content,
          });
        },
        error: (error: unknown) => {
          this.loadError.set(
            this.getErrorMessage(error, 'Unable to load this article for editing.'),
          );
        },
      });
  }

  submitUpdate(): void {
    const articleId = this.articleId;
    if (!articleId || !this.article() || this.articleForm.invalid || this.isSavingArticle()) {
      this.articleForm.markAllAsTouched();
      return;
    }

    const values = this.articleForm.getRawValue();
    const request = {
      title: values.title.trim(),
      content: values.content.trim(),
    };
    if (!request.title || !request.content) {
      this.saveError.set('Title and content cannot be empty.');
      this.articleForm.markAllAsTouched();
      return;
    }

    this.saveError.set('');
    this.isSavingArticle.set(true);
    this.articleService
      .updateArticle(articleId, request)
      .pipe(finalize(() => this.isSavingArticle.set(false)))
      .subscribe({
        next: () => void this.router.navigateByUrl('/my-articles'),
        error: (error: unknown) => {
          this.saveError.set(
            this.getErrorMessage(error, 'Unable to update your article. Please try again.'),
          );
        },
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

    if (error instanceof HttpErrorResponse && error.status === 403) {
      return 'You can only edit your own articles.';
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
