import { api } from '@/lib/store/api';

/** This phone on for push (its Expo token under the manager), or off. */
export const pushApi = api.injectEndpoints({
  endpoints: (builder) => ({
    registerDevice: builder.mutation<void, { token: string; platform: 'ios' | 'android' }>({
      query: (body) => ({ url: '/me/devices', method: 'POST', body }),
    }),
    forgetDevice: builder.mutation<void, string>({
      query: (token) => ({ url: '/me/devices', method: 'DELETE', body: { token } }),
    }),
  }),
});

export const { useRegisterDeviceMutation, useForgetDeviceMutation } = pushApi;
