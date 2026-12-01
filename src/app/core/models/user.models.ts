export interface UserProfile {
  id: number;
  username: string;
  bio: string | null;
  profileImageUrl: string | null;
  createdAt: string;
  articlesCount: number;
  followersCount: number;
  followingCount: number;
}

export interface UserConnection {
  id: number;
  username: string;
  profileImageUrl: string | null;
}

export interface UserFollowersResponse {
  userId: number;
  followersCount: number;
  followers: UserConnection[];
}

export interface UserFollowingResponse {
  userId: number;
  followingCount: number;
  following: UserConnection[];
}

export interface UpdateUserProfileRequest {
  username: string;
  bio: string | null;
  profileImageUrl: string | null;
}

export interface UpdateUserProfileResponse {
  message: string;
  id: number;
  username: string;
  bio: string | null;
  profileImageUrl: string | null;
}
