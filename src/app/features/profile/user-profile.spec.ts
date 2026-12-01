import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { API_BASE_URL } from '../../constants/api.constants';
import { AuthService } from '../../core/services/auth';
import { UserProfilePage } from './user-profile';

describe('UserProfilePage', () => {
  let component: UserProfilePage;
  let fixture: ComponentFixture<UserProfilePage>;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    history.replaceState(null, '', '/');
    const paramMap = convertToParamMap({ username: 'writer' });
    await TestBed.configureTestingModule({
      imports: [UserProfilePage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(paramMap), snapshot: { paramMap } },
        },
      ],
    }).compileComponents();

    TestBed.inject(AuthService).saveToken(createToken(5));
    fixture = TestBed.createComponent(UserProfilePage);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpTestingController.expectOne(`${API_BASE_URL}/Articles/articles`).flush([createArticle()]);
    httpTestingController.expectOne(`${API_BASE_URL}/User/5/following`).flush({
      userId: 5,
      followingCount: 0,
      following: [],
    });
    httpTestingController.expectOne(`${API_BASE_URL}/User/8`).flush(createProfile());
    httpTestingController.expectOne(`${API_BASE_URL}/User/8/articles`).flush([createArticle()]);
    await fixture.whenStable();
    fixture.detectChanges();
    httpTestingController.expectOne(`${API_BASE_URL}/Articles/21/likes`).flush({
      articleId: 21,
      likesCount: 0,
      users: [],
    });
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTestingController.verify();
    sessionStorage.clear();
  });

  it('shows the profile, authored articles, and links the article author', () => {
    expect(fixture.nativeElement.textContent).toContain('writer');
    expect(fixture.nativeElement.textContent).toContain('An article by this user');
    expect(fixture.nativeElement.textContent).toContain('1 followers');
    expect(fixture.nativeElement.querySelector('.article-author-link')?.getAttribute('href')).toBe(
      '/profile/writer',
    );
    expect(component.isFollowingProfile()).toBe(false);
  });

  it('resolves a refreshed username URL from article author data before fetching the profile by ID', async () => {
    expect(component.profile()?.id).toBe(8);
    expect(
      fixture.nativeElement.querySelector('.article-author-link')?.getAttribute('href'),
    ).toBe('/profile/writer');
  });

  it('uses the user ID carried by a username profile link when available', async () => {
    fixture.destroy();
    history.replaceState({ username: 'writer', userId: 8 }, '', '/profile/writer');
    fixture = TestBed.createComponent(UserProfilePage);
    component = fixture.componentInstance;
    fixture.detectChanges();

    httpTestingController.expectOne(`${API_BASE_URL}/User/5/following`).flush({
      userId: 5,
      followingCount: 0,
      following: [],
    });
    httpTestingController.expectOne(`${API_BASE_URL}/User/8`).flush(createProfile());
    httpTestingController.expectOne(`${API_BASE_URL}/User/8/articles`).flush([createArticle()]);
    await fixture.whenStable();
    fixture.detectChanges();
    httpTestingController.expectOne(`${API_BASE_URL}/Articles/21/likes`).flush({
      articleId: 21,
      likesCount: 0,
      users: [],
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.profile()?.username).toBe('writer');
    httpTestingController.expectNone(`${API_BASE_URL}/Articles/articles`);
  });

  it('follows and unfollows the profile user and synchronizes the follower count', async () => {
    const followButton = fixture.nativeElement.querySelector(
      '.user-profile-follow button',
    ) as HTMLButtonElement;
    expect(followButton.textContent?.trim()).toBe('Follow');

    followButton.click();
    const followRequest = httpTestingController.expectOne(`${API_BASE_URL}/Follows/8`);
    expect(followRequest.request.method).toBe('POST');
    followRequest.flush({ message: 'User followed successfully.' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.isFollowingProfile()).toBe(true);
    expect(component.profile()?.followersCount).toBe(2);
    expect(followButton.textContent?.trim()).toBe('Unfollow');

    followButton.click();
    const unfollowRequest = httpTestingController.expectOne(`${API_BASE_URL}/Follows/8`);
    expect(unfollowRequest.request.method).toBe('DELETE');
    unfollowRequest.flush({ message: 'User unfollowed successfully.' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.isFollowingProfile()).toBe(false);
    expect(component.profile()?.followersCount).toBe(1);
    expect(followButton.textContent?.trim()).toBe('Follow');
  });

  it('opens the followers list and lets the viewer follow a listed user', async () => {
    const followersButton = fixture.nativeElement.querySelector(
      '.user-profile-count-button[aria-label^="View"][aria-label$="followers"]',
    ) as HTMLButtonElement;
    followersButton.click();

    httpTestingController.expectOne(`${API_BASE_URL}/User/8/followers`).flush({
      userId: 8,
      followersCount: 1,
      followers: [{ id: 11, username: 'reader', profileImageUrl: null }],
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('reader');

    const followButton = fixture.nativeElement.querySelector(
      '.connections-modal-follow',
    ) as HTMLButtonElement;
    followButton.click();
    const request = httpTestingController.expectOne(`${API_BASE_URL}/Follows/11`);
    expect(request.request.method).toBe('POST');
    request.flush({ message: 'User followed successfully.' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.isFollowingConnection(11)).toBe(true);
    expect(followButton.textContent?.trim()).toBe('Unfollow');
  });

  it('opens the following list for the viewed user', async () => {
    const followingButton = fixture.nativeElement.querySelectorAll(
      '.user-profile-count-button',
    )[1] as HTMLButtonElement;
    followingButton.click();

    httpTestingController.expectOne(`${API_BASE_URL}/User/8/following`).flush({
      userId: 8,
      followingCount: 1,
      following: [{ id: 12, username: 'another-writer', profileImageUrl: null }],
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('another-writer');
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
  });
});

function createProfile() {
  return {
    id: 8,
    username: 'writer',
    bio: 'A public bio',
    profileImageUrl: null,
    createdAt: '2026-11-16T12:04:10.5613167',
    articlesCount: 1,
    followersCount: 1,
    followingCount: 2,
  };
}

function createArticle() {
  return {
    id: 21,
    title: 'An article by this user',
    content: 'Article content',
    createdAt: '2026-11-17T12:55:40.252454',
    updatedAt: null,
    likesCount: 0,
    commentsCount: 0,
    author: {
      id: 8,
      username: 'writer',
      profileImageUrl: null,
    },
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
