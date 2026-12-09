import { api, type Envelope } from '@/lib/store/api';
import type { AuthUser, Country } from './types';

export const authApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getMe: builder.query<AuthUser, void>({
      query: () => '/me',
      transformResponse: (response: Envelope<AuthUser>) => response.data,
      providesTags: ['User'],
    }),
    // The one-time code from the sign-in, traded for this device's token.
    exchangeCode: builder.mutation<
      { token: string; user: AuthUser },
      { code: string; device_name: string }
    >({
      query: (body) => ({ url: '/auth/app-token', method: 'POST', body }),
      transformResponse: (response: { token: string; user: Envelope<AuthUser> | AuthUser }) => ({
        token: response.token,
        user: 'data' in response.user ? response.user.data : response.user,
      }),
    }),
    completeOnboarding: builder.mutation<AuthUser, { username: string; country_id: number }>({
      query: (body) => ({ url: '/onboarding', method: 'POST', body }),
      transformResponse: (response: Envelope<AuthUser>) => response.data,
      invalidatesTags: ['User'],
    }),
    updateLocale: builder.mutation<AuthUser, string>({
      query: (locale) => ({ url: '/me/locale', method: 'PATCH', body: { locale } }),
      transformResponse: (response: Envelope<AuthUser>) => response.data,
      async onQueryStarted(locale, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          authApi.util.updateQueryData('getMe', undefined, (user) => {
            user.locale = locale;
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
    }),
    logout: builder.mutation<void, void>({
      query: () => ({ url: '/logout', method: 'POST' }),
    }),
    getCountries: builder.query<Country[], void>({
      query: () => '/countries',
      transformResponse: (response: Envelope<Country[]>) => response.data,
    }),
  }),
});

export const {
  useGetMeQuery,
  useExchangeCodeMutation,
  useCompleteOnboardingMutation,
  useUpdateLocaleMutation,
  useLogoutMutation,
  useGetCountriesQuery,
} = authApi;
