import { api } from '@/lib/store/api';

// GET /me/nav-hints — the competitions a manager could get into and isn't in.
export type NavHints = { duels: boolean; mini_leagues: boolean; cup: boolean };

export const navHintsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getNavHints: builder.query<NavHints, void>({
      query: () => '/me/nav-hints',
      transformResponse: (response: { data: NavHints }) => response.data,
      // Entering a duel (which reloads who's signed in) can end a hint.
      providesTags: ['User', 'Duels', 'MiniLeagues', 'Cup'],
    }),
  }),
});

export const { useGetNavHintsQuery } = navHintsApi;
