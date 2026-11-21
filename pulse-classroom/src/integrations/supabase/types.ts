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
      classroom_members: {
        Row: {
          classroom_id: string
          compressions: number
          correct_pct: number
          depth: number
          display_name: string
          id: string
          joined_at: string
          rate: number
          score: number
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          classroom_id: string
          compressions?: number
          correct_pct?: number
          depth?: number
          display_name?: string
          id?: string
          joined_at?: string
          rate?: number
          score?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          classroom_id?: string
          compressions?: number
          correct_pct?: number
          depth?: number
          display_name?: string
          id?: string
          joined_at?: string
          rate?: number
          score?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_members_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      classrooms: {
        Row: {
          code: string
          created_at: string
          duration_sec: number
          ended_at: string | null
          id: string
          instructor_id: string
          instructor_name: string
          name: string
          rhythm: number
          started_at: string | null
          status: string
        }
        Insert: {
          code: string
          created_at?: string
          duration_sec?: number
          ended_at?: string | null
          id?: string
          instructor_id: string
          instructor_name?: string
          name: string
          rhythm?: number
          started_at?: string | null
          status?: string
        }
        Update: {
          code?: string
          created_at?: string
          duration_sec?: number
          ended_at?: string | null
          id?: string
          instructor_id?: string
          instructor_name?: string
          name?: string
          rhythm?: number
          started_at?: string | null
          status?: string
        }
        Relationships: []
      }
      cpr_sessions: {
        Row: {
          avg_depth: number
          avg_rate: number
          classroom_id: string | null
          compression_count: number
          consistency: number
          correct_percentage: number
          created_at: string
          depth_accuracy: number
          duration_sec: number
          hand_accuracy: number
          id: string
          mode: string
          rate_accuracy: number
          recoil_accuracy: number
          rhythm: number
          score: number
          session_data: Json
          trainee_name: string
          user_id: string
        }
        Insert: {
          avg_depth?: number
          avg_rate?: number
          classroom_id?: string | null
          compression_count?: number
          consistency?: number
          correct_percentage?: number
          created_at?: string
          depth_accuracy?: number
          duration_sec?: number
          hand_accuracy?: number
          id?: string
          mode?: string
          rate_accuracy?: number
          recoil_accuracy?: number
          rhythm?: number
          score?: number
          session_data?: Json
          trainee_name?: string
          user_id: string
        }
        Update: {
          avg_depth?: number
          avg_rate?: number
          classroom_id?: string | null
          compression_count?: number
          consistency?: number
          correct_percentage?: number
          created_at?: string
          depth_accuracy?: number
          duration_sec?: number
          hand_accuracy?: number
          id?: string
          mode?: string
          rate_accuracy?: number
          recoil_accuracy?: number
          rhythm?: number
          score?: number
          session_data?: Json
          trainee_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cpr_sessions_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          certificate_no: string | null
          created_at: string
          full_name: string
          id: string
          institution: string
          position: string | null
          student_id: string | null
          updated_at: string
        }
        Insert: {
          certificate_no?: string | null
          created_at?: string
          full_name?: string
          id: string
          institution?: string
          position?: string | null
          student_id?: string | null
          updated_at?: string
        }
        Update: {
          certificate_no?: string | null
          created_at?: string
          full_name?: string
          id?: string
          institution?: string
          position?: string | null
          student_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_classroom: {
        Args: { _duration_sec: number; _name: string; _rhythm: number }
        Returns: {
          code: string
          created_at: string
          duration_sec: number
          ended_at: string | null
          id: string
          instructor_id: string
          instructor_name: string
          name: string
          rhythm: number
          started_at: string | null
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "classrooms"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_classroom_instructor: {
        Args: { _classroom_id: string; _user_id: string }
        Returns: boolean
      }
      is_classroom_member: {
        Args: { _classroom_id: string; _user_id: string }
        Returns: boolean
      }
      join_classroom: { Args: { _code: string }; Returns: string }
    }
    Enums: {
      app_role: "instructor" | "trainee"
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
      app_role: ["instructor", "trainee"],
    },
  },
} as const
