import type { SupabaseClient } from "@supabase/supabase-js";
import { APPROVAL_STATUS } from "@/lib/constants/approval-status";
import { APP_ROLES } from "@/lib/constants/roles";
import { DB_TABLES } from "@/lib/constants/tables";
import type { Database, ProfileRow } from "@/types/supabase";

type AuthLikeUser = {
  id: string;
  email?: string | null;
  user_metadata?: {
    first_name?: string;
    last_name?: string;
    full_name?: string;
    name?: string;
    hospital?: string;
  };
};

function buildFullNameFromMetadata(user: AuthLikeUser): string | null {
  const metadataFullName = user.user_metadata?.full_name?.trim() ?? user.user_metadata?.name?.trim() ?? "";
  if (metadataFullName) {
    return metadataFullName;
  }

  const firstName = user.user_metadata?.first_name?.trim() ?? "";
  const lastName = user.user_metadata?.last_name?.trim() ?? "";
  const fullName = `${firstName} ${lastName}`.trim();

  return fullName || null;
}

export async function createPendingProfile(
  client: SupabaseClient<Database>,
  payload: Omit<Database["public"]["Tables"]["profiles"]["Insert"], "approval_status" | "role"> & {
    role?: ProfileRow["role"];
  }
) {
  const result = await client
    .from(DB_TABLES.PROFILES)
    .insert({
      ...payload,
      role: payload.role ?? APP_ROLES.CLINICIAN,
      approval_status: APPROVAL_STATUS.PENDING
    })
    .select("*")
    .single();
  const data = result.data as ProfileRow | null;
  const { error } = result;

  if (error) {
    throw error;
  }

  return data as ProfileRow;
}

export async function getProfileById(client: SupabaseClient<Database>, userId: string): Promise<ProfileRow | null> {
  const result = await client.from(DB_TABLES.PROFILES).select("*").eq("id", userId).maybeSingle();
  const data = result.data as ProfileRow | null;
  const { error } = result;

  if (error) {
    throw error;
  }

  return data;
}

export async function ensurePendingClinicianProfile(client: SupabaseClient<Database>, user: AuthLikeUser): Promise<ProfileRow | null> {
  const fullName = buildFullNameFromMetadata(user);
  const existingProfile = await getProfileById(client, user.id);
  if (existingProfile) {
    if (!existingProfile.full_name && fullName) {
      await client.from(DB_TABLES.PROFILES).update({ full_name: fullName }).eq("id", user.id);
      return {
        ...existingProfile,
        full_name: fullName
      };
    }

    return existingProfile;
  }

  const { data, error } = await client
    .from(DB_TABLES.PROFILES)
    .insert({
      id: user.id,
      email: user.email ?? null,
      hospital_id: null,
      full_name: fullName,
      role: APP_ROLES.CLINICIAN,
      approval_status: APPROVAL_STATUS.PENDING
    })
    .select("*")
    .single();
  const createdProfile = data as ProfileRow | null;

  if (error) {
    throw error;
  }

  return createdProfile;
}

export async function getPendingProfilesForApproval(client: SupabaseClient<Database>) {
  const result = await client
    .from(DB_TABLES.PROFILES)
    .select("*")
    .eq("approval_status", APPROVAL_STATUS.PENDING)
    .order("created_at", { ascending: true });

  return {
    data: (result.data as ProfileRow[] | null) ?? null,
    error: result.error
  };
}

export async function getPendingProfilesCount(client: SupabaseClient<Database>) {
  const result = await client
    .from(DB_TABLES.PROFILES)
    .select("id", { count: "exact", head: true })
    .eq("approval_status", APPROVAL_STATUS.PENDING);

  return {
    count: result.count ?? 0,
    error: result.error
  };
}

// Future approval workflow notes:
// - Existing owner account should be promoted to APP_ROLES.SUPER_ADMIN via secure SQL migration.
// - New accounts default to pending and require explicit approval update.
// - Approval action should set approval_status=approved and approved_by/approved_at metadata.
