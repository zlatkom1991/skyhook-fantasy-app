import type { RoundChallenges } from '@/shared/features/challenges/types';
import { api } from '@/lib/store/api';

/** The round's three challenges on now, with the manager's part (the site's challengesApi). */
export const challengesApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getCurrentChallenge: builder.query<RoundChallenges | null, void>({
      query: () => '/challenges/current',
      transformResponse: (response: { data: RoundChallenges | null }) => response.data,
    }),
  }),
});

export const { useGetCurrentChallengeQuery } = challengesApi;
