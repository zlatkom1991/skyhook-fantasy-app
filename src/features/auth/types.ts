// GET /me (App\Http\Resources\User\UserResource), the fields the app uses.
export type AuthUser = {
  id: number;
  username: string | null;
  email: string;
  avatar_url: string | null;
  country: { id: number; name: string; iso_code: string } | null;
  vip?: boolean;
  locale: string;
  needs_onboarding: boolean;
  wallet: { swish: number; rings: number };
};

export type OAuthProvider = 'google' | 'discord';

export type Country = { id: number; name: string; iso_code: string };
