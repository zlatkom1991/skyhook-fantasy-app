import type { RoundHistory, TeamRound } from '@/shared/features/round-history/types';
import { api, type Envelope } from '@/lib/store/api';

export const roundsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    // The team's rounds this season, with its points in each (the round picker).
    getTeamRounds: builder.query<TeamRound[], number>({
      query: (teamId) => `/teams/${teamId}/rounds`,
      transformResponse: (response: Envelope<TeamRound[]>) => response.data,
      providesTags: (_result, _error, teamId) => [{ type: 'FantasyTeam', id: teamId }],
    }),
    // A round as the team played it: its lineup with each one's points
    // (as they stand while it's on), the breakdown and how it went.
    getRoundHistory: builder.query<RoundHistory, { teamId: number; roundId: number }>({
      query: ({ teamId, roundId }) => `/teams/${teamId}/rounds/${roundId}/history`,
      transformResponse: (response: Envelope<RoundHistory>) => response.data,
    }),
  }),
});

export const { useGetTeamRoundsQuery, useGetRoundHistoryQuery } = roundsApi;
