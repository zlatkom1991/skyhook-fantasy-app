import type { Lineup, SaveLineupPayload } from '@/shared/features/lineup/types';
import type { RosterPlayer, RosterResponse } from '@/shared/features/roster/types';
import { api, type Envelope } from '@/lib/store/api';

type LineupKey = { teamId: number; roundId: number };

export const lineupApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getLineup: builder.query<Lineup, LineupKey>({
      query: ({ teamId, roundId }) => `/teams/${teamId}/rounds/${roundId}/lineup`,
      transformResponse: (response: Envelope<Lineup>) => response.data,
      providesTags: (_result, _error, { teamId, roundId }) => [{ type: 'Lineup', id: `${teamId}:${roundId}` }],
    }),
    saveLineup: builder.mutation<Lineup, LineupKey & { body: SaveLineupPayload }>({
      query: ({ teamId, roundId, body }) => ({
        url: `/teams/${teamId}/rounds/${roundId}/lineup`,
        method: 'PUT',
        body,
      }),
      transformResponse: (response: Envelope<Lineup>) => response.data,
      // The saved lineup is the cache's at once: the editor starts over from it.
      async onQueryStarted({ teamId, roundId }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(lineupApi.util.upsertQueryData('getLineup', { teamId, roundId }, data));
        } catch {
          // The screen shows the error from the mutation's own result.
        }
      },
      invalidatesTags: (_result, _error, { teamId }) => [{ type: 'FantasyTeam', id: teamId }],
    }),
    // With a round: who has played (locked), his points, price and game.
    getRoster: builder.query<RosterResponse, LineupKey>({
      query: ({ teamId, roundId }) => ({ url: `/teams/${teamId}/roster`, params: { round_id: roundId } }),
      transformResponse: (response: { data: RosterPlayer[]; coach: RosterResponse['coach'] }) => ({
        players: response.data,
        coach: response.coach,
      }),
      providesTags: (_result, _error, { teamId }) => [{ type: 'RosterPlayer', id: teamId }],
    }),
  }),
});

export const { useGetLineupQuery, useSaveLineupMutation, useGetRosterQuery } = lineupApi;
