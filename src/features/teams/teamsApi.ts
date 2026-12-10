import { api, type Envelope } from '@/lib/store/api';
import type { FantasyTeam, TeamDetail } from './types';

export const teamsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getMyTeams: builder.query<FantasyTeam[], void>({
      query: () => '/teams',
      transformResponse: (response: Envelope<FantasyTeam[]>) => response.data,
      providesTags: ['FantasyTeam'],
    }),
    getTeam: builder.query<TeamDetail, number>({
      query: (id) => `/teams/${id}`,
      transformResponse: (response: Envelope<TeamDetail>) => response.data,
      providesTags: (_result, _error, id) => [{ type: 'FantasyTeam', id }],
    }),
  }),
});

export const { useGetMyTeamsQuery, useGetTeamQuery } = teamsApi;
