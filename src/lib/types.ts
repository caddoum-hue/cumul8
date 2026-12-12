export type PublicEstablishment = {
  id: string;
  slug: string;
  name: string;
  sector: string;
  city: string | null;
  brand_color: string;
  accent_color: string;
  accepting: boolean;
  program: { eligible_purchase: string; threshold: number; reward_label: string; conditions: string };
};

export type RewardItem = { id: string; label: string; earned_at: string };

export type CardState = {
  card_ref: string;
  stamp_balance: number;
  threshold: number;
  reward_label: string;
  eligible_purchase: string;
  conditions: string;
  last_stamp_at: string | null;
  rewards_available: RewardItem[];
  rewards_redeemed_count: number;
};

export type CardView = CardState & { establishment: PublicEstablishment; scan_token: string | null };

export type StaffCard = CardState & {
  card_id: string;
  can_stamp: boolean;
  cooldown_remaining_seconds: number;
  replayed?: boolean;
  reward_earned?: boolean;
  event_id?: number;
};
