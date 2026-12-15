import { api } from '@/lib/store/api';
import type { DuelsOverview, DuelStake } from '@/shared/features/duels/types';

type Envelope = { data: DuelsOverview };
const unwrap = (response: Envelope) => response.data;

/**
 * The duels page and its ways in (the site's duelsApi). Each change
 * answers with the page again, put straight in the cache, and moves
 * Swish, so who's signed in (the wallet) and the nav hints reload.
 */
export const duelsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getDuels: builder.query<DuelsOverview, void>({
      query: () => '/duels',
      transformResponse: unwrap,
      providesTags: ['Duels'],
    }),
    quickDuel: builder.mutation<DuelsOverview, { teamId: number; stake: DuelStake }>({
      query: ({ teamId, stake }) => ({ url: '/duels/quick', method: 'POST', body: { team_id: teamId, stake } }),
      transformResponse: unwrap,
      onQueryStarted: (_arg, api) => keepPage(api),
      invalidatesTags: ['User'],
    }),
    openDuel: builder.mutation<DuelsOverview, { teamId: number; stake: DuelStake }>({
      query: ({ teamId, stake }) => ({ url: '/duels/open', method: 'POST', body: { team_id: teamId, stake } }),
      transformResponse: unwrap,
      onQueryStarted: (_arg, api) => keepPage(api),
      invalidatesTags: ['User'],
    }),
    takeDuel: builder.mutation<DuelsOverview, { duelId: number; teamId: number }>({
      query: ({ duelId, teamId }) => ({ url: `/duels/${duelId}/take`, method: 'POST', body: { team_id: teamId } }),
      transformResponse: unwrap,
      onQueryStarted: (_arg, api) => keepPage(api),
      invalidatesTags: ['User'],
    }),
    cancelDuel: builder.mutation<DuelsOverview, { duelId: number }>({
      query: ({ duelId }) => ({ url: `/duels/${duelId}`, method: 'DELETE' }),
      transformResponse: unwrap,
      onQueryStarted: (_arg, api) => keepPage(api),
      invalidatesTags: ['User'],
    }),
    // The explainer was seen: it no longer opens by itself, here or on the site.
    seenDuelsIntro: builder.mutation<void, void>({
      query: () => ({ url: '/duels/intro', method: 'POST' }),
      onQueryStarted: (_arg, { dispatch }) => {
        dispatch(
          duelsApi.util.updateQueryData('getDuels', undefined, (page) => {
            page.intro = false;
          }),
        );
      },
    }),
  }),
});

/** A change's answer is the page as it is now: into the cache. */
async function keepPage({
  dispatch,
  queryFulfilled,
}: {
  dispatch: (action: unknown) => unknown;
  queryFulfilled: Promise<{ data: DuelsOverview }>;
}) {
  try {
    const { data } = await queryFulfilled;
    dispatch(duelsApi.util.upsertQueryData('getDuels', undefined, data));
  } catch {
    // Refused (a 422 with its code): the caller says why; the page stays.
  }
}

/** The code a refused duel request came back with (the site's shopErrorCode). */
export function duelErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('data' in error)) return null;
  const data = (error as { data?: { code?: unknown; needed?: unknown } }).data;
  if (typeof data?.code === 'string') return data.code;
  return typeof data?.needed === 'number' ? 'insufficient_funds' : null;
}

export const {
  useGetDuelsQuery,
  useQuickDuelMutation,
  useOpenDuelMutation,
  useTakeDuelMutation,
  useCancelDuelMutation,
  useSeenDuelsIntroMutation,
} = duelsApi;
