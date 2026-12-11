import type { RoundPrompt } from '@/shared/features/round-prompt/types';
import { api } from '@/lib/store/api';

type Answer = { data: RoundPrompt | null };

/**
 * Before a round, as the site's: what to show (the server keeps what was
 * seen, so the site and the app agree), that it was shown, "not this round".
 */
export const roundPromptApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getRoundPrompt: builder.query<RoundPrompt | null, void>({
      query: () => '/me/round-prompt',
      transformResponse: (response: Answer) => response.data,
    }),
    markRoundPromptSeen: builder.mutation<RoundPrompt | null, 'modal' | 'strip'>({
      query: (kind) => ({ url: '/me/round-prompt/seen', method: 'POST', body: { kind } }),
      transformResponse: (response: Answer) => response.data,
      async onQueryStarted(_kind, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(roundPromptApi.util.updateQueryData('getRoundPrompt', undefined, () => data));
      },
    }),
    snoozeRoundPrompt: builder.mutation<RoundPrompt | null, void>({
      query: () => ({ url: '/me/round-prompt/snooze', method: 'POST' }),
      transformResponse: (response: Answer) => response.data,
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(roundPromptApi.util.updateQueryData('getRoundPrompt', undefined, () => data));
      },
    }),
  }),
});

export const { useGetRoundPromptQuery, useMarkRoundPromptSeenMutation, useSnoozeRoundPromptMutation } = roundPromptApi;
