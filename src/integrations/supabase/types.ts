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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admin_bootstrap_tokens: {
        Row: {
          created_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          token_hash: string
        }
        Update: {
          created_at?: string
          token_hash?: string
        }
        Relationships: []
      }
      backup_download_log: {
        Row: {
          backup_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          backup_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          backup_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "backup_download_log_backup_id_fkey"
            columns: ["backup_id"]
            isOneToOne: false
            referencedRelation: "lab_backup_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      freezer_items: {
        Row: {
          box_col: number
          box_row: string
          category: Database["public"]["Enums"]["item_category"] | null
          created_at: string
          description: string | null
          expiry_date: string | null
          freezer_type: string
          id: string
          is_public: boolean | null
          is_used_up: boolean
          item_name: string
          lab_id: string | null
          layer: number
          low_stock_threshold: number | null
          open_date: string | null
          owner: string | null
          parent_item_id: string | null
          primer_sequence: string | null
          purchase_date: string | null
          quantity: number
          rack: number | null
          rack_col: number | null
          rack_row: number | null
          source: string | null
          species: string | null
          storage_unit_id: string | null
          updated_at: string
          used_up_at: string | null
          user_id: string
          zone: number | null
        }
        ComputedFields: never
        Insert: {
          box_col: number
          box_row: string
          category?: Database["public"]["Enums"]["item_category"] | null
          created_at?: string
          description?: string | null
          expiry_date?: string | null
          freezer_type: string
          id?: string
          is_public?: boolean | null
          is_used_up?: boolean
          item_name: string
          lab_id?: string | null
          layer: number
          low_stock_threshold?: number | null
          open_date?: string | null
          owner?: string | null
          parent_item_id?: string | null
          primer_sequence?: string | null
          purchase_date?: string | null
          quantity?: number
          rack?: number | null
          rack_col?: number | null
          rack_row?: number | null
          source?: string | null
          species?: string | null
          storage_unit_id?: string | null
          updated_at?: string
          used_up_at?: string | null
          user_id: string
          zone?: number | null
        }
        Update: {
          box_col?: number
          box_row?: string
          category?: Database["public"]["Enums"]["item_category"] | null
          created_at?: string
          description?: string | null
          expiry_date?: string | null
          freezer_type?: string
          id?: string
          is_public?: boolean | null
          is_used_up?: boolean
          item_name?: string
          lab_id?: string | null
          layer?: number
          low_stock_threshold?: number | null
          open_date?: string | null
          owner?: string | null
          parent_item_id?: string | null
          primer_sequence?: string | null
          purchase_date?: string | null
          quantity?: number
          rack?: number | null
          rack_col?: number | null
          rack_row?: number | null
          source?: string | null
          species?: string | null
          storage_unit_id?: string | null
          updated_at?: string
          used_up_at?: string | null
          user_id?: string
          zone?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "freezer_items_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "freezer_items_parent_item_id_fkey"
            columns: ["parent_item_id"]
            isOneToOne: false
            referencedRelation: "freezer_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "freezer_items_storage_unit_id_fkey"
            columns: ["storage_unit_id"]
            isOneToOne: false
            referencedRelation: "storage_units"
            referencedColumns: ["id"]
          },
        ]
      }
      instrument_bookings: {
        Row: {
          created_at: string
          end_time: string
          finished_at: string | null
          id: string
          instrument_id: string
          lab_id: string
          note: string
          start_time: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_time: string
          finished_at?: string | null
          id?: string
          instrument_id: string
          lab_id: string
          note?: string
          start_time: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          end_time?: string
          finished_at?: string | null
          id?: string
          instrument_id?: string
          lab_id?: string
          note?: string
          start_time?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "instrument_bookings_instrument_id_fkey"
            columns: ["instrument_id"]
            isOneToOne: false
            referencedRelation: "instruments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instrument_bookings_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
      instruments: {
        Row: {
          created_at: string
          description: string
          id: string
          lab_id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          lab_id: string
          name: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          lab_id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "instruments_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
      item_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          item_id: string | null
          item_name: string
          lab_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          item_id?: string | null
          item_name?: string
          lab_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          item_id?: string | null
          item_name?: string
          lab_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "item_audit_log_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
      item_operation_history: {
        Row: {
          action: string
          actor_id: string | null
          after_state: Json | null
          before_state: Json | null
          created_at: string
          id: string
          item_id: string
          lab_id: string | null
          operation_key: string
          undone_at: string | null
          undone_by: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          id?: string
          item_id: string
          lab_id?: string | null
          operation_key?: string
          undone_at?: string | null
          undone_by?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          id?: string
          item_id?: string
          lab_id?: string | null
          operation_key?: string
          undone_at?: string | null
          undone_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "item_operation_history_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_backup_runs: {
        Row: {
          created_at: string
          error: string | null
          file_path: string | null
          id: string
          lab_id: string
          row_count: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          file_path?: string | null
          id?: string
          lab_id: string
          row_count?: number
          status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          file_path?: string | null
          id?: string
          lab_id?: string
          row_count?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_backup_runs_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_duties: {
        Row: {
          created_at: string
          duty_user: string | null
          id: string
          lab_id: string
          note: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duty_user?: string | null
          id?: string
          lab_id: string
          note?: string
          week_start: string
        }
        Update: {
          created_at?: string
          duty_user?: string | null
          id?: string
          lab_id?: string
          note?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_duties_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_meetings: {
        Row: {
          created_at: string
          data_presenter: string | null
          guest_speaker: string
          has_meeting: boolean
          id: string
          journal_presenter: string | null
          lab_id: string
          meeting_date: string | null
          meeting_time: string | null
          note: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_presenter?: string | null
          guest_speaker?: string
          has_meeting?: boolean
          id?: string
          journal_presenter?: string | null
          lab_id: string
          meeting_date?: string | null
          meeting_time?: string | null
          note?: string
          week_start: string
        }
        Update: {
          created_at?: string
          data_presenter?: string | null
          guest_speaker?: string
          has_meeting?: boolean
          id?: string
          journal_presenter?: string | null
          lab_id?: string
          meeting_date?: string | null
          meeting_time?: string | null
          note?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_meetings_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
      labs: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      maintenance_runs: {
        Row: {
          created_at: string
          id: string
          job_name: string
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          job_name: string
          result?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          job_name?: string
          result?: NonNullable<Json>
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          id?: string
          user_id: string
          username?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      rack_boxes: {
        Row: {
          assigned_user_id: string | null
          box_name: string
          created_at: string
          freezer_type: string
          id: string
          is_public: boolean
          lab_id: string | null
          layer: number
          rack: number
          rack_col: number
          rack_row: number
          storage_unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_user_id?: string | null
          box_name?: string
          created_at?: string
          freezer_type: string
          id?: string
          is_public?: boolean
          lab_id?: string | null
          layer: number
          rack: number
          rack_col: number
          rack_row: number
          storage_unit_id?: string | null
        }
        Update: {
          assigned_user_id?: string | null
          box_name?: string
          created_at?: string
          freezer_type?: string
          id?: string
          is_public?: boolean
          lab_id?: string | null
          layer?: number
          rack?: number
          rack_col?: number
          rack_row?: number
          storage_unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rack_boxes_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rack_boxes_storage_unit_id_fkey"
            columns: ["storage_unit_id"]
            isOneToOne: false
            referencedRelation: "storage_units"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_attempts: {
        Row: {
          created_at: string
          id: number
          ip_hash: string
          username_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          ip_hash: string
          username_hash: string
        }
        Update: {
          created_at?: string
          id?: never
          ip_hash?: string
          username_hash?: string
        }
        Relationships: []
      }
      scheduled_job_credentials: {
        Row: {
          job_name: string
          token: string
        }
        ComputedFields: never
        Insert: {
          job_name: string
          token?: string
        }
        Update: {
          job_name?: string
          token?: string
        }
        Relationships: []
      }
      storage_units: {
        Row: {
          created_at: string
          created_by: string
          grid_cols: number
          grid_rows: number
          id: string
          lab_id: string
          layer_count: number
          name: string
          rack_box_cols: number
          rack_box_rows: number
          rack_count: number
          unit_type: Database["public"]["Enums"]["storage_unit_type"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          grid_cols?: number
          grid_rows?: number
          id?: string
          lab_id: string
          layer_count?: number
          name: string
          rack_box_cols?: number
          rack_box_rows?: number
          rack_count?: number
          unit_type: Database["public"]["Enums"]["storage_unit_type"]
        }
        Update: {
          created_at?: string
          created_by?: string
          grid_cols?: number
          grid_rows?: number
          id?: string
          lab_id?: string
          layer_count?: number
          name?: string
          rack_box_cols?: number
          rack_box_rows?: number
          rack_count?: number
          unit_type?: Database["public"]["Enums"]["storage_unit_type"]
        }
        Relationships: [
          {
            foreignKeyName: "storage_units_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_zones: {
        Row: {
          assigned_user_id: string | null
          created_at: string
          id: string
          lab_id: string | null
          layer: number
          storage_unit_id: string
          zone_col: number
          zone_name: string
          zone_row: number
        }
        ComputedFields: never
        Insert: {
          assigned_user_id?: string | null
          created_at?: string
          id?: string
          lab_id?: string | null
          layer: number
          storage_unit_id: string
          zone_col?: number
          zone_name?: string
          zone_row?: number
        }
        Update: {
          assigned_user_id?: string | null
          created_at?: string
          id?: string
          lab_id?: string | null
          layer?: number
          storage_unit_id?: string
          zone_col?: number
          zone_name?: string
          zone_row?: number
        }
        Relationships: [
          {
            foreignKeyName: "storage_zones_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "storage_zones_storage_unit_id_fkey"
            columns: ["storage_unit_id"]
            isOneToOne: false
            referencedRelation: "storage_units"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          lab_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          lab_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          lab_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_lab_id_fkey"
            columns: ["lab_id"]
            isOneToOne: false
            referencedRelation: "labs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_lab_user: {
        Args: {
          _lab_id: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: string
      }
      claim_first_admin: {
        Args: { _token_hash: string; _user_id: string }
        Returns: boolean
      }
      get_assignable_users: {
        Args: { _lab_id: string }
        Returns: {
          display_name: string
          user_id: string
          username: string
        }[]
      }
      get_lab_members: {
        Args: { _lab_id: string }
        Returns: {
          display_name: string
          user_id: string
          username: string
        }[]
      }
      get_unassigned_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          user_id: string
          username: string
        }[]
      }
      get_user_id_by_username: { Args: { _username: string }; Returns: string }
      get_user_lab_ids: { Args: { _user_id: string }; Returns: string[] }
      has_lab_role: {
        Args: {
          _lab_id: string
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      is_system_admin: { Args: { _user_id: string }; Returns: boolean }
      record_backup_download: {
        Args: { _backup_id: string }
        Returns: undefined
      }
      remove_lab_user: {
        Args: { _lab_id: string; _user_id: string }
        Returns: boolean
      }
      set_lab_user_role: {
        Args: {
          _lab_id: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: string
      }
      undo_item_operation: { Args: { _operation_key: string }; Returns: number }
      verify_scheduled_job: {
        Args: { _job: string; _token: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "system_admin" | "pi" | "lab_manager" | "lab_member"
      item_category:
        | "primer"
        | "antibody"
        | "kit"
        | "reagent"
        | "cells"
        | "sample"
        | "DNA"
        | "RNA"
        | "cDNA"
        | "protein"
        | "other"
      storage_unit_type:
        | "freezer_4c"
        | "freezer_20c"
        | "freezer_80c"
        | "ln2_large"
        | "ln2_small"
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
      app_role: ["system_admin", "pi", "lab_manager", "lab_member"],
      item_category: [
        "primer",
        "antibody",
        "kit",
        "reagent",
        "cells",
        "sample",
        "DNA",
        "RNA",
        "cDNA",
        "protein",
        "other",
      ],
      storage_unit_type: [
        "freezer_4c",
        "freezer_20c",
        "freezer_80c",
        "ln2_large",
        "ln2_small",
      ],
    },
  },
} as const
