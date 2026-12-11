export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      activities: {
        Row: {
          accuracies_m: number[] | null;
          client_id: string;
          created_at: string;
          distance_m: number;
          ended_at: string;
          flags: Database['public']['Enums']['activity_flag'][];
          id: string;
          inbox_dismissed_at: string | null;
          loop_area_m2: number | null;
          motion_on_foot: boolean;
          moving_s: number;
          name: string | null;
          note: string | null;
          owner_id: string;
          point_count: number;
          route: unknown;
          source: Database['public']['Enums']['activity_source'];
          source_app: string | null;
          started_at: string;
          status: Database['public']['Enums']['activity_status'];
          steps: number | null;
          trail: unknown;
          trail_cuts_ms: number[] | null;
          type: Database['public']['Enums']['activity_type'];
        };
        ComputedFields: never;
        Insert: {
          accuracies_m?: number[] | null;
          client_id: string;
          created_at?: string;
          distance_m: number;
          ended_at: string;
          flags?: Database['public']['Enums']['activity_flag'][];
          id?: string;
          inbox_dismissed_at?: string | null;
          loop_area_m2?: number | null;
          motion_on_foot?: boolean;
          moving_s: number;
          name?: string | null;
          note?: string | null;
          owner_id: string;
          point_count: number;
          route?: unknown;
          source?: Database['public']['Enums']['activity_source'];
          source_app?: string | null;
          started_at: string;
          status?: Database['public']['Enums']['activity_status'];
          steps?: number | null;
          trail?: unknown;
          trail_cuts_ms?: number[] | null;
          type: Database['public']['Enums']['activity_type'];
        };
        Update: {
          accuracies_m?: number[] | null;
          client_id?: string;
          created_at?: string;
          distance_m?: number;
          ended_at?: string;
          flags?: Database['public']['Enums']['activity_flag'][];
          id?: string;
          inbox_dismissed_at?: string | null;
          loop_area_m2?: number | null;
          motion_on_foot?: boolean;
          moving_s?: number;
          name?: string | null;
          note?: string | null;
          owner_id?: string;
          point_count?: number;
          route?: unknown;
          source?: Database['public']['Enums']['activity_source'];
          source_app?: string | null;
          started_at?: string;
          status?: Database['public']['Enums']['activity_status'];
          steps?: number | null;
          trail?: unknown;
          trail_cuts_ms?: number[] | null;
          type?: Database['public']['Enums']['activity_type'];
        };
        Relationships: [
          {
            foreignKeyName: 'activities_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      capture_results: {
        Row: {
          activity_id: string;
          covered_m2: number;
          flags: Database['public']['Enums']['activity_flag'][];
          loop_area_m2: number;
          new_m2: number;
          owner_id: string;
          processed_at: string;
          status: Database['public']['Enums']['activity_status'];
          taken_m2: number;
          too_late_m2: number;
        };
        ComputedFields: never;
        Insert: {
          activity_id: string;
          covered_m2?: number;
          flags?: Database['public']['Enums']['activity_flag'][];
          loop_area_m2?: number;
          new_m2?: number;
          owner_id: string;
          processed_at?: string;
          status: Database['public']['Enums']['activity_status'];
          taken_m2?: number;
          too_late_m2?: number;
        };
        Update: {
          activity_id?: string;
          covered_m2?: number;
          flags?: Database['public']['Enums']['activity_flag'][];
          loop_area_m2?: number;
          new_m2?: number;
          owner_id?: string;
          processed_at?: string;
          status?: Database['public']['Enums']['activity_status'];
          taken_m2?: number;
          too_late_m2?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'capture_results_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: true;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'capture_results_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      cells: {
        Row: {
          activity_id: string | null;
          captured_at: string;
          cx: number;
          cy: number;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          activity_id?: string | null;
          captured_at: string;
          cx: number;
          cy: number;
          owner_id: string;
        };
        Update: {
          activity_id?: string | null;
          captured_at?: string;
          cx?: number;
          cy?: number;
          owner_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'cells_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'cells_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      feed_settings: {
        Row: {
          owner_id: string;
          public: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          owner_id: string;
          public?: boolean;
          updated_at?: string;
        };
        Update: {
          owner_id?: string;
          public?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'feed_settings_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      friendships: {
        Row: {
          accepted_at: string | null;
          addressee_id: string;
          created_at: string;
          requester_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          addressee_id: string;
          created_at?: string;
          requester_id: string;
          status?: string;
        };
        Update: {
          accepted_at?: string | null;
          addressee_id?: string;
          created_at?: string;
          requester_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'friendships_addressee_id_fkey';
            columns: ['addressee_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_requester_id_fkey';
            columns: ['requester_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_settings: {
        Row: {
          capture_ready: boolean;
          owner_id: string;
          progress: boolean;
          quiet_hours: boolean;
          territory_taken: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          capture_ready?: boolean;
          owner_id: string;
          progress?: boolean;
          quiet_hours?: boolean;
          territory_taken?: boolean;
          updated_at?: string;
        };
        Update: {
          capture_ready?: boolean;
          owner_id?: string;
          progress?: boolean;
          quiet_hours?: boolean;
          territory_taken?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_settings_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          activity_id: string | null;
          area_m2: number | null;
          badge_id: string | null;
          created_at: string;
          id: number;
          kind: Database['public']['Enums']['notification_kind'];
          level: number | null;
          owner_id: string;
          push_state: string;
          read_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          activity_id?: string | null;
          area_m2?: number | null;
          badge_id?: string | null;
          created_at?: string;
          id?: never;
          kind: Database['public']['Enums']['notification_kind'];
          level?: number | null;
          owner_id: string;
          push_state?: string;
          read_at?: string | null;
        };
        Update: {
          activity_id?: string | null;
          area_m2?: number | null;
          badge_id?: string | null;
          created_at?: string;
          id?: never;
          kind?: Database['public']['Enums']['notification_kind'];
          level?: number | null;
          owner_id?: string;
          push_state?: string;
          read_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      privacy_zones: {
        Row: {
          center: unknown;
          created_at: string;
          id: string;
          label: string | null;
          lat: number;
          lng: number;
          owner_id: string;
          radius_m: number;
        };
        ComputedFields: never;
        Insert: {
          center?: never;
          created_at?: string;
          id?: string;
          label?: string | null;
          lat: number;
          lng: number;
          owner_id: string;
          radius_m: number;
        };
        Update: {
          center?: never;
          created_at?: string;
          id?: string;
          label?: string | null;
          lat?: number;
          lng?: number;
          owner_id?: string;
          radius_m?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'privacy_zones_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
        };
        Relationships: [];
      };
      push_tokens: {
        Row: {
          owner_id: string;
          platform: string;
          token: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          owner_id: string;
          platform: string;
          token: string;
          updated_at?: string;
        };
        Update: {
          owner_id?: string;
          platform?: string;
          token?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_tokens_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      routes: {
        Row: {
          activity_type: Database['public']['Enums']['activity_type'];
          created_at: string;
          distance_m: number;
          id: string;
          loop_closed: boolean;
          name: string;
          owner_id: string;
          path: unknown;
          snapped: boolean;
        };
        ComputedFields: never;
        Insert: {
          activity_type: Database['public']['Enums']['activity_type'];
          created_at?: string;
          distance_m: number;
          id?: string;
          loop_closed: boolean;
          name: string;
          owner_id: string;
          path: unknown;
          snapped: boolean;
        };
        Update: {
          activity_type?: Database['public']['Enums']['activity_type'];
          created_at?: string;
          distance_m?: number;
          id?: string;
          loop_closed?: boolean;
          name?: string;
          owner_id?: string;
          path?: unknown;
          snapped?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'routes_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_friend: { Args: { p_requester: string }; Returns: boolean };
      add_privacy_zone: {
        Args: { label?: string; lat: number; lng: number; radius_m: number };
        Returns: string;
      };
      app_min_version: {
        Args: { platform: string };
        Returns: {
          min_version: string;
          store_url: string;
        }[];
      };
      competitions: {
        Args: Record<PropertyKey, never>;
        Returns: {
          ends_at: string;
          kind: string;
          leader_area_m2: number;
          leader_name: string;
          my_area_m2: number;
          my_rank: number;
          name_en: string;
          name_ur: string;
          players: number;
          region_id: string;
          starts_at: string;
        }[];
      };
      delete_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      dismiss_inbox: { Args: { activity_ids?: string[] }; Returns: number };
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json };
      feed: {
        Args: { p_offset?: number; p_period: string; p_query?: string; p_scope: string };
        Returns: {
          activity_name: string;
          activity_type: Database['public']['Enums']['activity_type'];
          avatar_path: string;
          claimed_m2: number;
          display_name: string;
          distance_m: number;
          ended_on: string;
          entry_key: string;
          is_friend: boolean;
          is_me: boolean;
          moving_s: number;
        }[];
      };
      import_apps: {
        Args: Record<PropertyKey, never>;
        Returns: {
          app_id: string;
          name: string;
          source: Database['public']['Enums']['activity_source'];
        }[];
      };
      leaderboard: {
        Args: { p_board: string; p_region?: string; p_scope: string };
        Returns: {
          area_m2: number;
          avatar_path: string;
          display_name: string;
          is_me: boolean;
          place: number;
          rank: number;
        }[];
      };
      leaderboard_regions: {
        Args: { p_board: string };
        Returns: {
          area_m2: number;
          kind: string;
          name_en: string;
          name_ur: string;
          parent_id: string;
          players: number;
          rank: number;
          region_id: string;
        }[];
      };
      mark_notifications_read: { Args: { ids: number[] }; Returns: number };
      my_activities: {
        Args: {
          activity_type?: Database['public']['Enums']['activity_type'];
          before_id?: string;
          before_started_at?: string;
          page_size?: number;
          search?: string;
          started_before?: string;
          started_from?: string;
        };
        Returns: {
          distance_m: number;
          ended_at: string;
          flags: Database['public']['Enums']['activity_flag'][];
          id: string;
          moving_s: number;
          name: string;
          new_m2: number;
          started_at: string;
          status: Database['public']['Enums']['activity_status'];
          taken_m2: number;
          type: Database['public']['Enums']['activity_type'];
        }[];
      };
      my_activity: {
        Args: { activity_id: string };
        Returns: {
          covered_m2: number;
          distance_m: number;
          ended_at: string;
          flags: Database['public']['Enums']['activity_flag'][];
          id: string;
          loop_area_m2: number;
          moving_s: number;
          name: string;
          new_m2: number;
          note: string;
          started_at: string;
          status: Database['public']['Enums']['activity_status'];
          steps: number;
          taken_m2: number;
          too_late_m2: number;
          trail: Json;
          type: Database['public']['Enums']['activity_type'];
        }[];
      };
      my_badges: {
        Args: Record<PropertyKey, never>;
        Returns: {
          badge_id: string;
          earned: boolean;
          goal: number;
          progress: number;
          times: number;
        }[];
      };
      my_cells_near: {
        Args: { p_lat: number; p_lng: number; p_radius_m: number };
        Returns: {
          cx: number[];
          cy: number[];
        }[];
      };
      my_friend_code: { Args: Record<PropertyKey, never>; Returns: string };
      my_friends: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          display_name: string;
          player_id: string;
          since: string;
          state: string;
        }[];
      };
      my_inbox: {
        Args: Record<PropertyKey, never>;
        Returns: {
          distance_m: number;
          flags: Database['public']['Enums']['activity_flag'][];
          id: string;
          moving_s: number;
          name: string;
          reason: Database['public']['Enums']['inbox_reason'];
          started_at: string;
          type: Database['public']['Enums']['activity_type'];
        }[];
      };
      my_notifications: {
        Args: { before_id?: number; max_rows?: number };
        Returns: {
          activity_id: string;
          actor_name: string;
          area_m2: number;
          badge_id: string;
          created_at: string;
          id: number;
          kind: Database['public']['Enums']['notification_kind'];
          level: number;
          read: boolean;
        }[];
      };
      my_progress: {
        Args: Record<PropertyKey, never>;
        Returns: {
          area_held_m2: number;
          best_area_held_m2: number;
          best_claim_m2: number;
          best_loop_m2: number;
          first_loop_done: boolean;
          level: number;
          level_xp: number;
          next_level_xp: number;
          planned_route_done: boolean;
          privacy_zone_done: boolean;
          profile_picture_done: boolean;
          streak_bonus_pct: number;
          streak_days: number;
          xp: number;
        }[];
      };
      my_rivals: {
        Args: Record<PropertyKey, never>;
        Returns: {
          area_m2: number;
          direction: string;
          display_name: string;
        }[];
      };
      my_routes: {
        Args: Record<PropertyKey, never>;
        Returns: {
          activity_type: Database['public']['Enums']['activity_type'];
          created_at: string;
          distance_m: number;
          id: string;
          loop_closed: boolean;
          name: string;
          path: Json;
          snapped: boolean;
        }[];
      };
      my_skins: {
        Args: Record<PropertyKey, never>;
        Returns: {
          badge_id: string;
          selected: boolean;
          skin_id: string;
          unlocked: boolean;
        }[];
      };
      my_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          activity_count: number;
          area_held_m2: number;
          distance_m: number;
          steps: number;
        }[];
      };
      project_route_capture: {
        Args: { activity_type?: Database['public']['Enums']['activity_type']; path: Json };
        Returns: {
          covered_m2: number;
          distance_m: number;
          loop_area_m2: number;
          loop_closed: boolean;
          mine_m2: number;
          new_m2: number;
          taken_m2: number;
        }[];
      };
      register_push_token: { Args: { platform: string; token: string }; Returns: undefined };
      rename_activity: { Args: { activity_id: string; new_name: string }; Returns: string };
      rename_route: { Args: { new_name: string; route_id: string }; Returns: string };
      request_friend: { Args: { p_code: string }; Returns: string };
      save_route: {
        Args: {
          activity_type: Database['public']['Enums']['activity_type'];
          name: string;
          path: Json;
          snapped: boolean;
        };
        Returns: string;
      };
      set_feed_public: { Args: { p_public: boolean }; Returns: undefined };
      set_notification_settings: {
        Args: { capture_ready: boolean; progress: boolean; territory_taken: boolean };
        Returns: undefined;
      };
      set_quiet_hours: { Args: { enabled: boolean }; Returns: undefined };
      set_territory_skin: { Args: { p_skin: string }; Returns: boolean };
      territories_in_view: {
        Args: { east: number; north: number; south: number; west: number; zoom: number };
        Returns: {
          display_name: string;
          geojson: Json;
          is_mine: boolean;
          skin: string;
          total_area_m2: number;
        }[];
      };
      unread_notifications: { Args: Record<PropertyKey, never>; Returns: number };
      unregister_push_token: { Args: { token: string }; Returns: undefined };
      upload_activity: {
        Args: {
          activity_type: Database['public']['Enums']['activity_type'];
          app_platform?: string;
          app_version?: string;
          client_id: string;
          ended_at_ms: number;
          motion?: Json;
          name?: string;
          note?: string;
          points: Json;
          source?: Database['public']['Enums']['activity_source'];
          source_app?: string;
          started_at_ms: number;
          steps?: number;
        };
        Returns: {
          distance_m: number;
          id: string;
          status: Database['public']['Enums']['activity_status'];
        }[];
      };
    };
    Enums: {
      activity_flag:
        'mock_location' | 'vehicle_speed' | 'impossible_acceleration' | 'phone_vehicle';
      activity_source: 'phone' | 'health_connect' | 'healthkit';
      activity_status: 'pending' | 'processing' | 'done' | 'rejected' | 'failed';
      activity_type: 'walk' | 'run' | 'hybrid' | 'cycle';
      inbox_reason: 'capture_failed' | 'flagged' | 'privacy_zones' | 'too_short' | 'too_late';
      notification_kind: 'territory_taken' | 'capture_ready' | 'badge_earned' | 'level_up';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      activity_flag: ['mock_location', 'vehicle_speed', 'impossible_acceleration', 'phone_vehicle'],
      activity_source: ['phone', 'health_connect', 'healthkit'],
      activity_status: ['pending', 'processing', 'done', 'rejected', 'failed'],
      activity_type: ['walk', 'run', 'hybrid', 'cycle'],
      inbox_reason: ['capture_failed', 'flagged', 'privacy_zones', 'too_short', 'too_late'],
      notification_kind: ['territory_taken', 'capture_ready', 'badge_earned', 'level_up'],
    },
  },
} as const;
