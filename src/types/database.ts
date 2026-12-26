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

export type PulseState = "due" | "connected" | "paused" | "not_started";
