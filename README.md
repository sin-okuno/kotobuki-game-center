# ことぶきゲームセンター

自作のWebゲームを一覧から選んで遊べるページです。HTML、CSS、JavaScriptだけで動き、バックエンドサーバーやデータベースは使いません。

公開するときのリポジトリ名は `kotobuki-game-center` です。

## ローカルでの起動方法

このフォルダで次を実行し、`http://127.0.0.1:8765/` を開きます。

```bash
python -m http.server 8765
```

`index.html` を直接開いても一覧は表示されます。公開後と同じ確認をするときは、上のローカルサーバーを使ってください。

Math Catch の計算確認は次で実行します。

```bash
node tests/math-catch.test.js
```

## GitHubへの登録手順

実際の登録とアップロードは、内容を確認してから行ってください。

1. GitHubで `kotobuki-game-center` というリポジトリを作ります。
2. このフォルダをそのリポジトリの内容にします。親フォルダの別プロジェクトは含めません。
3. 次のファイルを登録します。`index.html`、`games.json`、`games.js`、`assets/`、`games/`、`tests/`、`README.md`、`.gitignore`、`.nojekyll`、`.github/workflows/pages.yml`。Math Catch の BGM は `games/math-catch/bgm.js` です。
4. APIキー、パスワード、個人情報は入れません。

## GitHub Pagesの公開手順

1. リポジトリの Settings から Pages を開きます。
2. Source を GitHub Actions にします。
3. `main` に登録すると、`.github/workflows/pages.yml` がサイトを公開します。
4. 表示されたURLを開きます。プロジェクトページでは、URLの末尾が `/kotobuki-game-center/` になります。
5. パスはすべて相対パスです。先頭を `/` にしていないので、このURLでも Math Catch を起動できます。

ブランチから公開する場合は、Source を Deploy from a branch にし、`main` と `/ (root)` を選びます。

## スマートフォンでの動作確認方法

1. 公開URL、または同じWi-Fi上のパソコンで起動したローカルURLを、iPhoneのSafariかAndroidのChromeで開きます。
2. 縦画面でトップ画面を開き、Math Catch の「あそぶ」を押します。
3. 「タップしてはじめる」を押し、BGM と効果音が鳴ることを確認します。
4. 指でお皿を左右に動かし、画面がスクロールしないことを確認します。
5. 「戻る」「効果音 ON」「BGM ON」が横一列に収まり、「BGM ON」で止めたり再開したりできることを確認します。
6. 「効果音 ON」のまま目標にぴったり合わせ、攻撃音が BGM に埋もれないことを確認します。
7. 「戻る」で一覧に戻ると BGM が止まることを確認します。

## 新しいゲームの追加方法

1. `games/ゲーム名/` フォルダを作り、その中に `index.html` と、必要な CSS / JavaScript を置きます。
2. サムネイル画像を `assets/` に置きます。
3. `games.json` の `games` に1件追加します。準備中のカードは `"status": "coming-soon"` です。遊べるゲームは `"status": "playable"` にします。`index.html` を直接開いて確認する場合は、同じ内容を `games.js` にも追加します。

```json
{
  "id": "my-game",
  "name": "ゲーム名",
  "description": "ゲームの説明",
  "thumbnail": "assets/my-game.svg",
  "path": "games/my-game/index.html",
  "status": "playable"
}
```

ゲーム画面には、一覧へ戻るリンクを置いてください。

```html
<a href="../../index.html">ゲームセンターへ戻る</a>
```

パスはサイトのトップからの相対パスにし、先頭を `/` にしないでください。`path` にはフォルダではなく `index.html` まで書いてください。

## ゲームを更新する方法

1. 対象のゲームファイルを直します。Math Catch は `games/math-catch/` です。
2. ローカルサーバーで動作を確認します。
3. 変更を `kotobuki-game-center` の `main` に登録します。
4. GitHub Actions の公開が終わったら、公開URLを再読み込みします。

## Math Catch

お皿を左右に動かして、落ちてくる数字をキャッチします。青いプラスで棒が伸び、赤いマイナスで棒が縮みます。現在の数値は0より小さくなりません。

目標の高さに黄色い線があります。目標ラインは画面上端から約40%の位置です。棒の横幅は以前の半分で、お皿の中央に立ちます。棒の高さと目標ラインは同じ縮尺です。同じ目標のあいだ、縮尺は変わりません。落下ブロックは棒の先端でキャッチし、数値が0のときはお皿でキャッチします。目標を超えても、赤いゲームオーバーラインに届くまでは続けられます。ゲームオーバーラインは画面上端から約15%の位置です。棒がそこに届くとゲームオーバーです。引き算で目標側へ戻せます。現在の数値が目標とぴったり同じときだけ敵に1ダメージを与え、数値と棒は0に戻ります。

棒の見た目は `games/math-catch/game.js` の `barSettings` で変えられます。お皿の横幅は `catchSettings.plateWidth` と `catchSettings.plateScale` で決まります。目標と一致すると棒が金色に光り、光の弾が敵に当たったときに HP が減ります。敵を倒すと撃破演出のあとで次の敵が出ます。画面上の「効果音 ON」で効果音を切り替えられます。効果音はブラウザの音声機能で鳴らしており、音声ファイルは使っていません。

## Math Catch の BGM

BGM は `games/math-catch/bgm.js` で、Web Audio API の OscillatorNode と GainNode からその場で作っています。外部の音楽ファイルや音楽生成サービスは使っていません。メロディー、ベース、軽いリズムの音程と長さはデータとして持っています。テンポは BPM 110、長さは約52秒です。曲の終わりまで進むと先頭へ戻り、繰り返し再生します。

初期の BGM 音量は 20% です。効果音とは別の音量で、攻撃音や撃破音が聞こえるようにしています。「BGM ON」で切り替えられ、設定はブラウザの localStorage に保存します。ゲーム開始とリトライで再生し、ゲームオーバーと画面を離れたときに止めます。ステージごとの曲は `STAGE_TRACKS` に追加できます。いまは全ステージで同じ冒険風の曲を使います。

最初のタップまたはキー操作で AudioContext を開始します。スマートフォンで音が出ないときは、画面を一度タップしてから「BGM ON」を確認してください。

## 素材

画面の絵は、このプロジェクトの HTML、CSS、SVG、Canvas で描いています。外部の画像、音声、フォント、ライブラリは使っていません。

## いま入っているゲーム

- Math Catch: `games/math-catch/index.html`
- Dodge: 以前のトップ画面のゲームです。一覧には出していません。`games/dodge/` で遊べます。
