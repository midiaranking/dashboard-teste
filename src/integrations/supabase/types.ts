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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      articles: {
        Row: {
          ai_content_html: string | null
          ai_image_url: string | null
          ai_model: string | null
          ai_provider: string | null
          ai_rewritten_at: string | null
          ai_subtitle: string | null
          ai_title: string | null
          category: string | null
          collected_at: string
          collection_status: string
          content_html: string | null
          country: string | null
          feed_id: string | null
          feed_name: string | null
          final_image_url: string | null
          id: string
          image_source: string | null
          image_url: string | null
          lang: string | null
          original_category: string | null
          original_description: string | null
          original_image_url: string | null
          original_text: string | null
          original_title: string | null
          pub_date: string | null
          pub_mode: string | null
          publish_status: string
          published_at: string | null
          source_domain: string | null
          source_url: string
          status: string | null
          subtitle: string | null
          title: string | null
          topic: string | null
          word_count: number | null
        }
        Insert: {
          ai_content_html?: string | null
          ai_image_url?: string | null
          ai_model?: string | null
          ai_provider?: string | null
          ai_rewritten_at?: string | null
          ai_subtitle?: string | null
          ai_title?: string | null
          category?: string | null
          collected_at?: string
          collection_status?: string
          content_html?: string | null
          country?: string | null
          feed_id?: string | null
          feed_name?: string | null
          final_image_url?: string | null
          id?: string
          image_source?: string | null
          image_url?: string | null
          lang?: string | null
          original_category?: string | null
          original_description?: string | null
          original_image_url?: string | null
          original_text?: string | null
          original_title?: string | null
          pub_date?: string | null
          pub_mode?: string | null
          publish_status?: string
          published_at?: string | null
          source_domain?: string | null
          source_url: string
          status?: string | null
          subtitle?: string | null
          title?: string | null
          topic?: string | null
          word_count?: number | null
        }
        Update: {
          ai_content_html?: string | null
          ai_image_url?: string | null
          ai_model?: string | null
          ai_provider?: string | null
          ai_rewritten_at?: string | null
          ai_subtitle?: string | null
          ai_title?: string | null
          category?: string | null
          collected_at?: string
          collection_status?: string
          content_html?: string | null
          country?: string | null
          feed_id?: string | null
          feed_name?: string | null
          final_image_url?: string | null
          id?: string
          image_source?: string | null
          image_url?: string | null
          lang?: string | null
          original_category?: string | null
          original_description?: string | null
          original_image_url?: string | null
          original_text?: string | null
          original_title?: string | null
          pub_date?: string | null
          pub_mode?: string | null
          publish_status?: string
          published_at?: string | null
          source_domain?: string | null
          source_url?: string
          status?: string | null
          subtitle?: string | null
          title?: string | null
          topic?: string | null
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "articles_feed_id_fkey"
            columns: ["feed_id"]
            isOneToOne: false
            referencedRelation: "feeds"
            referencedColumns: ["id"]
          },
        ]
      }
      automacoes: {
        Row: {
          created_at: string
          details: Json | null
          executed_at: string | null
          id: string
          news_id: string | null
          portal_id: string | null
          status: string
          type: string
        }
        Insert: {
          created_at?: string
          details?: Json | null
          executed_at?: string | null
          id?: string
          news_id?: string | null
          portal_id?: string | null
          status?: string
          type?: string
        }
        Update: {
          created_at?: string
          details?: Json | null
          executed_at?: string | null
          id?: string
          news_id?: string | null
          portal_id?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "automacoes_news_id_fkey"
            columns: ["news_id"]
            isOneToOne: false
            referencedRelation: "news"
            referencedColumns: ["id"]
          },
        ]
      }
      blogs: {
        Row: {
          created_at: string
          id: string
          logo_url: string | null
          menu_items: Json | null
          name: string
          portal_id: string | null
          primary_color: string | null
          secondary_color: string | null
          status: string
          subdomain: string | null
          template: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          logo_url?: string | null
          menu_items?: Json | null
          name: string
          portal_id?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          status?: string
          subdomain?: string | null
          template?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          logo_url?: string | null
          menu_items?: Json | null
          name?: string
          portal_id?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          status?: string
          subdomain?: string | null
          template?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          id: string
          name: string
          read_percent: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          read_percent?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          read_percent?: number | null
        }
        Relationships: []
      }
      collection_logs: {
        Row: {
          article_id: string | null
          created_at: string
          event: string
          feed_id: string | null
          feed_name: string | null
          id: string
          message: string | null
          metadata: Json | null
        }
        Insert: {
          article_id?: string | null
          created_at?: string
          event: string
          feed_id?: string | null
          feed_name?: string | null
          id?: string
          message?: string | null
          metadata?: Json | null
        }
        Update: {
          article_id?: string | null
          created_at?: string
          event?: string
          feed_id?: string | null
          feed_name?: string | null
          id?: string
          message?: string | null
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "collection_logs_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_logs_feed_id_fkey"
            columns: ["feed_id"]
            isOneToOne: false
            referencedRelation: "feeds"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracoes: {
        Row: {
          created_at: string
          id: string
          key: string
          portal_id: string | null
          updated_at: string
          value: Json | null
        }
        Insert: {
          created_at?: string
          id?: string
          key: string
          portal_id?: string | null
          updated_at?: string
          value?: Json | null
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          portal_id?: string | null
          updated_at?: string
          value?: Json | null
        }
        Relationships: []
      }
      cron_logs: {
        Row: {
          articles_generated: number
          articles_published: number
          created_at: string
          details: Json | null
          duration_ms: number | null
          errors: number
          feeds_processed: number
          id: string
          status: string
        }
        Insert: {
          articles_generated?: number
          articles_published?: number
          created_at?: string
          details?: Json | null
          duration_ms?: number | null
          errors?: number
          feeds_processed?: number
          id?: string
          status?: string
        }
        Update: {
          articles_generated?: number
          articles_published?: number
          created_at?: string
          details?: Json | null
          duration_ms?: number | null
          errors?: number
          feeds_processed?: number
          id?: string
          status?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          created_at: string
          description: string | null
          event_date: string
          event_type: string | null
          id: string
          location: string | null
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          event_date: string
          event_type?: string | null
          id?: string
          location?: string | null
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          event_date?: string
          event_type?: string | null
          id?: string
          location?: string | null
          title?: string
        }
        Relationships: []
      }
      feeds: {
        Row: {
          active: boolean
          active_from: string
          active_to: string
          ai_model: string
          ai_provider: string
          auto_publish: boolean
          category: string
          category_filter: string
          country: string
          created_at: string
          custom_prompt: string | null
          id: string
          img_mode: string
          interval_minutes: number
          items_per_run: number
          lang: string
          last_run_at: string | null
          max_age_hours: number
          name: string
          next_run_at: string | null
          portal_ids: string[]
          post_status: string
          pub_mode: string
          source_brand: string
          source_type: string
          style: string
          topic: string
          updated_at: string
          url: string
          use_custom_prompt: boolean | null
        }
        Insert: {
          active?: boolean
          active_from?: string
          active_to?: string
          ai_model?: string
          ai_provider?: string
          auto_publish?: boolean
          category?: string
          category_filter?: string
          country?: string
          created_at?: string
          custom_prompt?: string | null
          id?: string
          img_mode?: string
          interval_minutes?: number
          items_per_run?: number
          lang?: string
          last_run_at?: string | null
          max_age_hours?: number
          name: string
          next_run_at?: string | null
          portal_ids?: string[]
          post_status?: string
          pub_mode?: string
          source_brand?: string
          source_type?: string
          style?: string
          topic?: string
          updated_at?: string
          url: string
          use_custom_prompt?: boolean | null
        }
        Update: {
          active?: boolean
          active_from?: string
          active_to?: string
          ai_model?: string
          ai_provider?: string
          auto_publish?: boolean
          category?: string
          category_filter?: string
          country?: string
          created_at?: string
          custom_prompt?: string | null
          id?: string
          img_mode?: string
          interval_minutes?: number
          items_per_run?: number
          lang?: string
          last_run_at?: string | null
          max_age_hours?: number
          name?: string
          next_run_at?: string | null
          portal_ids?: string[]
          post_status?: string
          pub_mode?: string
          source_brand?: string
          source_type?: string
          style?: string
          topic?: string
          updated_at?: string
          url?: string
          use_custom_prompt?: boolean | null
        }
        Relationships: []
      }
      feeds_rss: {
        Row: {
          ai_model: string | null
          ai_provider: string | null
          articles_generated: number | null
          auto_generate_image: boolean
          auto_publish: boolean
          category: string
          created_at: string
          days_of_week: Json | null
          id: string
          idioma: string | null
          interval: string
          is_active: boolean
          items_per_run: number | null
          keyword: string | null
          last_fetched_at: string | null
          mode: string
          name: string
          pais: string | null
          portal_id: string | null
          post_status: string | null
          rewrite_mode: string
          source_brand: string | null
          source_type: string
          updated_at: string
          url: string
        }
        Insert: {
          ai_model?: string | null
          ai_provider?: string | null
          articles_generated?: number | null
          auto_generate_image?: boolean
          auto_publish?: boolean
          category?: string
          created_at?: string
          days_of_week?: Json | null
          id?: string
          idioma?: string | null
          interval?: string
          is_active?: boolean
          items_per_run?: number | null
          keyword?: string | null
          last_fetched_at?: string | null
          mode?: string
          name: string
          pais?: string | null
          portal_id?: string | null
          post_status?: string | null
          rewrite_mode?: string
          source_brand?: string | null
          source_type?: string
          updated_at?: string
          url: string
        }
        Update: {
          ai_model?: string | null
          ai_provider?: string | null
          articles_generated?: number | null
          auto_generate_image?: boolean
          auto_publish?: boolean
          category?: string
          created_at?: string
          days_of_week?: Json | null
          id?: string
          idioma?: string | null
          interval?: string
          is_active?: boolean
          items_per_run?: number | null
          keyword?: string | null
          last_fetched_at?: string | null
          mode?: string
          name?: string
          pais?: string | null
          portal_id?: string | null
          post_status?: string | null
          rewrite_mode?: string
          source_brand?: string | null
          source_type?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      imagens_geradas: {
        Row: {
          created_at: string
          format: string | null
          id: string
          image_url: string | null
          news_id: string | null
          prompt: string
          status: string
          style: string | null
        }
        Insert: {
          created_at?: string
          format?: string | null
          id?: string
          image_url?: string | null
          news_id?: string | null
          prompt: string
          status?: string
          style?: string | null
        }
        Update: {
          created_at?: string
          format?: string | null
          id?: string
          image_url?: string | null
          news_id?: string | null
          prompt?: string
          status?: string
          style?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "imagens_geradas_news_id_fkey"
            columns: ["news_id"]
            isOneToOne: false
            referencedRelation: "news"
            referencedColumns: ["id"]
          },
        ]
      }
      metrics: {
        Row: {
          active_users: number | null
          created_at: string
          date: string
          id: string
          news_published: number | null
          total_portals: number | null
          total_reach: number | null
        }
        Insert: {
          active_users?: number | null
          created_at?: string
          date?: string
          id?: string
          news_published?: number | null
          total_portals?: number | null
          total_reach?: number | null
        }
        Update: {
          active_users?: number | null
          created_at?: string
          date?: string
          id?: string
          news_published?: number | null
          total_portals?: number | null
          total_reach?: number | null
        }
        Relationships: []
      }
      news: {
        Row: {
          category: string
          content: string | null
          created_at: string
          feed_id: string | null
          id: string
          image_status: string
          image_url: string | null
          original_content: string | null
          pipeline_error: string | null
          pipeline_stage: string
          portal_id: string | null
          publish_status: string
          published_at: string
          rewrite_model: string | null
          rewrite_status: string | null
          source_url: string | null
          subtitle: string | null
          tags: Json | null
          title: string
          trend: number | null
          updated_at: string
          views: number | null
          wp_post_id: string | null
          wp_post_url: string | null
        }
        Insert: {
          category: string
          content?: string | null
          created_at?: string
          feed_id?: string | null
          id?: string
          image_status?: string
          image_url?: string | null
          original_content?: string | null
          pipeline_error?: string | null
          pipeline_stage?: string
          portal_id?: string | null
          publish_status?: string
          published_at?: string
          rewrite_model?: string | null
          rewrite_status?: string | null
          source_url?: string | null
          subtitle?: string | null
          tags?: Json | null
          title: string
          trend?: number | null
          updated_at?: string
          views?: number | null
          wp_post_id?: string | null
          wp_post_url?: string | null
        }
        Update: {
          category?: string
          content?: string | null
          created_at?: string
          feed_id?: string | null
          id?: string
          image_status?: string
          image_url?: string | null
          original_content?: string | null
          pipeline_error?: string | null
          pipeline_stage?: string
          portal_id?: string | null
          publish_status?: string
          published_at?: string
          rewrite_model?: string | null
          rewrite_status?: string | null
          source_url?: string | null
          subtitle?: string | null
          tags?: Json | null
          title?: string
          trend?: number | null
          updated_at?: string
          views?: number | null
          wp_post_id?: string | null
          wp_post_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "news_feed_id_fkey"
            columns: ["feed_id"]
            isOneToOne: false
            referencedRelation: "feeds_rss"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_states: {
        Row: {
          code_verifier: string | null
          created_at: string
          data: Json | null
          expires_at: string
          network: string
          portal_id: string
          redirect_to: string | null
          state: string
        }
        Insert: {
          code_verifier?: string | null
          created_at?: string
          data?: Json | null
          expires_at?: string
          network: string
          portal_id: string
          redirect_to?: string | null
          state: string
        }
        Update: {
          code_verifier?: string | null
          created_at?: string
          data?: Json | null
          expires_at?: string
          network?: string
          portal_id?: string
          redirect_to?: string | null
          state?: string
        }
        Relationships: []
      }
      platform_users: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          id: string
          is_active: boolean | null
          last_active_at: string | null
          name: string
          portal_id: string | null
          role: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          id?: string
          is_active?: boolean | null
          last_active_at?: string | null
          name: string
          portal_id?: string | null
          role?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean | null
          last_active_at?: string | null
          name?: string
          portal_id?: string | null
          role?: string | null
        }
        Relationships: []
      }
      portals: {
        Row: {
          active: boolean | null
          apify_instagram_url: string | null
          apify_tiktok_url: string | null
          buffer_api_key: string | null
          buffer_channel_instagram: string | null
          buffer_channel_tiktok: string | null
          category: string | null
          color: string | null
          created_at: string | null
          description: string | null
          id: string
          integration_status: Json | null
          logo_url: string | null
          meta_app_id: string | null
          meta_app_secret: string | null
          name: string
          primary_color: string | null
          reach: number | null
          secondary_color: string | null
          social_template: string | null
          status: string | null
          type: string | null
          updated_at: string | null
          url: string
          wp_app_password: string | null
          wp_url: string | null
          wp_user: string | null
        }
        Insert: {
          active?: boolean | null
          apify_instagram_url?: string | null
          apify_tiktok_url?: string | null
          buffer_api_key?: string | null
          buffer_channel_instagram?: string | null
          buffer_channel_tiktok?: string | null
          category?: string | null
          color?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          integration_status?: Json | null
          logo_url?: string | null
          meta_app_id?: string | null
          meta_app_secret?: string | null
          name: string
          primary_color?: string | null
          reach?: number | null
          secondary_color?: string | null
          social_template?: string | null
          status?: string | null
          type?: string | null
          updated_at?: string | null
          url: string
          wp_app_password?: string | null
          wp_url?: string | null
          wp_user?: string | null
        }
        Update: {
          active?: boolean | null
          apify_instagram_url?: string | null
          apify_tiktok_url?: string | null
          buffer_api_key?: string | null
          buffer_channel_instagram?: string | null
          buffer_channel_tiktok?: string | null
          category?: string | null
          color?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          integration_status?: Json | null
          logo_url?: string | null
          meta_app_id?: string | null
          meta_app_secret?: string | null
          name?: string
          primary_color?: string | null
          reach?: number | null
          secondary_color?: string | null
          social_template?: string | null
          status?: string | null
          type?: string | null
          updated_at?: string | null
          url?: string
          wp_app_password?: string | null
          wp_url?: string | null
          wp_user?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          id: string
          name: string
          permissions: Json | null
          portal_id: string | null
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          id?: string
          name?: string
          permissions?: Json | null
          portal_id?: string | null
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          id?: string
          name?: string
          permissions?: Json | null
          portal_id?: string | null
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      publications: {
        Row: {
          ai_model: string | null
          ai_provider: string | null
          article_id: string
          category: string | null
          content_html: string | null
          created_at: string
          error: string | null
          id: string
          image_url: string | null
          portal_id: string
          portal_name: string | null
          post_status: string | null
          published_at: string | null
          scheduled_at: string | null
          status: string
          subtitle: string | null
          title: string | null
        }
        Insert: {
          ai_model?: string | null
          ai_provider?: string | null
          article_id: string
          category?: string | null
          content_html?: string | null
          created_at?: string
          error?: string | null
          id?: string
          image_url?: string | null
          portal_id: string
          portal_name?: string | null
          post_status?: string | null
          published_at?: string | null
          scheduled_at?: string | null
          status?: string
          subtitle?: string | null
          title?: string | null
        }
        Update: {
          ai_model?: string | null
          ai_provider?: string | null
          article_id?: string
          category?: string | null
          content_html?: string | null
          created_at?: string
          error?: string | null
          id?: string
          image_url?: string | null
          portal_id?: string
          portal_name?: string | null
          post_status?: string | null
          published_at?: string | null
          scheduled_at?: string | null
          status?: string
          subtitle?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "publications_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publications_portal_id_fkey"
            columns: ["portal_id"]
            isOneToOne: false
            referencedRelation: "portals"
            referencedColumns: ["id"]
          },
        ]
      }
      reach_data: {
        Row: {
          created_at: string
          date: string
          day_name: string
          id: string
          portal_id: string | null
          reach_value: number | null
        }
        Insert: {
          created_at?: string
          date?: string
          day_name: string
          id?: string
          portal_id?: string | null
          reach_value?: number | null
        }
        Update: {
          created_at?: string
          date?: string
          day_name?: string
          id?: string
          portal_id?: string | null
          reach_value?: number | null
        }
        Relationships: []
      }
      scheduled_videos: {
        Row: {
          buffer_post_id: string | null
          caption: string | null
          created_at: string | null
          creator: string | null
          download_started_at: string | null
          error_message: string | null
          id: string
          metadata: Json | null
          portal_id: string | null
          queued_at: string | null
          scheduled_at: string | null
          sent_at: string | null
          status: string | null
          targets: Json | null
          title: string | null
          url: string | null
          video_feed_id: string | null
        }
        Insert: {
          buffer_post_id?: string | null
          caption?: string | null
          created_at?: string | null
          creator?: string | null
          download_started_at?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json | null
          portal_id?: string | null
          queued_at?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          status?: string | null
          targets?: Json | null
          title?: string | null
          url?: string | null
          video_feed_id?: string | null
        }
        Update: {
          buffer_post_id?: string | null
          caption?: string | null
          created_at?: string | null
          creator?: string | null
          download_started_at?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json | null
          portal_id?: string | null
          queued_at?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          status?: string | null
          targets?: Json | null
          title?: string | null
          url?: string | null
          video_feed_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_videos_portal_id_fkey"
            columns: ["portal_id"]
            isOneToOne: false
            referencedRelation: "portals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_videos_video_feed_id_fkey"
            columns: ["video_feed_id"]
            isOneToOne: false
            referencedRelation: "video_feeds"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value?: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      social_accounts: {
        Row: {
          avatar: string | null
          can_post: boolean | null
          category: string | null
          created_at: string
          data: Json | null
          description: string | null
          id: string
          link: string | null
          module: string
          name: string
          pid: string
          portal_id: string
          reconnect_url: string | null
          refresh_token: string | null
          social_network: string
          status: number | null
          tmp: string | null
          token: string
          token_expires_at: string | null
          updated_at: string
          username: string | null
        }
        Insert: {
          avatar?: string | null
          can_post?: boolean | null
          category?: string | null
          created_at?: string
          data?: Json | null
          description?: string | null
          id?: string
          link?: string | null
          module: string
          name: string
          pid: string
          portal_id: string
          reconnect_url?: string | null
          refresh_token?: string | null
          social_network: string
          status?: number | null
          tmp?: string | null
          token: string
          token_expires_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar?: string | null
          can_post?: boolean | null
          category?: string | null
          created_at?: string
          data?: Json | null
          description?: string | null
          id?: string
          link?: string | null
          module?: string
          name?: string
          pid?: string
          portal_id?: string
          reconnect_url?: string | null
          refresh_token?: string | null
          social_network?: string
          status?: number | null
          tmp?: string | null
          token?: string
          token_expires_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      social_post_stats: {
        Row: {
          account_id: string | null
          created_at: string
          id: string
          message: string | null
          module: string | null
          portal_id: string | null
          post_id: string | null
          post_social_id: string | null
          social_network: string | null
          status: number | null
          type: string | null
        }
        Insert: {
          account_id?: string | null
          created_at?: string
          id?: string
          message?: string | null
          module?: string | null
          portal_id?: string | null
          post_id?: string | null
          post_social_id?: string | null
          social_network?: string | null
          status?: number | null
          type?: string | null
        }
        Update: {
          account_id?: string | null
          created_at?: string
          id?: string
          message?: string | null
          module?: string | null
          portal_id?: string | null
          post_id?: string | null
          post_social_id?: string | null
          social_network?: string | null
          status?: number | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_post_stats_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_post_stats_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          account_id: string
          campaign: string | null
          created_at: string
          data: Json
          id: string
          id_secure: string
          labels: Json | null
          module: string
          news_id: string | null
          portal_id: string
          repost_frequency: number | null
          repost_until: string | null
          result: Json | null
          scheduled_at: string
          social_network: string
          status: number | null
          type: string
          updated_at: string
        }
        Insert: {
          account_id: string
          campaign?: string | null
          created_at?: string
          data?: Json
          id?: string
          id_secure?: string
          labels?: Json | null
          module: string
          news_id?: string | null
          portal_id: string
          repost_frequency?: number | null
          repost_until?: string | null
          result?: Json | null
          scheduled_at?: string
          social_network: string
          status?: number | null
          type?: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          campaign?: string | null
          created_at?: string
          data?: Json
          id?: string
          id_secure?: string
          labels?: Json | null
          module?: string
          news_id?: string | null
          portal_id?: string
          repost_frequency?: number | null
          repost_until?: string | null
          result?: Json | null
          scheduled_at?: string
          social_network?: string
          status?: number | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_news_id_fkey"
            columns: ["news_id"]
            isOneToOne: false
            referencedRelation: "news"
            referencedColumns: ["id"]
          },
        ]
      }
      video_collection_logs: {
        Row: {
          created_at: string
          event: string
          feed_name: string | null
          id: string
          message: string | null
          metadata: Json | null
          scheduled_video_id: string | null
          video_feed_id: string | null
        }
        Insert: {
          created_at?: string
          event: string
          feed_name?: string | null
          id?: string
          message?: string | null
          metadata?: Json | null
          scheduled_video_id?: string | null
          video_feed_id?: string | null
        }
        Update: {
          created_at?: string
          event?: string
          feed_name?: string | null
          id?: string
          message?: string | null
          metadata?: Json | null
          scheduled_video_id?: string | null
          video_feed_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_collection_logs_video_feed_id_fkey"
            columns: ["video_feed_id"]
            isOneToOne: false
            referencedRelation: "video_feeds"
            referencedColumns: ["id"]
          },
        ]
      }
      video_feeds: {
        Row: {
          active: boolean
          active_from: string
          active_to: string
          auto_publish: boolean
          caption_credits: string | null
          caption_cta: string | null
          caption_hashtags: string | null
          caption_prompt: string | null
          created_at: string
          filter_min_likes: number | null
          filter_min_views: number | null
          filter_top_n: number | null
          id: string
          interval_minutes: number
          items_per_run: number
          last_run_at: string | null
          max_age_hours: number
          name: string
          next_run_at: string | null
          platform: string
          portal_ids: string[]
          source_type: string
          source_value: string
          targets: string[]
          updated_at: string
        }
        Insert: {
          active?: boolean
          active_from?: string
          active_to?: string
          auto_publish?: boolean
          caption_credits?: string | null
          caption_cta?: string | null
          caption_hashtags?: string | null
          caption_prompt?: string | null
          created_at?: string
          filter_min_likes?: number | null
          filter_min_views?: number | null
          filter_top_n?: number | null
          id?: string
          interval_minutes?: number
          items_per_run?: number
          last_run_at?: string | null
          max_age_hours?: number
          name: string
          next_run_at?: string | null
          platform?: string
          portal_ids?: string[]
          source_type?: string
          source_value?: string
          targets?: string[]
          updated_at?: string
        }
        Update: {
          active?: boolean
          active_from?: string
          active_to?: string
          auto_publish?: boolean
          caption_credits?: string | null
          caption_cta?: string | null
          caption_hashtags?: string | null
          caption_prompt?: string | null
          created_at?: string
          filter_min_likes?: number | null
          filter_min_views?: number | null
          filter_top_n?: number | null
          id?: string
          interval_minutes?: number
          items_per_run?: number
          last_run_at?: string | null
          max_age_hours?: number
          name?: string
          next_run_at?: string | null
          platform?: string
          portal_ids?: string[]
          source_type?: string
          source_value?: string
          targets?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      videos_social: {
        Row: {
          caption: string | null
          channels: Json | null
          created_at: string
          id: string
          original_url: string
          portal_id: string | null
          scheduled_at: string | null
          status: string
          video_url: string | null
        }
        Insert: {
          caption?: string | null
          channels?: Json | null
          created_at?: string
          id?: string
          original_url: string
          portal_id?: string | null
          scheduled_at?: string | null
          status?: string
          video_url?: string | null
        }
        Update: {
          caption?: string | null
          channels?: Json | null
          created_at?: string
          id?: string
          original_url?: string
          portal_id?: string | null
          scheduled_at?: string | null
          status?: string
          video_url?: string | null
        }
        Relationships: []
      }
      wp_stats_cache: {
        Row: {
          error: string | null
          estimated_online: number
          estimated_reach: number
          payload: Json
          portal_id: string
          refreshed_at: string
        }
        Insert: {
          error?: string | null
          estimated_online?: number
          estimated_reach?: number
          payload?: Json
          portal_id: string
          refreshed_at?: string
        }
        Update: {
          error?: string | null
          estimated_online?: number
          estimated_reach?: number
          payload?: Json
          portal_id?: string
          refreshed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wp_stats_cache_portal_id_fkey"
            columns: ["portal_id"]
            isOneToOne: true
            referencedRelation: "portals"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_next_video_for_download: {
        Args: { p_video_id?: string }
        Returns: {
          buffer_post_id: string | null
          caption: string | null
          created_at: string | null
          creator: string | null
          download_started_at: string | null
          error_message: string | null
          id: string
          metadata: Json | null
          portal_id: string | null
          queued_at: string | null
          scheduled_at: string | null
          sent_at: string | null
          status: string | null
          targets: Json | null
          title: string | null
          url: string | null
          video_feed_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "scheduled_videos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_video_collect_cron_schedule: { Args: never; Returns: string }
      set_video_collect_cron_interval: {
        Args: { p_minutes: number }
        Returns: string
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
