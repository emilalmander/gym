
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "field_sessions": {
                  Row: {
                    "created_at": string,"id": string,"intensity": string,"kind": string,"session_date": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"intensity"?: string,"kind"?: string,"session_date": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"intensity"?: string,"kind"?: string,"session_date"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"group_members": {
                  Row: {
                    "display_name": string,"group_id": string,"joined_at": string,"share_focus": boolean,"share_sessions": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "display_name": string,"group_id": string,"joined_at"?: string,"share_focus"?: boolean,"share_sessions"?: boolean,"user_id"?: string
                  }
                  Update: {
                    "display_name"?: string,"group_id"?: string,"joined_at"?: string,"share_focus"?: boolean,"share_sessions"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "coach_id": string,"created_at": string,"id": string,"invite_code": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id"?: string,"created_at"?: string,"id"?: string,"invite_code": string,"name": string
                  }
                  Update: {
                    "coach_id"?: string,"created_at"?: string,"id"?: string,"invite_code"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"matches": {
                  Row: {
                    "created_at": string,"id": string,"match_date": string,"opponent": string,"played_little": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"match_date": string,"opponent": string,"played_little"?: boolean,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"match_date"?: string,"opponent"?: string,"played_little"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "birth_year": number | null,"complement_focuses": (string)[],"created_at": string,"display_name": string,"equipment": string,"experience": string,"id": string,"main_focus": string | null,"onboarded_at": string | null,"position": string | null,"privacy_ack_at": string | null,"role": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_year"?: number | null,"complement_focuses"?: (string)[],"created_at"?: string,"display_name"?: string,"equipment"?: string,"experience"?: string,"id": string,"main_focus"?: string | null,"onboarded_at"?: string | null,"position"?: string | null,"privacy_ack_at"?: string | null,"role"?: string,"updated_at"?: string
                  }
                  Update: {
                    "birth_year"?: number | null,"complement_focuses"?: (string)[],"created_at"?: string,"display_name"?: string,"equipment"?: string,"experience"?: string,"id"?: string,"main_focus"?: string | null,"onboarded_at"?: string | null,"position"?: string | null,"privacy_ack_at"?: string | null,"role"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"session_templates": {
                  Row: {
                    "category": string,"created_at": string,"id": string,"items": NonNullable<Json>,"name": string,"note": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"created_at"?: string,"id"?: string,"items": NonNullable<Json>,"name": string,"note"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"id"?: string,"items"?: NonNullable<Json>,"name"?: string,"note"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"template_shares": {
                  Row: {
                    "created_at": string,"group_id": string,"id": string,"member_id": string | null,"template_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_id": string,"id"?: string,"member_id"?: string | null,"template_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"group_id"?: string,"id"?: string,"member_id"?: string | null,"template_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "template_shares_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "template_shares_template_id_user_id_fkey"
      columns: ["template_id","user_id"]
isOneToOne: false
      referencedRelation: "session_templates"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"wellness_checks": {
                  Row: {
                    "check_date": string,"created_at": string,"energy": number,"sleep": number,"soreness": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "check_date": string,"created_at"?: string,"energy": number,"sleep": number,"soreness": number,"user_id"?: string
                  }
                  Update: {
                    "check_date"?: string,"created_at"?: string,"energy"?: number,"sleep"?: number,"soreness"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"workout_exercises": {
                  Row: {
                    "created_at": string,"exercise_slug": string,"id": string,"position": number,"source": string,"target_reps": string,"target_rir": number | null,"target_sets": number,"user_id": string,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"exercise_slug": string,"id"?: string,"position"?: number,"source"?: string,"target_reps": string,"target_rir"?: number | null,"target_sets": number,"user_id"?: string,"workout_id": string
                  }
                  Update: {
                    "created_at"?: string,"exercise_slug"?: string,"id"?: string,"position"?: number,"source"?: string,"target_reps"?: string,"target_rir"?: number | null,"target_sets"?: number,"user_id"?: string,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_exercises_workout_id_user_id_fkey"
      columns: ["workout_id","user_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"workout_sets": {
                  Row: {
                    "done_at": string,"id": string,"reps": number | null,"rir": number | null,"rpe": number | null,"set_index": number,"updated_at": string,"user_id": string,"weight_kg": number | null,"workout_exercise_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "done_at"?: string,"id": string,"reps"?: number | null,"rir"?: number | null,"rpe"?: number | null,"set_index": number,"updated_at"?: string,"user_id"?: string,"weight_kg"?: number | null,"workout_exercise_id": string
                  }
                  Update: {
                    "done_at"?: string,"id"?: string,"reps"?: number | null,"rir"?: number | null,"rpe"?: number | null,"set_index"?: number,"updated_at"?: string,"user_id"?: string,"weight_kg"?: number | null,"workout_exercise_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_sets_workout_exercise_id_user_id_fkey"
      columns: ["workout_exercise_id","user_id"]
isOneToOne: false
      referencedRelation: "workout_exercises"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"workouts": {
                  Row: {
                    "created_at": string,"day_type": string,"finished_at": string | null,"id": string,"md_label": string,"note": string | null,"session_rpe": number | null,"started_at": string,"status": string,"updated_at": string,"user_id": string,"workout_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day_type": string,"finished_at"?: string | null,"id"?: string,"md_label": string,"note"?: string | null,"session_rpe"?: number | null,"started_at"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string,"workout_date": string
                  }
                  Update: {
                    "created_at"?: string,"day_type"?: string,"finished_at"?: string | null,"id"?: string,"md_label"?: string,"note"?: string | null,"session_rpe"?: number | null,"started_at"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string,"workout_date"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"export_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"group_overview":
{ Args: { "gid": string }; Returns: {
              "complement_focuses": (string)[],"display_name": string,"joined_at": string,"last_session": string,"main_focus": string,"sessions_last_week": number,"sessions_this_week": number,"share_focus": boolean,"share_sessions": boolean,"user_id": string
            }[]
                           },
"is_group_coach":
{ Args: { "gid": string }; Returns: boolean
                           },
"is_group_member":
{ Args: { "gid": string }; Returns: boolean
                           },
"join_group":
{ Args: { "code": string,"focus"?: boolean,"member_name"?: string,"sessions"?: boolean }; Returns: string
                           },
"shared_templates":
{ Args: Record<PropertyKey, never>; Returns: {
              "category": string,"group_name": string,"id": string,"items": Json,"name": string,"note": string,"personal": boolean,"updated_at": string
            }[]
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
