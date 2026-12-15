import { api } from '@/lib/store/api';
import type { MiniLeagueDetail, MiniLeaguesOverview } from '@/shared/features/mini-leagues/types';

type Envelope<T> = { data: T };

/**
 * The mini leagues hub, one mini league, and a place in line (the site's
 * miniLeaguesApi). Each change answers with the hub again, put straight
 * in the cache; the nav hints reload with it.
 */
export const miniLeaguesApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getMiniLeagues: builder.query<MiniLeaguesOverview, void>({
      query: () => '/mini-leagues',
      transformResponse: (response: Envelope<MiniLeaguesOverview>) => response.data,
      providesTags: ['MiniLeagues'],
    }),
    getMiniLeague: builder.query<MiniLeagueDetail, number>({
      query: (id) => `/mini-leagues/${id}`,
      transformResponse: (response: Envelope<MiniLeagueDetail>) => response.data,
      providesTags: (_league, _error, id) => [{ type: 'MiniLeagues', id }],
    }),
    joinMiniLeague: builder.mutation<MiniLeaguesOverview, { teamId: number; playAgain: boolean }>({
      query: ({ teamId, playAgain }) => ({
        url: '/mini-leagues/entries',
        method: 'POST',
        body: { team_id: teamId, play_again: playAgain },
      }),
      transformResponse: (response: Envelope<MiniLeaguesOverview>) => response.data,
      onQueryStarted: (_arg, api) => keepHub(api),
    }),
    updateMiniEntry: builder.mutation<MiniLeaguesOverview, { id: number; playAgain?: boolean; teamId?: number }>({
      query: ({ id, playAgain, teamId }) => ({
        url: `/mini-leagues/entries/${id}`,
        method: 'PATCH',
        body: {
          ...(playAgain === undefined ? {} : { play_again: playAgain }),
          ...(teamId === undefined ? {} : { team_id: teamId }),
        },
      }),
      transformResponse: (response: Envelope<MiniLeaguesOverview>) => response.data,
      onQueryStarted: (_arg, api) => keepHub(api),
    }),
    leaveMiniQueue: builder.mutation<MiniLeaguesOverview, number>({
      query: (id) => ({ url: `/mini-leagues/entries/${id}`, method: 'DELETE' }),
      transformResponse: (response: Envelope<MiniLeaguesOverview>) => response.data,
      onQueryStarted: (_arg, api) => keepHub(api),
    }),
  }),
});

/** A change's answer is the hub as it is now: into the cache, and the nav hints anew. */
async function keepHub({
  dispatch,
  queryFulfilled,
}: {
  dispatch: (action: unknown) => unknown;
  queryFulfilled: Promise<{ data: MiniLeaguesOverview }>;
}) {
  try {
    const { data } = await queryFulfilled;
    dispatch(miniLeaguesApi.util.upsertQueryData('getMiniLeagues', undefined, data));
    dispatch(api.util.invalidateTags(['User']));
  } catch {
    // Refused (a 422 with its code): the caller says why; the hub stays.
  }
}

export const {
  useGetMiniLeaguesQuery,
  useGetMiniLeagueQuery,
  useJoinMiniLeagueMutation,
  useUpdateMiniEntryMutation,
  useLeaveMiniQueueMutation,
} = miniLeaguesApi;
