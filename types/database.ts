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
      bookings: {
        Row: {
          created_at: string
          customer_id: string | null
          guest_name: string | null
          guest_phone: string | null
          destination: string | null
          driver_id: string | null
          pending_driver_id: string | null
          duration_hours: number | null
          fare_set_by: string | null
          id: string
          pickup: string
          quoted_fare: number | null
          scheduled_at: string | null
          service_type: string
          status: string
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          destination?: string | null
          driver_id?: string | null
          pending_driver_id?: string | null
          duration_hours?: number | null
          fare_set_by?: string | null
          id?: string
          pickup: string
          quoted_fare?: number | null
          scheduled_at?: string | null
          service_type: string
          status?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          destination?: string | null
          driver_id?: string | null
          duration_hours?: number | null
          fare_set_by?: string | null
          id?: string
          pickup?: string
          quoted_fare?: number | null
          scheduled_at?: string | null
          service_type?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_fare_set_by_fkey"
            columns: ["fare_set_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_reviews: {
        Row: { id: string; booking_id: string; customer_id: string; rating: number; review_text: string; created_at: string }
        Insert: { id?: string; booking_id: string; customer_id: string; rating: number; review_text: string; created_at?: string }
        Update: { id?: string; booking_id?: string; customer_id?: string; rating?: number; review_text?: string; created_at?: string }
        Relationships: [
          { foreignKeyName: "customer_reviews_booking_id_fkey"; columns: ["booking_id"]; isOneToOne: true; referencedRelation: "bookings"; referencedColumns: ["id"] },
          { foreignKeyName: "customer_reviews_customer_id_fkey"; columns: ["customer_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }
        ]
      }
      driver_applications: {
        Row: {
          created_at: string
          full_name: string
          id: string
          license_number: string
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          license_number: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          license_number?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_locations: {
        Row: { id: string; user_id: string; label: string; address: string; created_at: string }
        Insert: { id?: string; user_id: string; label: string; address: string; created_at?: string }
        Update: { id?: string; user_id?: string; label?: string; address?: string; created_at?: string }
        Relationships: [{ foreignKeyName: "saved_locations_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }]
      }
      vayo_pricing_settings: {
        Row: { id: boolean; one_way_base_fare: number; per_km_rate: number; hourly_rate: number; full_day_rate: number; minimum_fare: number; updated_at: string }
        Insert: { id?: boolean; one_way_base_fare?: number; per_km_rate?: number; hourly_rate?: number; full_day_rate?: number; minimum_fare?: number; updated_at?: string }
        Update: { id?: boolean; one_way_base_fare?: number; per_km_rate?: number; hourly_rate?: number; full_day_rate?: number; minimum_fare?: number; updated_at?: string }
        Relationships: []
      }
      driver_profiles: {
        Row: { user_id: string; photo_url: string | null; experience_years: number; bio: string | null; updated_at: string }
        Insert: { user_id: string; photo_url?: string | null; experience_years?: number; bio?: string | null; updated_at?: string }
        Update: { user_id?: string; photo_url?: string | null; experience_years?: number; bio?: string | null; updated_at?: string }
        Relationships: [{ foreignKeyName: "driver_profiles_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["id"] }]
      }
      notifications: {
        Row: { id: string; user_id: string; booking_id: string | null; type: string; title: string; message: string; read_at: string | null; created_at: string }
        Insert: { id?: string; user_id: string; booking_id?: string | null; type: string; title: string; message: string; read_at?: string | null; created_at?: string }
        Update: { id?: string; user_id?: string; booking_id?: string | null; type?: string; title?: string; message?: string; read_at?: string | null; created_at?: string }
        Relationships: [
          { foreignKeyName: "notifications_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "notifications_booking_id_fkey"; columns: ["booking_id"]; isOneToOne: false; referencedRelation: "bookings"; referencedColumns: ["id"] }
        ]
      }
      support_requests: {
        Row: { id: string; customer_id: string; booking_id: string | null; request_type: string; subject: string; message: string; reason: string | null; status: string; admin_note: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; customer_id: string; booking_id?: string | null; request_type: string; subject: string; message: string; reason?: string | null; status?: string; admin_note?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; customer_id?: string; booking_id?: string | null; request_type?: string; subject?: string; message?: string; reason?: string | null; status?: string; admin_note?: string | null; created_at?: string; updated_at?: string }
        Relationships: [
          { foreignKeyName: "support_requests_booking_id_fkey"; columns: ["booking_id"]; isOneToOne: false; referencedRelation: "bookings"; referencedColumns: ["id"] },
          { foreignKeyName: "support_requests_customer_id_fkey"; columns: ["customer_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          role: string
        }
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          role?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          role?: string
        }
        Relationships: []
      }
    }
    Views: {
      vayo_public_reviews: {
        Row: { id: string; booking_id: string; rating: number; review_text: string; created_at: string }
        Relationships: []
      }
      vayo_driver_directory: {
        Row: { user_id: string; full_name: string | null; phone: string | null; photo_url: string | null; experience_years: number; bio: string | null; rating: number; review_count: number; verified: boolean }
        Relationships: []
      }
    }
    Functions: {
      get_admin_analytics: { Args: { p_days?: number }; Returns: Json }
      get_public_vayo_stats: {
        Args: Record<PropertyKey, never>
        Returns: { completed_trips: number; registered_drivers: number; customers_served: number }[]
      }
      admin_assign_driver: {
        Args: { p_booking_id: string; p_driver_id: string }
        Returns: undefined
      }
      admin_set_booking_quote: {
        Args: { p_amount: number; p_booking_id: string }
        Returns: undefined
      }
      driver_update_booking_status: {
        Args: { p_booking_id: string; p_new_status: string }
        Returns: undefined
      }
      respond_to_booking_quote: {
        Args: { p_accept: boolean; p_booking_id: string }
        Returns: undefined
      }
      update_customer_contact: {
        Args: { p_full_name: string; p_phone: string }
        Returns: undefined
      }
      create_guest_booking: {
        Args: { p_guest_name: string; p_guest_phone: string; p_service_type: string; p_pickup: string; p_destination?: string | null; p_scheduled_at?: string | null; p_duration_hours?: number | null }
        Returns: string
      }
      create_guest_booking_with_tracking: {
        Args: { p_guest_name: string; p_guest_phone: string; p_service_type: string; p_pickup: string; p_destination?: string | null; p_scheduled_at?: string | null; p_duration_hours?: number | null; p_tracking_token: string }
        Returns: string
      }
      respond_to_guest_booking_quote: { Args: { p_booking_id: string; p_tracking_token: string; p_accept: boolean }; Returns: undefined }
      submit_guest_booking_review: { Args: { p_booking_id: string; p_tracking_token: string; p_rating: number; p_review_text: string }; Returns: undefined }
      get_guest_booking_progress: {
        Args: { p_tracking_tokens: string[] }
        Returns: { id: string; service_type: string; pickup: string; destination: string | null; scheduled_at: string | null; duration_hours: number | null; status: string; quoted_fare: number | null; created_at: string; driver_name: string | null; driver_phone: string | null; tracking_token: string; review_submitted: boolean }[]
      }
      admin_update_support_request: {
        Args: { p_request_id: string; p_status: string; p_admin_note?: string | null }
        Returns: undefined
      }
      review_driver_application: {
        Args: { p_application_id: string; p_approve: boolean }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
