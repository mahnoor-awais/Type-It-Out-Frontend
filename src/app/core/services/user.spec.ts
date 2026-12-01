import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../constants/api.constants';
import { UpdateUserProfileResponse } from '../models/user.models';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { AuthService } from './auth';
import { UserService } from './user';

describe('UserService', () => {
  let service: UserService;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(UserService);
    httpTestingController = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).saveToken(createToken(5));
  });

  afterEach(() => {
    httpTestingController.verify();
    sessionStorage.clear();
  });

  it('gets followers for a user', () => {
    const response = {
      userId: 5,
      followersCount: 1,
      followers: [{ id: 8, username: 'reader', profileImageUrl: null }],
    };

    service.getFollowers(5).subscribe((result) => expect(result).toEqual(response));

    const request = httpTestingController.expectOne(`${API_BASE_URL}/User/5/followers`);
    expect(request.request.method).toBe('GET');
    request.flush(response);
  });

  it('gets following users for a user', () => {
    const response = {
      userId: 5,
      followingCount: 1,
      following: [{ id: 8, username: 'writer', profileImageUrl: null }],
    };

    service.getFollowing(5).subscribe((result) => expect(result).toEqual(response));

    const request = httpTestingController.expectOne(`${API_BASE_URL}/User/5/following`);
    expect(request.request.method).toBe('GET');
    request.flush(response);
  });

  it('follows a user using the authenticated follow endpoint', () => {
    service.followUser(8).subscribe();

    const request = httpTestingController.expectOne(`${API_BASE_URL}/Follows/8`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    expect(request.request.headers.get('Authorization')).toBe(
      `Bearer ${TestBed.inject(AuthService).getToken()}`,
    );
    request.flush({ message: 'User followed successfully.' });
  });

  it('unfollows a user using the authenticated unfollow endpoint', () => {
    service.unfollowUser(8).subscribe();

    const request = httpTestingController.expectOne(`${API_BASE_URL}/Follows/8`);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.headers.get('Authorization')).toBe(
      `Bearer ${TestBed.inject(AuthService).getToken()}`,
    );
    request.flush({ message: 'User unfollowed successfully.' });
  });

  it('updates the profile with the specified fields and publishes the update', () => {
    const update = {
      username: 'juliaaa',
      bio: 'A new bio',
      profileImageUrl: 'https://example.com/avatar.png',
    };
    const response = {
      message: 'Profile updated successfully.',
      id: 5,
      ...update,
    };
    let profileUpdate: UpdateUserProfileResponse | undefined;
    service.profileUpdates.subscribe((value) => (profileUpdate = value));

    service.updateProfile(update).subscribe((result) => expect(result).toEqual(response));

    const request = httpTestingController.expectOne(`${API_BASE_URL}/User/profile`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(update);
    expect(request.request.headers.get('Authorization')).toBe(
      `Bearer ${TestBed.inject(AuthService).getToken()}`,
    );
    request.flush(response);

    expect(profileUpdate).toEqual(response);
  });
});

function createToken(userId: number): string {
  const encode = (value: string) =>
    btoa(value).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const payload = JSON.stringify({
    sub: String(userId),
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
  return `${encode('{"alg":"HS256","typ":"JWT"}')}.${encode(payload)}.${encode('signature')}`;
}
