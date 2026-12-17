import type {
  NotificationCategory,
  NotificationPage,
  NotificationSettings,
  NotificationSettingsChanges,
} from '@/shared/features/notifications/types';
import { api } from '@/lib/store/api';

export type NotificationListArgs = {
  category: NotificationCategory | null;
  // The last one shown: the page below it (null: the first page).
  before: number | null;
};

/**
 * The bell, as the site's: its count (one small call), and the list once
 * it's opened, pages appended in one cache entry per category.
 */
export const notificationsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getNotificationCount: builder.query<number, void>({
      query: () => '/me/notifications/count',
      transformResponse: (response: { data: { unread: number } }) => response.data.unread,
      providesTags: ['NotificationCount'],
    }),
    getNotifications: builder.query<NotificationPage, NotificationListArgs>({
      query: ({ category, before }) => ({
        url: '/me/notifications',
        params: { ...(category ? { category } : {}), ...(before ? { before } : {}) },
      }),
      // One entry per category; a later page is appended to it.
      serializeQueryArgs: ({ queryArgs }) => queryArgs.category ?? 'all',
      merge: (current, incoming, { arg }) => {
        if (arg.before === null) return incoming;
        const seen = new Set(current.data.map((row) => row.id));
        return { data: [...current.data, ...incoming.data.filter((row) => !seen.has(row.id))], next: incoming.next };
      },
      forceRefetch: ({ currentArg, previousArg }) => currentArg?.before !== previousArg?.before,
      keepUnusedDataFor: 30,
      providesTags: ['Notifications'],
    }),
    // Where each kind goes (in the app, email, push), the round reminder, quiet hours.
    getNotificationSettings: builder.query<NotificationSettings, void>({
      query: () => '/me/notification-settings',
      transformResponse: (response: { data: NotificationSettings }) => response.data,
      providesTags: ['NotificationSettings'],
    }),
    updateNotificationSettings: builder.mutation<NotificationSettings, NotificationSettingsChanges>({
      query: (body) => ({ url: '/me/notification-settings', method: 'PUT', body }),
      transformResponse: (response: { data: NotificationSettings }) => response.data,
      // Shown at once; the server's answer replaces it (or it's undone).
      async onQueryStarted(changes, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          notificationsApi.util.updateQueryData('getNotificationSettings', undefined, (draft) => {
            for (const [type, channels] of Object.entries(changes.types ?? {})) {
              Object.assign(draft.types[type as keyof typeof draft.types], channels);
            }
            if (changes.lead_hours !== undefined) draft.lead_hours = changes.lead_hours;
            if (changes.quiet !== undefined) draft.quiet = changes.quiet;
          }),
        );
        try {
          const { data } = await queryFulfilled;
          dispatch(notificationsApi.util.upsertQueryData('getNotificationSettings', undefined, data));
        } catch {
          patch.undo();
        }
      },
    }),
    markAllNotificationsRead: builder.mutation<void, void>({
      query: () => ({ url: '/me/notifications/read', method: 'POST' }),
      // The bell at 0 at once; the list keeps showing what was new.
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(notificationsApi.util.updateQueryData('getNotificationCount', undefined, () => 0));
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
    }),
  }),
});

export const {
  useGetNotificationCountQuery,
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useGetNotificationSettingsQuery,
  useUpdateNotificationSettingsMutation,
} = notificationsApi;
