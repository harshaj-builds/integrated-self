export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_reads: {
        Row: {
          created_at: string
          id: string
          local_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          local_date: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          local_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      app_config: {
        Row: {
          id: number
          updated_at: string
          values: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: number
          updated_at?: string
          values: NonNullable<Json>
        }
        Update: {
          id?: number
          updated_at?: string
          values?: NonNullable<Json>
        }
        Relationships: []
      }
      apple_tokens: {
        Row: {
          created_at: string
          refresh_token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          refresh_token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          refresh_token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      assignments: {
        Row: {
          created_at: string
          experiment_id: string
          id: string
          idempotency_key: string
          length_days: number
          start_date: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          experiment_id: string
          id?: string
          idempotency_key?: string
          length_days?: number
          start_date: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          experiment_id?: string
          id?: string
          idempotency_key?: string
          length_days?: number
          start_date?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_experiment_id_fkey"
            columns: ["experiment_id"]
            isOneToOne: false
            referencedRelation: "experiments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      checkins: {
        Row: {
          created_at: string
          id: string
          idempotency_key: string
          item_ids: string[]
          local_date: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          idempotency_key?: string
          item_ids: string[]
          local_date: string
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          idempotency_key?: string
          item_ids?: string[]
          local_date?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      experiments: {
        Row: {
          created_at: string
          framing: NonNullable<Json>
          function: Database["public"]["Enums"]["function_code"]
          id: string
          is_sample: boolean
          short_text: string | null
          short_title: string | null
          sort_order: number
          stage: number
          steps: NonNullable<Json>
          tags: string[]
          text: string
          unlock_stage: number | null
          why: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          framing?: NonNullable<Json>
          function: Database["public"]["Enums"]["function_code"]
          id?: string
          is_sample?: boolean
          short_text?: string | null
          short_title?: string | null
          sort_order?: number
          stage: number
          steps?: NonNullable<Json>
          tags?: string[]
          text: string
          unlock_stage?: number | null
          why?: string | null
        }
        Update: {
          created_at?: string
          framing?: NonNullable<Json>
          function?: Database["public"]["Enums"]["function_code"]
          id?: string
          is_sample?: boolean
          short_text?: string | null
          short_title?: string | null
          sort_order?: number
          stage?: number
          steps?: NonNullable<Json>
          tags?: string[]
          text?: string
          unlock_stage?: number | null
          why?: string | null
        }
        Relationships: []
      }
      focus: {
        Row: {
          created_at: string
          function: Database["public"]["Enums"]["function_code"]
          id: string
          phase: number
          set_by: Database["public"]["Enums"]["focus_set_by"]
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          function: Database["public"]["Enums"]["function_code"]
          id?: string
          phase: number
          set_by?: Database["public"]["Enums"]["focus_set_by"]
          started_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          function?: Database["public"]["Enums"]["function_code"]
          id?: string
          phase?: number
          set_by?: Database["public"]["Enums"]["focus_set_by"]
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "focus_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      function_content: {
        Row: {
          function: Database["public"]["Enums"]["function_code"]
          healthy: string[]
          is_sample: boolean
          stage_lines: string[]
          tagline: string
        }
        ComputedFields: never
        Insert: {
          function: Database["public"]["Enums"]["function_code"]
          healthy?: string[]
          is_sample?: boolean
          stage_lines?: string[]
          tagline: string
        }
        Update: {
          function?: Database["public"]["Enums"]["function_code"]
          healthy?: string[]
          is_sample?: boolean
          stage_lines?: string[]
          tagline?: string
        }
        Relationships: []
      }
      function_state: {
        Row: {
          created_at: string
          function: Database["public"]["Enums"]["function_code"]
          last_test_at: string | null
          measured: boolean
          nudge_total: number
          pending_at: string | null
          pending_count: number
          pending_stage: number | null
          score: number | null
          stage: number | null
          test_score: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          function: Database["public"]["Enums"]["function_code"]
          last_test_at?: string | null
          measured?: boolean
          nudge_total?: number
          pending_at?: string | null
          pending_count?: number
          pending_stage?: number | null
          score?: never
          stage?: number | null
          test_score?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          function?: Database["public"]["Enums"]["function_code"]
          last_test_at?: string | null
          measured?: boolean
          nudge_total?: number
          pending_at?: string | null
          pending_count?: number
          pending_stage?: number | null
          score?: never
          stage?: number | null
          test_score?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "function_state_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          active: boolean
          bank_version: string
          baseline_eligible: boolean
          created_at: string
          function: Database["public"]["Enums"]["function_code"]
          id: string
          kind: Database["public"]["Enums"]["item_kind"]
          options: NonNullable<Json>
          stem: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bank_version?: string
          baseline_eligible?: boolean
          created_at?: string
          function: Database["public"]["Enums"]["function_code"]
          id?: string
          kind: Database["public"]["Enums"]["item_kind"]
          options: NonNullable<Json>
          stem: string
        }
        Update: {
          active?: boolean
          bank_version?: string
          baseline_eligible?: boolean
          created_at?: string
          function?: Database["public"]["Enums"]["function_code"]
          id?: string
          kind?: Database["public"]["Enums"]["item_kind"]
          options?: NonNullable<Json>
          stem?: string
        }
        Relationships: []
      }
      moments: {
        Row: {
          created_at: string
          fit_feedback: string | null
          id: string
          idempotency_key: string
          kind: string | null
          read: Json | null
          read_attempts: number
          read_status: string
          text: string
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fit_feedback?: string | null
          id?: string
          idempotency_key?: string
          kind?: string | null
          read?: Json | null
          read_attempts?: number
          read_status?: string
          text: string
          title?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          fit_feedback?: string | null
          id?: string
          idempotency_key?: string
          kind?: string | null
          read?: Json | null
          read_attempts?: number
          read_status?: string
          text?: string
          title?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      no_moment_events: {
        Row: {
          assignment_id: string
          created_at: string
          date: string
          id: string
          idempotency_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          date: string
          id?: string
          idempotency_key?: string
          user_id: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          date?: string
          id?: string
          idempotency_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "no_moment_events_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "no_moment_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      peer_invites: {
        Row: {
          active: boolean
          created_at: string
          expires_at: string
          function: Database["public"]["Enums"]["function_code"] | null
          id: string
          invitee_name: string | null
          relationship: string | null
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          expires_at?: string
          function?: Database["public"]["Enums"]["function_code"] | null
          id?: string
          invitee_name?: string | null
          relationship?: string | null
          token?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          expires_at?: string
          function?: Database["public"]["Enums"]["function_code"] | null
          id?: string
          invitee_name?: string | null
          relationship?: string | null
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "peer_invites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      peer_responses: {
        Row: {
          created_at: string
          id: string
          invite_id: string
          item_id: string
          respondent_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invite_id: string
          item_id: string
          respondent_id: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          invite_id?: string
          item_id?: string
          respondent_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "peer_responses_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "peer_invites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peer_responses_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      readings: {
        Row: {
          created_at: string
          function: Database["public"]["Enums"]["function_code"]
          id: string
          idempotency_key: string
          score: number
          session_id: string | null
          source: Database["public"]["Enums"]["reading_source"]
          standard_error: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          function: Database["public"]["Enums"]["function_code"]
          id?: string
          idempotency_key?: string
          score: number
          session_id?: string | null
          source: Database["public"]["Enums"]["reading_source"]
          standard_error?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          function?: Database["public"]["Enums"]["function_code"]
          id?: string
          idempotency_key?: string
          score?: number
          session_id?: string | null
          source?: Database["public"]["Enums"]["reading_source"]
          standard_error?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "readings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      reset_content: {
        Row: {
          banner: string
          function: Database["public"]["Enums"]["function_code"]
          is_sample: boolean
          strain: string
        }
        ComputedFields: never
        Insert: {
          banner: string
          function: Database["public"]["Enums"]["function_code"]
          is_sample?: boolean
          strain: string
        }
        Update: {
          banner?: string
          function?: Database["public"]["Enums"]["function_code"]
          is_sample?: boolean
          strain?: string
        }
        Relationships: []
      }
      resets: {
        Row: {
          caught: Database["public"]["Enums"]["reset_caught"] | null
          completed_steps: number
          created_at: string
          followup: Database["public"]["Enums"]["reset_followup"] | null
          id: string
          idempotency_key: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          caught?: Database["public"]["Enums"]["reset_caught"] | null
          completed_steps?: number
          created_at?: string
          followup?: Database["public"]["Enums"]["reset_followup"] | null
          id?: string
          idempotency_key?: string
          started_at?: string
          user_id: string
        }
        Update: {
          caught?: Database["public"]["Enums"]["reset_caught"] | null
          completed_steps?: number
          created_at?: string
          followup?: Database["public"]["Enums"]["reset_followup"] | null
          id?: string
          idempotency_key?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      responses: {
        Row: {
          created_at: string
          id: string
          idempotency_key: string
          item_id: string
          session_id: string
          source: Database["public"]["Enums"]["reading_source"]
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          idempotency_key?: string
          item_id: string
          session_id: string
          source: Database["public"]["Enums"]["reading_source"]
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          idempotency_key?: string
          item_id?: string
          session_id?: string
          source?: Database["public"]["Enums"]["reading_source"]
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "responses_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      role_content: {
        Row: {
          function: Database["public"]["Enums"]["function_code"]
          is_sample: boolean
          position: number
          summary: string
          watch_for: string[]
          why: string | null
        }
        ComputedFields: never
        Insert: {
          function: Database["public"]["Enums"]["function_code"]
          is_sample?: boolean
          position: number
          summary: string
          watch_for?: string[]
          why?: string | null
        }
        Update: {
          function?: Database["public"]["Enums"]["function_code"]
          is_sample?: boolean
          position?: number
          summary?: string
          watch_for?: string[]
          why?: string | null
        }
        Relationships: []
      }
      tries: {
        Row: {
          assignment_id: string
          created_at: string
          feel: Database["public"]["Enums"]["try_feel"] | null
          id: string
          idempotency_key: string
          local_date: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          created_at?: string
          feel?: Database["public"]["Enums"]["try_feel"] | null
          id?: string
          idempotency_key?: string
          local_date?: string
          note?: string | null
          user_id: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          feel?: Database["public"]["Enums"]["try_feel"] | null
          id?: string
          idempotency_key?: string
          local_date?: string
          note?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tries_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      type_changes: {
        Row: {
          created_at: string
          from_type: string | null
          id: string
          to_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_type?: string | null
          id?: string
          to_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          from_type?: string | null
          id?: string
          to_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "type_changes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          ai_consent: boolean | null
          ai_consent_at: string | null
          created_at: string
          experiment_length_days: number
          followup_enabled: boolean
          id: string
          is_demo: boolean
          name: string | null
          onboarding_completed_at: string | null
          reminder_time: string
          reminders_enabled: boolean
          timezone: string
          type: string | null
          type_set_at: string | null
          type_source: string
          type_suggested_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_consent?: boolean | null
          ai_consent_at?: string | null
          created_at?: string
          experiment_length_days?: number
          followup_enabled?: boolean
          id: string
          is_demo?: boolean
          name?: string | null
          onboarding_completed_at?: string | null
          reminder_time?: string
          reminders_enabled?: boolean
          timezone?: string
          type?: string | null
          type_set_at?: string | null
          type_source?: string
          type_suggested_at?: string | null
          updated_at?: string
        }
        Update: {
          ai_consent?: boolean | null
          ai_consent_at?: string | null
          created_at?: string
          experiment_length_days?: number
          followup_enabled?: boolean
          id?: string
          is_demo?: boolean
          name?: string | null
          onboarding_completed_at?: string | null
          reminder_time?: string
          reminders_enabled?: boolean
          timezone?: string
          type?: string | null
          type_set_at?: string | null
          type_source?: string
          type_suggested_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      peer_outside_view: {
        Row: {
          function: Database["public"]["Enums"]["function_code"] | null
          item_id: string | null
          mean_value: number | null
          respondents: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "peer_invites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peer_responses_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      apply_scoring: {
        Args: {
          p_focus: Json
          p_readings: Json
          p_session: string
          p_states: Json
          p_user: string
        }
        Returns: string
      }
    }
    Enums: {
      focus_set_by: "system" | "user"
      function_code: "Ti" | "Te" | "Fi" | "Fe" | "Ni" | "Ne" | "Si" | "Se"
      item_kind: "baseline" | "test" | "checkin" | "peer" | "finder"
      reading_source: "baseline" | "test" | "checkin"
      reset_caught: "early" | "partway" | "after"
      reset_followup: "yes" | "little" | "no"
      try_feel: "awkward" | "okay" | "good"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      focus_set_by: ["system", "user"],
      function_code: ["Ti", "Te", "Fi", "Fe", "Ni", "Ne", "Si", "Se"],
      item_kind: ["baseline", "test", "checkin", "peer", "finder"],
      reading_source: ["baseline", "test", "checkin"],
      reset_caught: ["early", "partway", "after"],
      reset_followup: ["yes", "little", "no"],
      try_feel: ["awkward", "okay", "good"],
    },
  },
} as const
