import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, Subject, tap } from 'rxjs';
import { API_BASE_URL } from '../../constants/api.constants';
import {
  UpdateUserProfileRequest,
  UpdateUserProfileResponse,
  UserFollowersResponse,
  UserFollowingResponse,
  UserProfile,
} from '../models/user.models';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly profileUpdatesSubject = new Subject<UpdateUserProfileResponse>();

  readonly profileUpdates = this.profileUpdatesSubject.asObservable();

  getUserById(userId: number): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${API_BASE_URL}/User/${userId}`);
  }

  getFollowers(userId: number): Observable<UserFollowersResponse> {
    return this.http.get<UserFollowersResponse>(`${API_BASE_URL}/User/${userId}/followers`);
  }

  getFollowing(userId: number): Observable<UserFollowingResponse> {
    return this.http.get<UserFollowingResponse>(`${API_BASE_URL}/User/${userId}/following`);
  }

  followUser(followingId: number): Observable<unknown> {
    return this.http.post<unknown>(`${API_BASE_URL}/Follows/${followingId}`, null);
  }

  unfollowUser(followingId: number): Observable<unknown> {
    return this.http.delete<unknown>(`${API_BASE_URL}/Follows/${followingId}`);
  }

  updateProfile(request: UpdateUserProfileRequest): Observable<UpdateUserProfileResponse> {
    return this.http
      .put<UpdateUserProfileResponse>(`${API_BASE_URL}/User/profile`, request)
      .pipe(tap((response) => this.profileUpdatesSubject.next(response)));
  }
}
