import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../constants/api.constants';
import {
  Article,
  ArticleCommentsResponse,
  ArticleLikeActionResponse,
  ArticleLikesResponse,
  CreateCommentRequest,
  CreateArticleRequest,
  UpdateArticleRequest,
  UpdateArticleResponse,
} from '../models/article.models';

@Injectable({ providedIn: 'root' })
export class ArticleService {
  private readonly http = inject(HttpClient);

  getArticles(): Observable<Article[]> {
    return this.http.get<Article[]>(`${API_BASE_URL}/Articles/articles`);
  }

  getArticleById(articleId: number): Observable<Article> {
    return this.http.get<Article>(`${API_BASE_URL}/Articles/articleDetail`, {
      params: { id: articleId },
    });
  }

  getArticleComments(articleId: number): Observable<ArticleCommentsResponse> {
    return this.http.get<ArticleCommentsResponse>(`${API_BASE_URL}/Articles/${articleId}/comments`);
  }

  addArticleComment(articleId: number, request: CreateCommentRequest): Observable<unknown> {
    return this.http.post<unknown>(`${API_BASE_URL}/Articles/${articleId}/comments`, request);
  }

  deleteArticleComment(articleId: number, commentId: number): Observable<unknown> {
    return this.http.delete<unknown>(
      `${API_BASE_URL}/Articles/${articleId}/comments/${commentId}`,
    );
  }

  getFollowingArticles(): Observable<Article[]> {
    return this.http.get<Article[]>(`${API_BASE_URL}/Articles/followingArticles`);
  }

  getUserArticles(userId: number): Observable<Article[]> {
    return this.http.get<Article[]>(`${API_BASE_URL}/User/${userId}/articles`);
  }

  getUserLikedArticles(userId: number): Observable<Article[]> {
    return this.http.get<Article[]>(`${API_BASE_URL}/User/${userId}/liked-articles`);
  }

  createArticle(request: CreateArticleRequest): Observable<unknown> {
    return this.http.post<unknown>(`${API_BASE_URL}/Articles/articles`, request);
  }

  updateArticle(
    articleId: number,
    request: UpdateArticleRequest,
  ): Observable<UpdateArticleResponse> {
    return this.http.put<UpdateArticleResponse>(`${API_BASE_URL}/Articles/${articleId}`, request);
  }

  deleteArticle(articleId: number): Observable<unknown> {
    return this.http.delete<unknown>(`${API_BASE_URL}/Articles/${articleId}`);
  }

  getArticleLikes(articleId: number): Observable<ArticleLikesResponse> {
    return this.http.get<ArticleLikesResponse>(`${API_BASE_URL}/Articles/${articleId}/likes`);
  }

  likeArticle(articleId: number): Observable<ArticleLikeActionResponse> {
    return this.http.post<ArticleLikeActionResponse>(
      `${API_BASE_URL}/Articles/${articleId}/likes`,
      null,
    );
  }

  unlikeArticle(articleId: number): Observable<ArticleLikeActionResponse> {
    return this.http.delete<ArticleLikeActionResponse>(
      `${API_BASE_URL}/Articles/${articleId}/likes`,
    );
  }
}
