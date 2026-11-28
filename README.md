# モーション一覧（DAT読み込み版）

手元のAsgardフォルダを選ぶと、男女のキャラクターの動きを8方向ずつ見られるページです！公開ファイルにはゲーム由来のDAT・GIF・画像・DB定義を含めません。利用者が選んだファイルはブラウザのメモリ内で解析し、サーバーへ送信・保存しません。

## 使い方

1. Asgardフォルダを選びます。配下を探して `mb000.dat` と `mh000.dat`（男性の身体・頭部）、`wb000.dat` と `wh000.dat`（女性の身体・頭部）だけを読みます。その他のファイルは開きません。片方の性別だけでも、その2点があれば表示できます。フォルダを選べない場合は「DATを個別に選ぶ場合」から指定できます。同名DATが複数ある場合は推測で選ばず、個別指定を案内します。
2. DAT actionの一覧で8方向を確認します。性別、action番号、背景色を切り替えられます。
3. DBのMotion IDを調べたい場合は、お手元のBifrost定義の `MotionDB.txt`、`SkillVisualDB.txt`、`SkillDB.txt` を3点まとめて選びます。`CastMotion`・`CasterMotion`・`TargetMotion` で絞り込めます。

DAT action番号とDB Motion IDの実ゲームでの対応は未確認です。画面でも推測で結び付けていません。描画位置、頭部の重ね方、時間値と旧日本版実機の一致も未検証です。

AsgardフォルダにBifrostのDB定義が含まれるとは限りません。DBのMotion ID表示には上記の3ファイルを別に選んでください。

## 開発・公開

これは静的HTML・CSS・JavaScriptです。ルートの `index.html` をGitHub Pagesで配信できます。ローカルでは `python -m http.server 8765` などで開いてください。外部ライブラリやサーバー処理は不要です。フォントの読み込みのみGoogle Fontsへの通信があります。

DAT解析は既存の `generate_human_gifs.py`（Bifrost 0.3.3 のYPF読み取り部分を継承）をブラウザ向けに移植したものです。公開前には配布条件と帰属を別途確認してください。`test-parser.mjs` はローカルのテスト用DATを指定したときだけ実ファイルで検証します。DATはリポジトリに追加しないでください。

`.gitignore` はゲーム素材を除外しますが、公開前には `git status` と公開対象の全ファイルを必ず確認してください。GitHub Pagesのサイトは公開されます。
