// Mirrors supabase/migrations. Once the project is linked, this can be checked
// against the live database with: npx supabase gen types typescript --linked

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Role = "coach" | "athlete";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          role: Role | null;
          bio: string | null;
          specialty: string | null;
          avatar_url: string | null;
          payouts_ready: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          role?: Role | null;
          bio?: string | null;
          specialty?: string | null;
          avatar_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          role?: Role | null;
          bio?: string | null;
          specialty?: string | null;
          avatar_url?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      plans: {
        Row: {
          id: string;
          coach_id: string;
          title: string;
          description: string | null;
          price_cents: number;
          is_published: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          coach_id: string;
          title: string;
          description?: string | null;
          price_cents: number;
          is_published?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          coach_id?: string;
          title?: string;
          description?: string | null;
          price_cents?: number;
          is_published?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plans_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      workouts: {
        Row: {
          id: string;
          plan_id: string;
          title: string;
          focus_area: string | null;
          week: number;
          day: number;
          order_index: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          plan_id: string;
          title: string;
          focus_area?: string | null;
          week?: number;
          day?: number;
          order_index?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          plan_id?: string;
          title?: string;
          focus_area?: string | null;
          week?: number;
          day?: number;
          order_index?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workouts_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      supersets: {
        Row: {
          id: string;
          workout_id: string;
          label: string;
          order_index: number;
        };
        Insert: {
          id?: string;
          workout_id: string;
          label: string;
          order_index?: number;
        };
        Update: {
          id?: string;
          workout_id?: string;
          label?: string;
          order_index?: number;
        };
        Relationships: [
          {
            foreignKeyName: "supersets_workout_id_fkey";
            columns: ["workout_id"];
            isOneToOne: false;
            referencedRelation: "workouts";
            referencedColumns: ["id"];
          },
        ];
      };
      exercises: {
        Row: {
          id: string;
          superset_id: string;
          name: string;
          target_sets: number;
          target_reps: string | null;
          notes: string | null;
          order_index: number;
        };
        Insert: {
          id?: string;
          superset_id: string;
          name: string;
          target_sets?: number;
          target_reps?: string | null;
          notes?: string | null;
          order_index?: number;
        };
        Update: {
          id?: string;
          superset_id?: string;
          name?: string;
          target_sets?: number;
          target_reps?: string | null;
          notes?: string | null;
          order_index?: number;
        };
        Relationships: [
          {
            foreignKeyName: "exercises_superset_id_fkey";
            columns: ["superset_id"];
            isOneToOne: false;
            referencedRelation: "supersets";
            referencedColumns: ["id"];
          },
        ];
      };
      exercise_videos: {
        Row: {
          slug: string;
          name: string;
          movement: string;
          motion: Json | null;
          muscles: string[];
          equipment: string;
          steps: string[];
          mistakes: string[];
          breathing: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          slug: string;
          name: string;
          movement: string;
          motion?: Json | null;
          muscles?: string[];
          equipment?: string;
          steps: string[];
          mistakes?: string[];
          breathing?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          slug?: string;
          name?: string;
          movement?: string;
          motion?: Json | null;
          muscles?: string[];
          equipment?: string;
          steps?: string[];
          mistakes?: string[];
          breathing?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      plan_purchases: {
        Row: {
          id: string;
          athlete_id: string;
          plan_id: string;
          stripe_session_id: string | null;
          amount_cents: number | null;
          status: string;
          purchased_at: string;
          stripe_subscription_id: string | null;
          current_period_end: string | null;
          cancel_at_period_end: boolean;
        };
        Insert: {
          id?: string;
          athlete_id: string;
          plan_id: string;
          stripe_session_id?: string | null;
          amount_cents?: number | null;
          status?: string;
          purchased_at?: string;
          stripe_subscription_id?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
        };
        Update: {
          id?: string;
          athlete_id?: string;
          plan_id?: string;
          stripe_session_id?: string | null;
          amount_cents?: number | null;
          status?: string;
          purchased_at?: string;
          stripe_subscription_id?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "plan_purchases_athlete_id_fkey";
            columns: ["athlete_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "plan_purchases_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      workout_logs: {
        Row: {
          id: string;
          athlete_id: string;
          workout_id: string;
          completed_at: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          athlete_id: string;
          workout_id: string;
          completed_at?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          athlete_id?: string;
          workout_id?: string;
          completed_at?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workout_logs_athlete_id_fkey";
            columns: ["athlete_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workout_logs_workout_id_fkey";
            columns: ["workout_id"];
            isOneToOne: false;
            referencedRelation: "workouts";
            referencedColumns: ["id"];
          },
        ];
      };
      set_logs: {
        Row: {
          id: string;
          workout_log_id: string;
          exercise_id: string;
          set_number: number;
          weight_lbs: number | null;
          reps_completed: number | null;
          completed: boolean;
        };
        Insert: {
          id?: string;
          workout_log_id: string;
          exercise_id: string;
          set_number: number;
          weight_lbs?: number | null;
          reps_completed?: number | null;
          completed?: boolean;
        };
        Update: {
          id?: string;
          workout_log_id?: string;
          exercise_id?: string;
          set_number?: number;
          weight_lbs?: number | null;
          reps_completed?: number | null;
          completed?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "set_logs_workout_log_id_fkey";
            columns: ["workout_log_id"];
            isOneToOne: false;
            referencedRelation: "workout_logs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "set_logs_exercise_id_fkey";
            columns: ["exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          id: string;
          coach_id: string;
          athlete_id: string;
          sender_id: string;
          body: string;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          id?: string;
          coach_id: string;
          athlete_id: string;
          sender_id: string;
          body: string;
          created_at?: string;
          read_at?: string | null;
        };
        Update: {
          read_at?: string | null;
        };
        Relationships: [];
      };
      video_reports: {
        Row: {
          id: string;
          slug: string;
          exercise_name: string;
          workout_id: string;
          athlete_id: string;
          note: string;
          status: "open" | "fixed" | "dismissed";
          coach_instructions: string | null;
          created_at: string;
          resolved_at: string | null;
        };
        Insert: {
          id?: string;
          slug: string;
          exercise_name: string;
          workout_id: string;
          athlete_id: string;
          note: string;
          status?: "open" | "fixed" | "dismissed";
          coach_instructions?: string | null;
          created_at?: string;
          resolved_at?: string | null;
        };
        Update: {
          status?: "open" | "fixed" | "dismissed";
          resolved_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "video_reports_workout_id_fkey";
            columns: ["workout_id"];
            isOneToOne: false;
            referencedRelation: "workouts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "video_reports_athlete_id_fkey";
            columns: ["athlete_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "video_reports_slug_fkey";
            columns: ["slug"];
            isOneToOne: false;
            referencedRelation: "exercise_videos";
            referencedColumns: ["slug"];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      save_workout: {
        Args: { p_plan_id: string; p_workout: Json };
        Returns: string;
      };
      complete_workout: {
        Args: { p_workout_id: string; p_notes: string; p_sets: Json };
        Returns: string;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
