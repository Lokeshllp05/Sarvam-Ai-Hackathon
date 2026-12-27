export type ContactStatus = "active" | "paused" | "do_not_contact";
export type InteractionType = "call" | "voice_note" | "message" | "in_person";

export type SupportedLanguage =
  | "en-IN"
  | "te-IN"
  | "hi-IN"
  | "ta-IN"
  | "kn-IN"
  | "ml-IN"
  | "mr-IN"
  | "gu-IN"
  | "bn-IN"
  | "pa-IN"
  | "od-IN";

export interface Profile {
  id: string;
  display_name: string;
  preferred_language: SupportedLanguage | string;
  created_at: string;
  updated_at: string;
}

export interface Relationship {
  id: string;
  user_id: string;
  name: string;
  relationship_type: string;
  phone_number: string;
  preferred_language: SupportedLanguage | string;
  last_contacted_at: string | null;
  notes: string;
  contact_frequency_days: number;
  reminders_enabled: boolean;
  contact_status: ContactStatus;
  created_at: string;
  updated_at: string;
}

export interface Interaction {
  id: string;
  user_id: string;
  relationship_id: string;
  interaction_type: InteractionType;
  notes: string;
  occurred_at: string;
  created_at: string;
}

export type SuggestionStyle = "casual" | "heartfelt" | "curious";

export interface MemorySuggestion {
  style: SuggestionStyle;
  text: string;
}

export interface Memory {
  id: string;
  user_id: string;
  relationship_id: string;
  original_transcript: string;
  edited_transcript: string;
  is_approved: boolean;
  memory_summary: string;
  topics: string[];
  suggestions: MemorySuggestion[];
  language_code: SupportedLanguage | string;
  audio_storage_path: string | null;
  created_at: string;
  updated_at: string;
}

export type DraftStyle = "casual" | "heartfelt" | "direct" | "reflection";

export interface ReconnectionDraft {
  id: string;
  user_id: string;
  relationship_id: string;
  style: DraftStyle;
  situation: string;
  original_text: string;
  edited_text: string;
  translated_text: string;
  source_language: SupportedLanguage | string;
  target_language: SupportedLanguage | string;
  created_at: string;
  updated_at: string;
}

export type FollowUpStatus = "pending" | "completed" | "dismissed";

export interface FollowUp {
  id: string;
  user_id: string;
  relationship_id: string;
  interaction_id: string | null;
  topic: string;
  suggested_message: string;
  remind_at: string;
  status: FollowUpStatus;
  created_at: string;
  updated_at: string;
}

export type PulseState = "due" | "connected" | "paused" | "not_started";
