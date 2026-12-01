export interface ArticleAuthor {
  id: number;
  username: string;
  profileImageUrl: string | null;
}

export interface Article {
  id: number;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string | null;
  likesCount: number;
  commentsCount: number;
  author: ArticleAuthor;
}

export interface CreateArticleRequest {
  title: string;
  content: string;
}

export interface UpdateArticleRequest {
  title: string;
  content: string;
}

export interface UpdateArticleResponse {
  message: string;
  id: number;
  title: string;
  content: string;
  updatedAt: string;
}

export interface ArticleCommentUser {
  id: number;
  username: string;
  profileImageUrl: string | null;
}

export interface ArticleComment {
  id: number;
  user: ArticleCommentUser;
  content: string;
  createdAt: string;
}

export interface ArticleCommentsResponse {
  articleId: number;
  commensCount: number;
  comments: ArticleComment[];
}

export interface CreateCommentRequest {
  content: string;
}

export interface ArticleLikeUser {
  id: number;
  username: string;
  profileImageUrl: string | null;
}

export interface ArticleLikesResponse {
  articleId: number;
  likesCount: number;
  users: ArticleLikeUser[];
}

export interface ArticleLikeActionResponse {
  message: string;
  likesCount: number;
}
