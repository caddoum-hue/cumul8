export type PublicEstablishment = {
  id: string;
  slug: string;
  name: string;
  sector: string;
  city: string | null;
  brand_color: string;
  accent_color: string;
  /** Pictogramme des tampons (par défaut celui du métier). */
  stamp_icon?: string;
  /** Couleur des tampons remplis ; null = couleur du texte. */
  stamp_color?: string | null;
  /** Couleur du texte ; null = automatique (blanc ou foncé selon le fond). */
  text_color?: string | null;
  show_name?: boolean;
  design_version?: number;
  /** Version du logo / de la photo du bandeau (absent = pas d'image). */
  logo_v?: number | null;
  banner_v?: number | null;
  /** Lien « Laisser un avis Google » du commerce (null = non renseigné). */
  review_url?: string | null;
  /** Position du commerce pour la notification de proximité du Wallet (null = non renseignée). */
  location?: { latitude: number; longitude: number; text: string } | null;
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
  /** Les tampons d'une carte papier peuvent encore être repris sur cette carte (une seule fois). */
  can_import_paper?: boolean;
  cooldown_remaining_seconds: number;
  replayed?: boolean;
  reward_earned?: boolean;
  event_id?: number;
};
