# SPRINT 001 — 技術監査・選手データ設計
## A-001 監査
対象 index.html blob 0ae0eca90b3ab7d7d8675770ed83b2732be8d68a。
単一HTMLにUI、育成、レース、保存が混在。旧関数 oldAct/oldHUD/oldMenu と現行関数が共存。固定主人公名9箇所。保存キー mamo-success-v1、例外を黙殺。レースは楕円上の矩形6艇と乱数速度による試作。素材はPNG5点、GIF4点（motor-scenes.png含むPNGは実際には5点）、試験HTML2点。素材の見た目・参照先の全検証は未完了。
## A-003 分離方針
player-model.js: 選手プロフィールの生成・検証。次に career-state.js: 育成進行と移行、race-engine.js: 競技演算、UIはDOM描画に限定。既存機能を一括置換しない。
## A-004 選手データ
profile: schemaVersion, id, name, gender, heightCm, weightKg, hometown, branch, appearance, personality, aptitude, patches。
career: month, hp, start, turn, motor, money, fans, wins, traits, actions, xp, mood, bonds, events（既存互換）。
オンライン所有権・競技結果は将来サーバーで管理。ローカルIDは認証ではない。
## 検証条件
旧セーブを失わない、名前を安全に表示、再読込後に同じID、リセット時の仕様明確化。実機未検証。