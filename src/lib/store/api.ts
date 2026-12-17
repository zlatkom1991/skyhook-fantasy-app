import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { saveToken } from '@/features/auth/token';
import { API_URL } from '@/lib/config';
import { tokenChanged } from './session';

type WithSession = { session: { token: string | null | undefined } };

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_URL,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as WithSession).session.token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    headers.set('Accept', 'application/json');
    return headers;
  },
});

// A token the API no longer takes (signed out elsewhere, deleted) signs
// the app out.
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  const hadToken = Boolean((api.getState() as WithSession).session.token);
  if (result.error?.status === 401 && hadToken) {
    await saveToken(null);
    api.dispatch(tokenChanged(null));
  }
  return result;
};

export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['User', 'Duels', 'League', 'MiniLeagues', 'Cup', 'FantasyTeam', 'Lineup', 'RosterPlayer', 'TransferPlans', 'Notifications', 'NotificationCount', 'NotificationSettings'],
  endpoints: () => ({}),
});

export type Envelope<T> = { data: T };
