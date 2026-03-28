import type { ApprovalStatus } from "@/lib/constants/approval-status";
import type { AppRole } from "@/lib/constants/roles";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type ProfileRow = {
  id: string;
  email?: string | null;
  hospital_id: string | null;
  role: AppRole | null;
  approval_status: ApprovalStatus;
  approved_by: string | null;
  approved_at: string | null;
  full_name: string | null;
  created_at: string;
  updated_at: string | null;
};

// Replace this file with generated Supabase types later:
// npx supabase gen types typescript --project-id <project-ref> > src/types/supabase.ts
export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: {
          id: string;
          email?: string | null;
          hospital_id?: string | null;
          role?: AppRole | null;
          approval_status?: ApprovalStatus;
          approved_by?: string | null;
          approved_at?: string | null;
          full_name?: string | null;
          created_at?: string;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          email?: string | null;
          hospital_id?: string | null;
          role?: AppRole | null;
          approval_status?: ApprovalStatus;
          approved_by?: string | null;
          approved_at?: string | null;
          full_name?: string | null;
          created_at?: string;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      hospitals: {
        Row: {
          id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      datasets: {
        Row: {
          id: string;
          owner_user_id: string;
          hospital_id: string | null;
          file_name: string;
          storage_path: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          hospital_id?: string | null;
          file_name: string;
          storage_path?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_user_id?: string;
          hospital_id?: string | null;
          file_name?: string;
          storage_path?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      prediction_jobs: {
        Row: {
          id: string;
          dataset_id: string;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          dataset_id: string;
          status: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          dataset_id?: string;
          status?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      prediction_results: {
        Row: {
          id: string;
          prediction_job_id: string;
          result_path: string | null;
          created_at: string;
          summary: Json | null;
        };
        Insert: {
          id?: string;
          prediction_job_id: string;
          result_path?: string | null;
          created_at?: string;
          summary?: Json | null;
        };
        Update: {
          id?: string;
          prediction_job_id?: string;
          result_path?: string | null;
          created_at?: string;
          summary?: Json | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
