export type GiftStatus = "idea" | "needs_delivery" | "needs_wrapping" | "under_tree" | "given";

export type Recipient = {
  id: string;
  owner_id: string;
  name: string;
  phone: string | null;
  birthday: string | null;
  anniversary: string | null;
  color: string | null;
  photo: string | null;
  created_at: string;
};

export type Gift = {
  id: string;
  recipient_id: string | null;
  game_id: string | null;
  occasion_label: string;
  occasion_date: string | null;
  title: string;
  url: string | null;
  notes: string | null;
  price: number | null;
  status: GiftStatus;
  added_by_recipient: boolean;
  created_by: string | null;
  purchased_by: string | null;
  created_at: string;
  /** More than one is welcome (bath bombs), versus a single item (a hair dryer) */
  want_many?: boolean;
  /** How many are wanted in all; null means any number */
  want_count?: number | null;
  /** On a bought gift: the "more than one" idea it was bought from */
  parent_id?: string | null;
  /** How many this bought gift covers */
  quantity?: number;
  /** On a leftover idea moved to the running list: the occasion it came from ("Christmas 2026") */
  carried_from?: string | null;
  /** What they said when asked again on their wish-list page */
  wish_answer?: "still" | "no" | null;
  wish_answered_at?: string | null;
};

export type Game = {
  id: string;
  owner_id: string;
  kind: "secret_santa" | "white_elephant";
  name: string;
  event_date: string | null;
  price_limit: number | null;
  drawn_name: string | null;
  notes: string | null;
};

export type CustomOccasion = {
  id: string;
  name: string;
  occasion_date: string;
  repeats_yearly: boolean;
};

export type Profile = {
  id: string;
  display_name: string | null;
  budget_enabled: boolean;
  pinned_occasion: string | null; // occasion name the app opens to; null = next one coming up
};
