# ASmotioncheck｜モーション一覧

手元のAsgardフォルダを選ぶと、000番の男女代表素体の8方向アニメをDAT action別に見られます！

既存のHuman DAT抽出一覧でGIFが確認された40組のみを記載しています。アニメは訪問者のDATからブラウザ内で繰り返し再生します。公開リポジトリにはDAT、GIF、画像を含めません。フォルダ選択では `mb000.dat`・`mh000.dat`・`wb000.dat`・`wh000.dat` だけを開き、送信も保存もしません。片方の性別の身体と頭部2点だけでも表示できます。

DB Motion IDとSkillVisualDB参照は、既存のBifrost 0.3.4定義から必要な項目だけ抜き書きした別資料です。DAT actionとの実ゲームでの対応は未確認のため、アニメとDB値を推測で結び付けていません。仮のモーション名はaction範囲をそのまま記載しています。旧日本版実機の位置、時間、頭部の重ね方も未検証です。

公開はGitHub Pagesの `main` ルートです。ローカル確認は `python -m http.server 8765` などで行えます。`node test-selection.mjs` と、ローカルのテストDATを指定する `node test-parser.mjs` を利用できます。ゲーム由来のDATはリポジトリに追加しないでください。
