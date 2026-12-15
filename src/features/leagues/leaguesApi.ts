import { api, type Envelope } from '@/lib/store/api';
import type { H2hLeague, LeagueStandings } from '@/shared/features/leagues/types';

/** A league's table and, for a Head-to-Head league, its pairings (the site's leaguesApi). */
export const leaguesApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getLeague: builder.query<
      LeagueStandings,
      // roundId: one round instead of the season total; search: team or
      // manager; page: the table's page.
      { leagueId: number; roundId?: number; search?: string; page?: number }
    >({
      query: ({ leagueId, roundId, search, page }) => ({
        url: `/leagues/${leagueId}`,
        params: {
          ...(roundId !== undefined && { round_id: roundId }),
          ...(search && { search }),
          ...(page !== undefined && page > 1 && { page }),
        },
      }),
      transformResponse: (response: Envelope<LeagueStandings>) => response.data,
      providesTags: (_result, _error, { leagueId }) => [{ type: 'League', id: leagueId }],
    }),
    getLeagueH2h: builder.query<H2hLeague, { leagueId: number; roundId?: number }>({
      query: ({ leagueId, roundId }) => ({
        url: `/leagues/${leagueId}/h2h`,
        params: roundId !== undefined ? { round_id: roundId } : {},
      }),
      transformResponse: (response: Envelope<H2hLeague>) => response.data,
      providesTags: (_result, _error, { leagueId }) => [{ type: 'League', id: leagueId }],
    }),
  }),
});

export const { useGetLeagueQuery, useGetLeagueH2hQuery } = leaguesApi;
