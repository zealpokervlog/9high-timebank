-- マイハンドトナメ用テーブル
-- 既存の events/tables とは独立した新テーブルとして追加

CREATE TABLE my_hand_sessions (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 text NOT NULL,
  display_access_token text UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(12), 'hex'),
  is_active            boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE my_hand_players (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id   uuid NOT NULL REFERENCES my_hand_sessions(id) ON DELETE CASCADE,
  player_name  text NOT NULL,
  my_hand      text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, my_hand)
);

-- RLS: anon は SELECT のみ、書き込みは Service Role
ALTER TABLE my_hand_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE my_hand_players  ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anon can read my_hand_sessions"
  ON my_hand_sessions FOR SELECT USING (true);

CREATE POLICY "anon can read my_hand_players"
  ON my_hand_players FOR SELECT USING (true);

GRANT SELECT ON my_hand_sessions TO anon, authenticated;
GRANT SELECT ON my_hand_players  TO anon, authenticated;

-- Realtime 配信
ALTER PUBLICATION supabase_realtime ADD TABLE my_hand_players;
