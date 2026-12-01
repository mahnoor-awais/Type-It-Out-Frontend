import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { API_BASE_URL } from '../../constants/api.constants';
import { AuthService } from '../../core/services/auth';
import { ArticleDetail } from './article-detail';
import { vi } from 'vitest';

describe('ArticleDetail', () => {
  let component: ArticleDetail;
  let fixture: ComponentFixture<ArticleDetail>;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ArticleDetail],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '1' }) } },
        },
      ],
    }).compileComponents();

    TestBed.inject(AuthService).saveToken(createToken(5));
    fixture = TestBed.createComponent(ArticleDetail);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('loads article details, like state, current user, and comments', async () => {
    fixture.detectChanges();

    const articleRequest = httpTestingController.expectOne(
      (request) =>
        request.url === `${API_BASE_URL}/Articles/articleDetail` &&
        request.params.get('id') === '1',
    );
    articleRequest.flush(createArticle());
    httpTestingController.expectOne(`${API_BASE_URL}/Articles/1/comments`).flush({
      articleId: 1,
      commensCount: 1,
      comments: [createComment()],
    });
    httpTestingController.expectOne(`${API_BASE_URL}/User/5`).flush({
      id: 5,
      username: 'julia',
      bio: null,
      profileImageUrl: null,
      createdAt: '2026-11-16T12:04:10.5613167',
      articlesCount: 1,
      followersCount: 0,
      followingCount: 0,
    });
    httpTestingController.expectOne(`${API_BASE_URL}/Articles/1/likes`).flush({
      articleId: 1,
      likesCount: 2,
      users: [{ id: 5, username: 'julia', profileImageUrl: null }],
    });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.article()?.title).toBe('A detailed article');
    expect(component.isLiked()).toBe(true);
    expect(component.likesCount()).toBe(2);
    expect(component.comments()).toHaveLength(1);
    expect(component.currentUser()?.username).toBe('julia');
    expect(fixture.nativeElement.textContent).toContain('A thoughtful comment');
    expect(fixture.nativeElement.textContent).toContain('Nov 17, 2026');
    expect(fixture.nativeElement.querySelector('.article-author-name')?.getAttribute('href')).toBe(
      '/profile/writer',
    );
    expect(
      fixture.nativeElement.querySelector('.comment-item .comment-user-name')?.getAttribute('href'),
    ).toBe('/profile/julia');
  });

  it('posts a comment and refreshes the comment list', async () => {
    fixture.detectChanges();
    httpTestingController
      .expectOne(
        (request) =>
          request.url === `${API_BASE_URL}/Articles/articleDetail` &&
          request.params.get('id') === '1',
      )
      .flush(createArticle());
    httpTestingController.expectOne(`${API_BASE_URL}/Articles/1/comments`).flush({
      articleId: 1,
      commensCount: 0,
      comments: [],
    });
    httpTestingController.expectOne(`${API_BASE_URL}/User/5`).flush(createUser());
    httpTestingController.expectOne(`${API_BASE_URL}/Articles/1/likes`).flush({
      articleId: 1,
      likesCount: 0,
      users: [],
    });
    await fixture.whenStable();

    component.commentForm.setValue({ content: 'A new comment' });
    component.submitComment();

    const createRequest = httpTestingController.expectOne(`${API_BASE_URL}/Articles/1/comments`);
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual({ content: 'A new comment' });
    createRequest.flush({
      id: 3,
      articleId: 1,
      userId: 5,
      content: 'A new comment',
      createdAt: '2026-11-24T12:42:36.5715255',
    });

    httpTestingController.expectOne(`${API_BASE_URL}/Articles/1/comments`).flush({
      articleId: 1,
      commensCount: 1,
      comments: [createComment(3, 'A new comment')],
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.commentForm.controls.content.value).toBe('');
    expect(component.article()?.commentsCount).toBe(1);
    expect(component.comments()).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('A new comment');
  });

  it('lets the current user delete their comment and updates the comment count', async () => {
    fixture.detectChanges();
    httpTestingController
      .expectOne(
        (request) =>
          request.url === `${API_BASE_URL}/Articles/articleDetail` &&
          request.params.get('id') === '1',
      )
      .flush({ ...createArticle(), commentsCount: 2 });
    httpTestingController.expectOne(`${API_BASE_URL}/Articles/1/comments`).flush({
      articleId: 1,
      commensCount: 2,
      comments: [createComment(), createComment(3, 'Another user comment', 8)],
    });
    httpTestingController.expectOne(`${API_BASE_URL}/User/5`).flush(createUser());
    httpTestingController.expectOne(`${API_BASE_URL}/Articles/1/likes`).flush({
      articleId: 1,
      likesCount: 0,
      users: [],
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const deleteButtons = fixture.nativeElement.querySelectorAll(
      '.comment-delete-button',
    ) as NodeListOf<HTMLButtonElement>;
    expect(deleteButtons).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Another user comment');

    const confirmSpy = vi.fn(() => true);
    vi.stubGlobal('confirm', confirmSpy);
    deleteButtons[0].click();
    expect(confirmSpy).toHaveBeenCalledWith('Delete your comment? This cannot be undone.');

    const deleteRequest = httpTestingController.expectOne(
      `${API_BASE_URL}/Articles/1/comments/2`,
    );
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush({ message: 'Comment deleted successfully.' });
    fixture.detectChanges();

    expect(component.comments().map((comment) => comment.id)).toEqual([3]);
    expect(component.article()?.commentsCount).toBe(1);
    expect(fixture.nativeElement.textContent).not.toContain('A thoughtful comment');
    expect(fixture.nativeElement.textContent).toContain('Another user comment');
  });

  it('clears an expired session and redirects to login on a 401 response', async () => {
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();

    httpTestingController
      .expectOne(
        (request) =>
          request.url === `${API_BASE_URL}/Articles/articleDetail` &&
          request.params.get('id') === '1',
      )
      .flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    httpTestingController.expectOne(`${API_BASE_URL}/Articles/1/comments`).flush(
      {
        message: 'Unauthorized',
      },
      { status: 401, statusText: 'Unauthorized' },
    );
    httpTestingController
      .expectOne(`${API_BASE_URL}/User/5`)
      .flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect(TestBed.inject(AuthService).getToken()).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith('/login');
  });
});

function createArticle() {
  return {
    id: 1,
    title: 'A detailed article',
    content: 'Full content of the article.\nWith a second paragraph.',
    createdAt: '2026-11-17T12:55:40.252454',
    updatedAt: '2026-11-20T09:01:13.6138133',
    likesCount: 2,
    commentsCount: 0,
    author: {
      id: 7,
      username: 'writer',
      profileImageUrl: 'https://example.com/writer.jpg',
    },
  };
}

function createComment(id = 2, content = 'A thoughtful comment', userId = 5) {
  return {
    id,
    user: { id: userId, username: userId === 5 ? 'julia' : 'other-user', profileImageUrl: null },
    content,
    createdAt: '2026-11-24T12:42:36.5715255',
  };
}

function createUser() {
  return {
    id: 5,
    username: 'julia',
    bio: null,
    profileImageUrl: null,
    createdAt: '2026-11-16T12:04:10.5613167',
    articlesCount: 1,
    followersCount: 0,
    followingCount: 0,
  };
}

function createToken(userId: number): string {
  const encode = (value: string) =>
    btoa(value).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const payload = JSON.stringify({
    sub: String(userId),
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
  return `${encode('{"alg":"HS256","typ":"JWT"}')}.${encode(payload)}.${encode('signature')}`;
}
