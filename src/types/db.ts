export interface ZoneRow {
  id: string;
  user_id: string;
  name: string;
  lat: number;
  lng: number;
  radius_meters: number;
  created_at: string;
}

export type CycleStatus = "active" | "succeeded" | "failed" | "failed_payment_pending";

export interface CycleRow {
  id: string;
  user_id: string;
  zone_id: string;
  stake_cents: number;
  start_date: string;
  end_date: string;
  target_checkins: number;
  status: CycleStatus;
  /** IANA timezone the cycle's calendar days are computed in. */
  timezone: string;
  stripe_setup_intent_id: string | null;
  stripe_payment_method_id: string | null;
  created_at: string;
}

export interface CheckinRow {
  id: string;
  cycle_id: string;
  checked_in_at: string;
  lat: number;
  lng: number;
  day: string;
}
