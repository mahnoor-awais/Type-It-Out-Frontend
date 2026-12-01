import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '../../constants/api.constants';
import { AuthService } from '../../core/services/auth';
import { Profile } from './profile';

describe('Profile', () => {
  let component: Profile;
  let fixture: ComponentFixture<Profile>;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Profile],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    TestBed.inject(AuthService).saveToken(createToken(5));
    fixture = TestBed.createComponent(Profile);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    httpTestingController.expectOne(`${API_BASE_URL}/User/5`).flush(createProfile());
    httpTestingController.expectOne(`${API_BASE_URL}/User/5/followers`).flush({
      userId: 5,
      followersCount: 1,
      followers: [{ id: 8, username: 'reader', profileImageUrl: null }],
    });
    httpTestingController.expectOne(`${API_BASE_URL}/User/5/following`).flush({
      userId: 5,
      followingCount: 1,
      following: [{ id: 9, username: 'writer', profileImageUrl: 'https://example.com/writer.png' }],
    });
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTestingController.verify();
    sessionStorage.clear();
  });

  it('displays profile details, follower and following lists, and update fields', () => {
    expect(fixture.nativeElement.textContent).toContain('julia');
    expect(fixture.nativeElement.textContent).toContain('Followers (1)');
    expect(fixture.nativeElement.textContent).toContain('Following (1)');
    expect(fixture.nativeElement.textContent).toContain('reader');
    expect(fixture.nativeElement.textContent).toContain('writer');
    expect(fixture.nativeElement.querySelector('.connection-username')?.getAttribute('href')).toBe(
      '/profile/reader',
    );
    expect(component.profileForm.getRawValue()).toEqual({
      username: 'julia',
      bio: 'A bio',
      profileImageUrl: '',
    });
  });

  it('updates the profile with the form values and displays the response message', async () => {
    component.profileForm.setValue({
      username: 'juliaaa',
      bio: 'Updated bio',
      profileImageUrl: 'https://example.com/julia.png',
    });

    component.saveProfile();

    const request = httpTestingController.expectOne(`${API_BASE_URL}/User/profile`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      username: 'juliaaa',
      bio: 'Updated bio',
      profileImageUrl: 'https://example.com/julia.png',
    });
    request.flush({
      message: 'Profile updated successfully.',
      id: 5,
      username: 'juliaaa',
      bio: 'Updated bio',
      profileImageUrl: 'https://example.com/julia.png',
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.profile()?.username).toBe('juliaaa');
    expect(component.updateSuccess()).toBe('Profile updated successfully.');
    expect(fixture.nativeElement.textContent).toContain('Updated bio');
  });

  it('does not send an update for an invalid username or image URL', () => {
    component.profileForm.setValue({
      username: 'j',
      bio: 'A bio',
      profileImageUrl: 'not-a-url',
    });

    component.saveProfile();

    expect(component.profileForm.invalid).toBe(true);
    httpTestingController.expectNone({
      method: 'PUT',
      url: `${API_BASE_URL}/User/profile`,
    });
  });

  it('follows a follower and updates the following list and count', async () => {
    const followButton = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button.follow-toggle',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.trim() === 'Follow');
    expect(followButton).toBeDefined();

    followButton?.click();
    const request = httpTestingController.expectOne(`${API_BASE_URL}/Follows/8`);
    expect(request.request.method).toBe('POST');
    request.flush({ message: 'User followed successfully.' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.profile()?.followingCount).toBe(2);
    expect(component.following().some((user) => user.id === 8)).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Unfollow');
  });

  it('unfollows a user and removes them from the following list', async () => {
    const unfollowButton = Array.from(
      fixture.nativeElement.querySelectorAll(
        'button.follow-toggle',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.trim() === 'Unfollow');
    expect(unfollowButton).toBeDefined();

    unfollowButton?.click();
    const request = httpTestingController.expectOne(`${API_BASE_URL}/Follows/9`);
    expect(request.request.method).toBe('DELETE');
    request.flush({ message: 'User unfollowed successfully.' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.profile()?.followingCount).toBe(0);
    expect(component.following().some((user) => user.id === 9)).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Follow');
  });
});

function createProfile() {
  return {
    id: 5,
    username: 'julia',
    bio: 'A bio',
    profileImageUrl: null,
    createdAt: '2026-11-16T12:04:10.5613167',
    articlesCount: 1,
    followersCount: 1,
    followingCount: 1,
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
