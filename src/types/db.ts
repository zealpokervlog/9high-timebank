export type TurnPhase = "idle" | "grace" | "timebank";
export type EventStatus = "draft" | "running" | "ended";
export type TimerLogAction = "start" | "stop" | "move" | "manual_adjust" | "timeout";

export type EventRow = {
  id: string;
  name: string;
  status: EventStatus;
  default_grace_seconds: number;
  default_timebank_seconds: number;
  depleted_turn_seconds: number;
  display_access_token: string;
  created_at: string;
  // ショットクロック設定
  shot_clock_enabled: boolean;
  shot_clock_seconds: number;
  chip_seconds: number;
};

export type TableRow = {
  id: string;
  event_id: string;
  label: string;
  seat_count: number;
  dealer_access_token: string;
  created_at: string;
  // ショットクロック観戦画面トークン（ショットクロックモードのみ使用）
  display_access_token: string | null;
  // ショットクロックリアルタイム状態
  sc_seat: number | null;
  sc_started_at: string | null;
  sc_chips_used: number | null;
};

export type PlayerRow = {
  id: string;
  event_id: string;
  display_name: string;
  grace_seconds_override: number | null;
  timebank_seconds_override: number | null;
  created_at: string;
};

export type SeatAssignmentRow = {
  id: string;
  event_id: string;
  table_id: string;
  seat_number: number;
  player_id: string | null;
  remaining_seconds: number;
  grace_remaining_seconds: number;
  turn_started_at: string | null;
  turn_phase: TurnPhase;
  is_active_seat: boolean;
  updated_at: string;
};

export type TimerEventLogRow = {
  id: number;
  event_id: string;
  table_id: string;
  player_id: string | null;
  action: TimerLogAction;
  payload: Record<string, unknown> | null;
  created_at: string;
};

// マイハンドトナメ
export type MyHandSessionRow = {
  id: string;
  name: string;
  display_access_token: string;
  is_active: boolean;
  created_at: string;
};

export type MyHandPlayerRow = {
  id: string;
  session_id: string;
  player_name: string;
  my_hand: string;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      events: {
        Row: EventRow;
        Insert: Partial<EventRow>;
        Update: Partial<EventRow>;
        Relationships: [];
      };
      tables: {
        Row: TableRow;
        Insert: Partial<TableRow>;
        Update: Partial<TableRow>;
        Relationships: [];
      };
      players: {
        Row: PlayerRow;
        Insert: Partial<PlayerRow>;
        Update: Partial<PlayerRow>;
        Relationships: [];
      };
      seat_assignments: {
        Row: SeatAssignmentRow;
        Insert: Partial<SeatAssignmentRow>;
        Update: Partial<SeatAssignmentRow>;
        Relationships: [];
      };
      timer_events_log: {
        Row: TimerEventLogRow;
        Insert: Partial<TimerEventLogRow>;
        Update: Partial<TimerEventLogRow>;
        Relationships: [];
      };
      my_hand_sessions: {
        Row: MyHandSessionRow;
        Insert: Partial<MyHandSessionRow>;
        Update: Partial<MyHandSessionRow>;
        Relationships: [];
      };
      my_hand_players: {
        Row: MyHandPlayerRow;
        Insert: Partial<MyHandPlayerRow>;
        Update: Partial<MyHandPlayerRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      start_seat_timer: {
        Args: { p_table_id: string; p_seat_number: number };
        Returns: void;
      };
      stop_seat_timer: {
        Args: { p_table_id: string; p_seat_number: number };
        Returns: void;
      };
      move_player: {
        Args: { p_player_id: string; p_to_table_id: string; p_to_seat_number: number };
        Returns: void;
      };
    };
  };
};
