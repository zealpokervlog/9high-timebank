-- 9high TIMEBANK: お客様向け観戦ディスプレイ用のアクセストークン
alter table events add column display_access_token text not null unique default encode(gen_random_bytes(12), 'hex');
