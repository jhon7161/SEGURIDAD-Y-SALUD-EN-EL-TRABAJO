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
  audit: {
    Tables: {
      event_log: {
        Row: {
          actor_id: string | null
          actor_ip: unknown
          actor_type: "platform_admin" | "member" | "system"
          after_state: Json | null
          app_name: string | null
          before_state: Json | null
          changed_fields: string[] | null
          entity_id: string | null
          entity_table: string
          id: number
          occurred_at: string
          operation: string
          request_id: string | null
          session_user_name: string | null
          tenant_id: string | null
          user_agent: string | null
        }
        Insert: {
          actor_id?: string | null
          actor_ip?: unknown
          actor_type?: "platform_admin" | "member" | "system"
          after_state?: Json | null
          app_name?: string | null
          before_state?: Json | null
          changed_fields?: string[] | null
          entity_id?: string | null
          entity_table: string
          id?: number
          occurred_at?: string
          operation: string
          request_id?: string | null
          session_user_name?: string | null
          tenant_id?: string | null
          user_agent?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_ip?: unknown
          actor_type?: "platform_admin" | "member" | "system"
          after_state?: Json | null
          app_name?: string | null
          before_state?: Json | null
          changed_fields?: string[] | null
          entity_id?: string | null
          entity_table?: string
          id?: number
          occurred_at?: string
          operation?: string
          request_id?: string | null
          session_user_name?: string | null
          tenant_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      login_events: {
        Row: {
          id: number
          ip: unknown
          login_at: string
          membership_id: string | null
          success: boolean
          tenant_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          id?: number
          ip?: unknown
          login_at?: string
          membership_id?: string | null
          success?: boolean
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          id?: number
          ip?: unknown
          login_at?: string
          membership_id?: string | null
          success?: boolean
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  billing: {
    Tables: {
      license_events: {
        Row: {
          created_at: string
          created_by: string | null
          event_type:
            | "initial"
            | "increase"
            | "decrease"
            | "plan_change"
            | "renewal"
            | "cancel"
          id: number
          new_plan_code: "basic" | "intermediate" | "premium" | null
          new_users: number | null
          previous_plan_code: "basic" | "intermediate" | "premium" | null
          previous_users: number | null
          reason: string | null
          subscription_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          event_type:
            | "initial"
            | "increase"
            | "decrease"
            | "plan_change"
            | "renewal"
            | "cancel"
          id?: number
          new_plan_code?: "basic" | "intermediate" | "premium" | null
          new_users?: number | null
          previous_plan_code?: "basic" | "intermediate" | "premium" | null
          previous_users?: number | null
          reason?: string | null
          subscription_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_type?:
            | "initial"
            | "increase"
            | "decrease"
            | "plan_change"
            | "renewal"
            | "cancel"
          id?: number
          new_plan_code?: "basic" | "intermediate" | "premium" | null
          new_users?: number | null
          previous_plan_code?: "basic" | "intermediate" | "premium" | null
          previous_users?: number | null
          reason?: string | null
          subscription_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "license_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_eligibility: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          max_workers: number | null
          min_workers: number
          plan_code: "basic" | "intermediate" | "premium"
          risk_levels: ("I" | "II" | "III" | "IV" | "V")[]
          standards_count: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_workers?: number | null
          min_workers: number
          plan_code: "basic" | "intermediate" | "premium"
          risk_levels: ("I" | "II" | "III" | "IV" | "V")[]
          standards_count: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_workers?: number | null
          min_workers?: number
          plan_code?: "basic" | "intermediate" | "premium"
          risk_levels?: ("I" | "II" | "III" | "IV" | "V")[]
          standards_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "plan_eligibility_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
        ]
      }
      plan_prices: {
        Row: {
          annual_price_cop: number
          created_at: string
          id: string
          is_active: boolean
          max_users: number | null
          min_users: number
          monthly_price_cop: number
          plan_code: "basic" | "intermediate" | "premium"
          updated_at: string
        }
        Insert: {
          annual_price_cop: number
          created_at?: string
          id?: string
          is_active?: boolean
          max_users?: number | null
          min_users: number
          monthly_price_cop: number
          plan_code: "basic" | "intermediate" | "premium"
          updated_at?: string
        }
        Update: {
          annual_price_cop?: number
          created_at?: string
          id?: string
          is_active?: boolean
          max_users?: number | null
          min_users?: number
          monthly_price_cop?: number
          plan_code?: "basic" | "intermediate" | "premium"
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_prices_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
        ]
      }
      plans: {
        Row: {
          code: "basic" | "intermediate" | "premium"
          created_at: string
          description: string | null
          is_active: boolean
          name: string
          standards_count: number
          updated_at: string
        }
        Insert: {
          code: "basic" | "intermediate" | "premium"
          created_at?: string
          description?: string | null
          is_active?: boolean
          name: string
          standards_count: number
          updated_at?: string
        }
        Update: {
          code?: "basic" | "intermediate" | "premium"
          created_at?: string
          description?: string | null
          is_active?: boolean
          name?: string
          standards_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      subscription_events: {
        Row: {
          created_at: string
          created_by: string | null
          event_type:
            | "status_change"
            | "payment_failed"
            | "payment_received"
            | "manual_block"
            | "manual_unblock"
            | "grace_started"
            | "read_only_started"
            | "canceled"
            | "renewed"
          from_status:
            | "trialing"
            | "active"
            | "past_due"
            | "grace"
            | "read_only"
            | "blocked"
            | "canceled"
            | null
          id: number
          metadata: Json
          subscription_id: string
          tenant_id: string
          to_status:
            | "trialing"
            | "active"
            | "past_due"
            | "grace"
            | "read_only"
            | "blocked"
            | "canceled"
            | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          event_type:
            | "status_change"
            | "payment_failed"
            | "payment_received"
            | "manual_block"
            | "manual_unblock"
            | "grace_started"
            | "read_only_started"
            | "canceled"
            | "renewed"
          from_status?:
            | "trialing"
            | "active"
            | "past_due"
            | "grace"
            | "read_only"
            | "blocked"
            | "canceled"
            | null
          id?: number
          metadata?: Json
          subscription_id: string
          tenant_id: string
          to_status?:
            | "trialing"
            | "active"
            | "past_due"
            | "grace"
            | "read_only"
            | "blocked"
            | "canceled"
            | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_type?:
            | "status_change"
            | "payment_failed"
            | "payment_received"
            | "manual_block"
            | "manual_unblock"
            | "grace_started"
            | "read_only_started"
            | "canceled"
            | "renewed"
          from_status?:
            | "trialing"
            | "active"
            | "past_due"
            | "grace"
            | "read_only"
            | "blocked"
            | "canceled"
            | null
          id?: number
          metadata?: Json
          subscription_id?: string
          tenant_id?: string
          to_status?:
            | "trialing"
            | "active"
            | "past_due"
            | "grace"
            | "read_only"
            | "blocked"
            | "canceled"
            | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          billing_cycle: "monthly" | "annual"
          blocked_at: string | null
          blocked_by: string | null
          canceled_at: string | null
          contracted_users: number
          created_at: string
          created_by: string | null
          current_period_end: string | null
          current_period_start: string
          grace_ends_at: string | null
          id: string
          plan_code: "basic" | "intermediate" | "premium"
          read_only_ends_at: string | null
          starts_at: string
          status:
            | "trialing"
            | "active"
            | "past_due"
            | "grace"
            | "read_only"
            | "blocked"
            | "canceled"
          tenant_id: string
          trial_ends_at: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          billing_cycle?: "monthly" | "annual"
          blocked_at?: string | null
          blocked_by?: string | null
          canceled_at?: string | null
          contracted_users: number
          created_at?: string
          created_by?: string | null
          current_period_end?: string | null
          current_period_start?: string
          grace_ends_at?: string | null
          id?: string
          plan_code: "basic" | "intermediate" | "premium"
          read_only_ends_at?: string | null
          starts_at?: string
          status?:
            | "trialing"
            | "active"
            | "past_due"
            | "grace"
            | "read_only"
            | "blocked"
            | "canceled"
          tenant_id: string
          trial_ends_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          billing_cycle?: "monthly" | "annual"
          blocked_at?: string | null
          blocked_by?: string | null
          canceled_at?: string | null
          contracted_users?: number
          created_at?: string
          created_by?: string | null
          current_period_end?: string | null
          current_period_start?: string
          grace_ends_at?: string | null
          id?: string
          plan_code?: "basic" | "intermediate" | "premium"
          read_only_ends_at?: string | null
          starts_at?: string
          status?:
            | "trialing"
            | "active"
            | "past_due"
            | "grace"
            | "read_only"
            | "blocked"
            | "canceled"
          tenant_id?: string
          trial_ends_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_code_fkey"
            columns: ["plan_code"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["code"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  core: {
    Tables: {
      areas: {
        Row: {
          code: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          name: string
          site_id: string | null
          status: "active" | "inactive"
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          name: string
          site_id?: string | null
          status?: "active" | "inactive"
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          code?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          name?: string
          site_id?: string | null
          status?: "active" | "inactive"
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "areas_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "areas_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          full_name: string
          id: string
          invited_by: string | null
          role_id: string
          site_id: string | null
          status: "pending" | "accepted" | "expired" | "revoked"
          tenant_id: string
          token_hash: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          full_name: string
          id?: string
          invited_by?: string | null
          role_id: string
          site_id?: string | null
          status?: "pending" | "accepted" | "expired" | "revoked"
          tenant_id: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          full_name?: string
          id?: string
          invited_by?: string | null
          role_id?: string
          site_id?: string | null
          status?: "pending" | "accepted" | "expired" | "revoked"
          tenant_id?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_roles: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          membership_id: string
          role_id: string
          site_id: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          membership_id: string
          role_id: string
          site_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          membership_id?: string
          role_id?: string
          site_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_roles_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_roles_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          activated_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          document_number: string | null
          document_type: "CC" | "CE" | "NIT" | "PASSPORT" | "OTHER" | null
          email: string
          full_name: string
          id: string
          invited_at: string | null
          is_owner: boolean
          last_login_at: string | null
          phone: string | null
          status: "invited" | "active" | "suspended" | "revoked"
          tenant_id: string
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        Insert: {
          activated_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          document_number?: string | null
          document_type?: "CC" | "CE" | "NIT" | "PASSPORT" | "OTHER" | null
          email: string
          full_name: string
          id?: string
          invited_at?: string | null
          is_owner?: boolean
          last_login_at?: string | null
          phone?: string | null
          status?: "invited" | "active" | "suspended" | "revoked"
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          activated_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          document_number?: string | null
          document_type?: "CC" | "CE" | "NIT" | "PASSPORT" | "OTHER" | null
          email?: string
          full_name?: string
          id?: string
          invited_at?: string | null
          is_owner?: boolean
          last_login_at?: string | null
          phone?: string | null
          status?: "invited" | "active" | "suspended" | "revoked"
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          action: string
          code: string
          created_at: string
          description: string
          is_system: boolean
          module: string
          scope: "tenant" | "site"
        }
        Insert: {
          action: string
          code: string
          created_at?: string
          description: string
          is_system?: boolean
          module: string
          scope?: "tenant" | "site"
        }
        Update: {
          action?: string
          code?: string
          created_at?: string
          description?: string
          is_system?: boolean
          module?: string
          scope?: "tenant" | "site"
        }
        Relationships: []
      }
      platform_admins: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          full_name: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          full_name: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          full_name?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_pages: {
        Row: {
          content: Json
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          published_at: string | null
          seo: Json
          slug: string
          status: "draft" | "published" | "unpublished"
          title: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          content?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          published_at?: string | null
          seo?: Json
          slug: string
          status?: "draft" | "published" | "unpublished"
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          published_at?: string | null
          seo?: Json
          slug?: string
          status?: "draft" | "published" | "unpublished"
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      positions: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          name: string
          risk_level: "I" | "II" | "III" | "IV" | "V" | null
          status: "active" | "inactive"
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          name: string
          risk_level?: "I" | "II" | "III" | "IV" | "V" | null
          status?: "active" | "inactive"
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          name?: string
          risk_level?: "I" | "II" | "III" | "IV" | "V" | null
          status?: "active" | "inactive"
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "positions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      public_pages: {
        Row: {
          content: Json
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          published_at: string | null
          seo: Json
          slug: string
          status: "draft" | "published" | "unpublished"
          tenant_id: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          content?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          published_at?: string | null
          seo?: Json
          slug: string
          status?: "draft" | "published" | "unpublished"
          tenant_id: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: Json
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          published_at?: string | null
          seo?: Json
          slug?: string
          status?: "draft" | "published" | "unpublished"
          tenant_id?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "public_pages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          permission_code: string
          role_id: string
        }
        Insert: {
          created_at?: string
          permission_code: string
          role_id: string
        }
        Update: {
          created_at?: string
          permission_code?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_code_fkey"
            columns: ["permission_code"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          is_read_only: boolean
          is_system: boolean
          name: string
          scope: "tenant" | "site"
          tenant_id: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_read_only?: boolean
          is_system?: boolean
          name: string
          scope: "tenant" | "site"
          tenant_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_read_only?: boolean
          is_system?: boolean
          name?: string
          scope?: "tenant" | "site"
          tenant_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sites: {
        Row: {
          address: string | null
          city: string | null
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          department: string | null
          id: string
          is_main: boolean
          name: string
          risk_level: "I" | "II" | "III" | "IV" | "V" | null
          status: "active" | "inactive"
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department?: string | null
          id?: string
          is_main?: boolean
          name: string
          risk_level?: "I" | "II" | "III" | "IV" | "V" | null
          status?: "active" | "inactive"
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department?: string | null
          id?: string
          is_main?: boolean
          name?: string
          risk_level?: "I" | "II" | "III" | "IV" | "V" | null
          status?: "active" | "inactive"
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_domains: {
        Row: {
          created_at: string
          domain: string
          id: string
          is_primary: boolean
          tenant_id: string
          updated_at: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string
          domain: string
          id?: string
          is_primary?: boolean
          tenant_id: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          domain?: string
          id?: string
          is_primary?: boolean
          tenant_id?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_domains_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_settings: {
        Row: {
          branding: Json
          contact: Json
          created_at: string
          login_message: string | null
          notifications: Json
          security: Json
          social: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          branding?: Json
          contact?: Json
          created_at?: string
          login_message?: string | null
          notifications?: Json
          security?: Json
          social?: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          branding?: Json
          contact?: Json
          created_at?: string
          login_message?: string | null
          notifications?: Json
          security?: Json
          social?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          address: string | null
          city: string | null
          country_code: string
          created_at: string
          created_by: string | null
          currency: string
          deleted_at: string | null
          department: string | null
          display_name: string
          email: string | null
          id: string
          legal_name: string
          logo_url: string | null
          phone: string | null
          primary_color: string | null
          risk_level: "I" | "II" | "III" | "IV" | "V"
          settings: Json
          slug: string
          status: "onboarding" | "active" | "suspended" | "blocked" | "archived"
          tax_id: string
          tax_id_type: "CC" | "CE" | "NIT" | "PASSPORT" | "OTHER"
          timezone: string
          updated_at: string
          updated_by: string | null
          worker_count: number
        }
        Insert: {
          address?: string | null
          city?: string | null
          country_code?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          deleted_at?: string | null
          department?: string | null
          display_name: string
          email?: string | null
          id?: string
          legal_name: string
          logo_url?: string | null
          phone?: string | null
          primary_color?: string | null
          risk_level?: "I" | "II" | "III" | "IV" | "V"
          settings?: Json
          slug: string
          status?:
            | "onboarding"
            | "active"
            | "suspended"
            | "blocked"
            | "archived"
          tax_id: string
          tax_id_type?: "CC" | "CE" | "NIT" | "PASSPORT" | "OTHER"
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          worker_count?: number
        }
        Update: {
          address?: string | null
          city?: string | null
          country_code?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          deleted_at?: string | null
          department?: string | null
          display_name?: string
          email?: string | null
          id?: string
          legal_name?: string
          logo_url?: string | null
          phone?: string | null
          primary_color?: string | null
          risk_level?: "I" | "II" | "III" | "IV" | "V"
          settings?: Json
          slug?: string
          status?:
            | "onboarding"
            | "active"
            | "suspended"
            | "blocked"
            | "archived"
          tax_id?: string
          tax_id_type?: "CC" | "CE" | "NIT" | "PASSPORT" | "OTHER"
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          worker_count?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  hr: {
    Tables: {
      contracts: {
        Row: {
          base_salary_cop: number | null
          contract_number: string | null
          contract_type:
            | "indefinido"
            | "fijo"
            | "obra_labor"
            | "aprendizaje"
            | "prestacion_servicios"
            | "practicante"
          created_at: string
          created_by: string | null
          deleted_at: string | null
          document_path: string | null
          employee_id: string
          end_date: string | null
          id: string
          salary_period: string
          signed_at: string | null
          site_id: string
          start_date: string
          status: "draft" | "active" | "suspended" | "terminated" | "expired"
          tenant_id: string
          updated_at: string
          updated_by: string | null
          work_mode: string
        }
        Insert: {
          base_salary_cop?: number | null
          contract_number?: string | null
          contract_type:
            | "indefinido"
            | "fijo"
            | "obra_labor"
            | "aprendizaje"
            | "prestacion_servicios"
            | "practicante"
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          document_path?: string | null
          employee_id: string
          end_date?: string | null
          id?: string
          salary_period?: string
          signed_at?: string | null
          site_id: string
          start_date: string
          status?: "draft" | "active" | "suspended" | "terminated" | "expired"
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          work_mode?: string
        }
        Update: {
          base_salary_cop?: number | null
          contract_number?: string | null
          contract_type?:
            | "indefinido"
            | "fijo"
            | "obra_labor"
            | "aprendizaje"
            | "prestacion_servicios"
            | "practicante"
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          document_path?: string | null
          employee_id?: string
          end_date?: string | null
          id?: string
          salary_period?: string
          signed_at?: string | null
          site_id?: string
          start_date?: string
          status?: "draft" | "active" | "suspended" | "terminated" | "expired"
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          work_mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_documents: {
        Row: {
          created_at: string
          deleted_at: string | null
          document_type: string
          employee_id: string
          file_name: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
          tenant_id: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          document_type: string
          employee_id: string
          file_name: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
          tenant_id: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          document_type?: string
          employee_id?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
          tenant_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_documents_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_sites: {
        Row: {
          created_at: string
          created_by: string | null
          employee_id: string
          end_date: string | null
          id: string
          is_primary: boolean
          site_id: string
          start_date: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          employee_id: string
          end_date?: string | null
          id?: string
          is_primary?: boolean
          site_id: string
          start_date?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          employee_id?: string
          end_date?: string | null
          id?: string
          is_primary?: boolean
          site_id?: string
          start_date?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_sites_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          area_id: string | null
          birth_date: string | null
          city: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          department: string | null
          document_number: string
          document_type: "CC" | "CE" | "NIT" | "PASSPORT" | "OTHER"
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          employment_status:
            | "active"
            | "on_leave"
            | "suspended"
            | "terminated"
            | "inactive"
          external_code: string | null
          first_name: string
          gender: string | null
          hire_date: string | null
          home_address: string | null
          id: string
          last_name: string | null
          middle_name: string | null
          phone: string | null
          position_id: string | null
          site_id: string
          tenant_id: string
          termination_date: string | null
          termination_reason: string | null
          updated_at: string
          updated_by: string | null
          user_id: string | null
        }
        Insert: {
          area_id?: string | null
          birth_date?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department?: string | null
          document_number: string
          document_type: "CC" | "CE" | "NIT" | "PASSPORT" | "OTHER"
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employment_status?:
            | "active"
            | "on_leave"
            | "suspended"
            | "terminated"
            | "inactive"
          external_code?: string | null
          first_name: string
          gender?: string | null
          hire_date?: string | null
          home_address?: string | null
          id?: string
          last_name?: string | null
          middle_name?: string | null
          phone?: string | null
          position_id?: string | null
          site_id: string
          tenant_id: string
          termination_date?: string | null
          termination_reason?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Update: {
          area_id?: string | null
          birth_date?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          department?: string | null
          document_number?: string
          document_type?: "CC" | "CE" | "NIT" | "PASSPORT" | "OTHER"
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employment_status?:
            | "active"
            | "on_leave"
            | "suspended"
            | "terminated"
            | "inactive"
          external_code?: string | null
          first_name?: string
          gender?: string | null
          hire_date?: string | null
          home_address?: string | null
          id?: string
          last_name?: string | null
          middle_name?: string | null
          phone?: string | null
          position_id?: string | null
          site_id?: string
          tenant_id?: string
          termination_date?: string | null
          termination_reason?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      plan_eligibility: {
        Row: {
          max_workers: number | null
          min_workers: number | null
          plan_code: string | null
          risk_levels: string[] | null
          standards_count: number | null
        }
        Relationships: []
      }
      plan_prices: {
        Row: {
          annual_price_cop: number | null
          max_users: number | null
          min_users: number | null
          monthly_price_cop: number | null
          plan_code: string | null
        }
        Relationships: []
      }
      plans: {
        Row: {
          code: string | null
          description: string | null
          name: string | null
          standards_count: number | null
        }
        Insert: {
          code?: never
          description?: string | null
          name?: string | null
          standards_count?: number | null
        }
        Update: {
          code?: never
          description?: string | null
          name?: string | null
          standards_count?: number | null
        }
        Relationships: []
      }
      platform_pages: {
        Row: {
          content: Json | null
          description: string | null
          published_at: string | null
          seo: Json | null
          slug: string | null
          title: string | null
        }
        Insert: {
          content?: Json | null
          description?: string | null
          published_at?: string | null
          seo?: Json | null
          slug?: string | null
          title?: string | null
        }
        Update: {
          content?: Json | null
          description?: string | null
          published_at?: string | null
          seo?: Json | null
          slug?: string | null
          title?: string | null
        }
        Relationships: []
      }
      tenant_login: {
        Row: {
          branding: Json | null
          display_name: string | null
          login_message: string | null
          logo_url: string | null
          primary_color: string | null
          slug: string | null
          status: string | null
        }
        Relationships: []
      }
      tenant_pages: {
        Row: {
          branding: Json | null
          city: string | null
          contact: Json | null
          content: Json | null
          department: string | null
          description: string | null
          display_name: string | null
          login_message: string | null
          logo_url: string | null
          primary_color: string | null
          published_at: string | null
          seo: Json | null
          slug: string | null
          social: Json | null
          title: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      unaccent: { Args: { "": string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  sst: {
    Tables: {
      standards_catalog: {
        Row: {
          applicable_to: string[]
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string
          domain: Database["sst"]["Enums"]["std_domain"]
          evidence_types: string[]
          id: string
          severity_default: Database["sst"]["Enums"]["finding_severity"]
          std_set_large: boolean
          std_set_medium: boolean
          std_set_small: boolean
          title: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          applicable_to?: string[]
          code: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description: string
          domain: Database["sst"]["Enums"]["std_domain"]
          evidence_types?: string[]
          id?: string
          severity_default?: Database["sst"]["Enums"]["finding_severity"]
          std_set_large?: boolean
          std_set_medium?: boolean
          std_set_small?: boolean
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          applicable_to?: string[]
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string
          domain?: Database["sst"]["Enums"]["std_domain"]
          evidence_types?: string[]
          id?: string
          severity_default?: Database["sst"]["Enums"]["finding_severity"]
          std_set_large?: boolean
          std_set_medium?: boolean
          std_set_small?: boolean
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      tenant_profiles: {
        Row: {
          applicable_standard_count: number
          computed_at: string
          computed_by: string | null
          created_at: string
          id: string
          rationale: string | null
          risk_level: "I" | "II" | "III" | "IV" | "V"
          standard_set: "small_7" | "medium_21" | "large_60"
          tenant_id: string
          updated_at: string
          worker_count: number
        }
        Insert: {
          applicable_standard_count: number
          computed_at?: string
          computed_by?: string | null
          created_at?: string
          id?: string
          rationale?: string | null
          risk_level: "I" | "II" | "III" | "IV" | "V"
          standard_set: "small_7" | "medium_21" | "large_60"
          tenant_id: string
          updated_at?: string
          worker_count: number
        }
        Update: {
          applicable_standard_count?: number
          computed_at?: string
          computed_by?: string | null
          created_at?: string
          id?: string
          rationale?: string | null
          risk_level?: "I" | "II" | "III" | "IV" | "V"
          standard_set?: "small_7" | "medium_21" | "large_60"
          tenant_id?: string
          updated_at?: string
          worker_count?: number
        }
        Relationships: []
      }
      tenant_standards: {
        Row: {
          created_at: string
          is_applicable: boolean
          source: string
          standard_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          is_applicable?: boolean
          source?: string
          standard_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          is_applicable?: boolean
          source?: string
          standard_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_standards_standard_id_fkey"
            columns: ["standard_id"]
            isOneToOne: false
            referencedRelation: "standards_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      finding_severity: "critico" | "mayor" | "menor" | "observacion"
      std_domain:
        | "planificacion"
        | "organizacion"
        | "seleccion_ingreso"
        | "capacitacion"
        | "comites"
        | "investigacion_ausentismo"
        | "politicas"
        | "planos"
        | "locacion"
        | "practicas_sst"
        | "gestion_contratistas"
        | "psicosocial"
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
  audit: {
    Enums: {},
  },
  billing: {
    Enums: {},
  },
  core: {
    Enums: {},
  },
  hr: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
  sst: {
    Enums: {
      finding_severity: ["critico", "mayor", "menor", "observacion"],
      std_domain: [
        "planificacion",
        "organizacion",
        "seleccion_ingreso",
        "capacitacion",
        "comites",
        "investigacion_ausentismo",
        "politicas",
        "planos",
        "locacion",
        "practicas_sst",
        "gestion_contratistas",
        "psicosocial",
      ],
    },
  },
} as const