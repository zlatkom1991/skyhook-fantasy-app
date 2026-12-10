import type { AvailablePlayer, PlayerPosition, PlayerSort, PlayerSummary } from '@/shared/features/players/types';
import type { CoachSummary, EuroleagueTeam } from '@/shared/features/euroleague-teams/types';
import { api } from '@/lib/store/api';

// A Laravel paginated collection.
export type Paginated<T> = {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

export type PlayerSearch = {
  position?: PlayerPosition;
  name?: string;
  euroleagueTeamId?: number;
  seasonId?: number;
  roundId?: number;
  maxPrice?: number;
  sortBy?: PlayerSort;
  page?: number;
  // The team buying (a Superstar team gets each player's rounds left).
  teamId?: number;
};

export const playersApi = api.injectEndpoints({
  endpoints: (builder) => ({
    // The market, as the site's: one endless list per search, each later
    // page appended to it, page 1 starting over.
    searchPlayers: builder.query<Paginated<AvailablePlayer>, PlayerSearch>({
      query: ({ position, name, euroleagueTeamId, seasonId, roundId, maxPrice, sortBy, page, teamId }) => ({
        url: '/players',
        params: clean({
          'filter[position]': position,
          'filter[name]': name,
          'filter[euroleague_team_id]': euroleagueTeamId,
          page,
          season_id: seasonId,
          round_id: roundId,
          max_price: maxPrice,
          sort_by: sortBy,
          team_id: teamId,
        }),
      }),
      serializeQueryArgs: ({ endpointName, queryArgs }) =>
        `${endpointName}(${JSON.stringify({ ...queryArgs, page: undefined })})`,
      merge: (cache, response, { arg }) => {
        if ((arg.page ?? 1) <= 1) return response;
        const seen = new Set(cache.data.map((player) => player.id));
        cache.data.push(...response.data.filter((player) => !seen.has(player.id)));
        cache.meta = response.meta;
      },
      forceRefetch: ({ currentArg, previousArg }) => currentArg?.page !== previousArg?.page,
    }),
    // A player's dialog: his numbers, form, games and price, in the team's season.
    getPlayerSummary: builder.query<PlayerSummary, { teamId: number; playerId: number }>({
      query: ({ teamId, playerId }) => `/teams/${teamId}/players/${playerId}/summary`,
      transformResponse: (response: { data: PlayerSummary }) => response.data,
    }),
    // The coaches on sale this round: each club's, with its price, its game
    // as a coach pick (the win and loss multipliers) and its numbers.
    getCoaches: builder.query<EuroleagueTeam[], { seasonId: number; roundId: number }>({
      query: ({ seasonId, roundId }) => ({ url: '/euroleague-teams', params: { season_id: seasonId, round_id: roundId } }),
      transformResponse: (response: { data: EuroleagueTeam[] }) => response.data,
    }),
    // A coach's dialog (the club's id): his numbers, games, next round and Mastermind.
    getCoachSummary: builder.query<CoachSummary, { teamId: number; coachId: number }>({
      query: ({ teamId, coachId }) => `/teams/${teamId}/coaches/${coachId}/summary`,
      transformResponse: (response: { data: CoachSummary }) => response.data,
    }),
    // The EuroLeague clubs, for the market's club filter.
    getClubs: builder.query<{ id: number; name: string; code?: string | null }[], void>({
      query: () => '/euroleague-teams',
      transformResponse: (response: { data: { id: number; name: string; code?: string | null }[] }) => response.data,
    }),
  }),
});

function clean(params: Record<string, string | number | undefined>) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== ''));
}

export const {
  useSearchPlayersQuery,
  useGetClubsQuery,
  useGetPlayerSummaryQuery,
  useGetCoachesQuery,
  useGetCoachSummaryQuery,
} = playersApi;
