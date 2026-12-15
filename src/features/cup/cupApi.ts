import { api } from '@/lib/store/api';
import type { CupOverview } from '@/shared/features/cup/types';

type Envelope = { data: CupOverview };
const unwrap = (response: Envelope) => response.data;

/**
 * The Cup page, and picking the team that plays it before the draw (the
 * site's cupApi). A pick answers with the page again, put straight in
 * the cache.
 */
export const cupApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getCup: builder.query<CupOverview, void>({
      query: () => '/cup',
      transformResponse: unwrap,
      providesTags: ['Cup'],
    }),
    pickCupTeam: builder.mutation<CupOverview, { teamId: number }>({
      query: ({ teamId }) => ({ url: '/cup/team', method: 'POST', body: { team_id: teamId } }),
      transformResponse: unwrap,
      onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
        try {
          const { data } = await queryFulfilled;
          dispatch(cupApi.util.upsertQueryData('getCup', undefined, data));
        } catch {
          // Refused (a 422 with its code): the caller says why.
        }
      },
    }),
  }),
});

export const { useGetCupQuery, usePickCupTeamMutation } = cupApi;
