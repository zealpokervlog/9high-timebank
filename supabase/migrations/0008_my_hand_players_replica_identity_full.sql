-- DELETEイベントのRealtime配信を修正
-- デフォルトのREPLICA IDENTITYはDELETE時に主キー(id)しかold recordへ含めないため、
-- useRealtimeMyHandのfilter「session_id=eq.xxx」がDELETEイベントに対して評価できず、
-- 観戦画面にプレイヤー削除が反映されない(手動リロードしないと消えない)原因になっていた。
-- FULLにすることでDELETE時も全列がold recordに含まれるようになり、filterが機能する。
ALTER TABLE my_hand_players REPLICA IDENTITY FULL;
