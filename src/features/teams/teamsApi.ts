import { api, type Envelope } from '@/lib/store/api';
import type { FantasyTeam } from './types';

export const teamsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getMyTeams: builder.query<FantasyTeam[], void>({
      query: () => '/teams',
      transformResponse: (response: Envelope<FantasyTeam[]>) => response.data,
      providesTags: ['FantasyTeam'],
    }),
  }),
});

export const { useGetMyTeamsQuery } = teamsApi;
