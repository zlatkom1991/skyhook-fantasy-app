// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

// GET /me/notifications — one of the manager's notifications; the text is
// worded here, per type, from its data.
export type NotificationCategory = 'game' | 'draft' | 'league' | 'rewards';

export type NotificationType =
  | 'round_lock'
  | 'draft_turn'
  | 'draft_start'
  | 'transfer_plans'
  | 'round_result'
  | 'league_join'
  | 'gift'
  | 'achievement'
  | 'challenge'
  | 'vip_reward'
  | 'duel_matched'
  | 'duel_reminder'
  | 'duel_result'
  | 'duel_season'
  | 'cup_tie'
  | 'cup_result'
  | 'cup_draw'
  | 'cup_reminder'
  | 'cup_champion'
  | 'mini_league_drawn'
  | 'mini_league_result'
  | 'mini_league_finished'
  | 'referral_joined'
  | 'referral_reward'
  | 'referral_welcome';

export type NotificationChannel = 'in_app' | 'email' | 'push';

// GET /me/notification-settings — where each kind goes, the round
// reminder's lead, quiet hours, and push in this setup.
export type NotificationSettings = {
  types: Record<NotificationType, Record<NotificationChannel, boolean>>;
  lead_hours: number;
  quiet: boolean;
  leads: number[];
  // The server's key for push (null: push is off on this server).
  push_key: string | null;
  // Browsers the manager gets push on.
  push_devices: number;
};

export type NotificationSettingsChanges = {
  types?: Partial<
    Record<NotificationType, Partial<Record<NotificationChannel, boolean>>>
  >;
  lead_hours?: number;
  quiet?: boolean;
};

export type AppNotification = {
  id: number;
  type: NotificationType | string;
  category: NotificationCategory;
  data: Record<string, unknown>;
  read: boolean;
  created_at: string;
};

export type NotificationPage = {
  data: AppNotification[];
  // The id to ask below for the next page, or null at the end.
  next: number | null;
};
