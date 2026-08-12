-- ショットクロック機能追加
-- events: モード識別と設定値
ALTER TABLE events
  ADD COLUMN shot_clock_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN shot_clock_seconds  int     NOT NULL DEFAULT 30,
  ADD COLUMN chip_seconds        int     NOT NULL DEFAULT 30;

-- tables: テーブル単位の観戦画面トークンとリアルタイム状態
ALTER TABLE tables
  ADD COLUMN display_access_token text UNIQUE,
  ADD COLUMN sc_seat        int  CHECK (sc_seat BETWEEN 1 AND 9),
  ADD COLUMN sc_started_at  timestamptz,
  ADD COLUMN sc_chips_used  int;

-- anon ロールへの SELECT 権限は既存ポリシーがカラムレベルではなく行レベルのため追加不要
