-- 同一ハンドを複数プレイヤーが登録できるようにするため UNIQUE 制約を削除
-- 2人目が同じハンドを選ぶとペイアウト×2、3人目で×3になる仕様変更

ALTER TABLE my_hand_players
  DROP CONSTRAINT IF EXISTS my_hand_players_session_id_my_hand_key;
