import type { ZoneRow } from "@/types/db";

interface SupabaseLike {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => {
      select: () => {
        single: () => PromiseLike<{ data: ZoneRow | null; error: { message: string } | null }>;
      };
    };
  };
}

export interface CreateZoneParams {
  userId: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
}

export async function createZone(
  supabase: SupabaseLike,
  params: CreateZoneParams
): Promise<ZoneRow> {
  const { data, error } = await supabase
    .from("zones")
    .insert({
      user_id: params.userId,
      name: params.name,
      lat: params.lat,
      lng: params.lng,
      radius_meters: params.radiusMeters,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create zone");
  }
  return data;
}
