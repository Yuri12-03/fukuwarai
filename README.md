# ロボットアーム福笑い

3つの関節を順番に操作し、記憶した顔のパーツを配置するブラウザゲーム。
筑波大学「実世界指向システム」の座標変換・順運動学を使った授業制作です。

## 現在の状態

Issue #2として、TypeScript＋Viteの開発環境、Canvas 2Dの表示領域、操作パネルの土台を用意しています。
現在は制作中プレビューで、顔の選択・関節操作・ゲーム進行・採点は未実装です。
人物イラストも後続の素材制作で追加します。

確定したゲーム仕様は [Issue #1](https://github.com/Yuri12-03/fukuwarai/issues/1) を参照してください。

## 開発環境

- Node.js 20.19以降の20系、または22.12以降（推奨：24系）
- npm
- Canvas 2D対応のモダンブラウザ

```sh
npm ci
npm run dev
```

ターミナルに表示されたローカルURL（通常は http://127.0.0.1:5173 ）をブラウザで開きます。
依存関係の初回追加・変更時は `npm install` を使用します。

## コマンド

| コマンド | 用途 |
| --- | --- |
| `npm run dev` | 開発サーバーを起動 |
| `npm run check` | TypeScriptの型チェック |
| `npm run build` | 型チェック後、公開用ファイルを `dist/` に生成 |
| `npm run preview` | ビルド済みファイルをローカルで確認 |

## 構成

```text
index.html       エントリーポイント
src/main.ts      画面・操作パネルの土台
src/canvas.ts    高DPI・リサイズに対応したCanvasの初期化
src/style.css    画面のスタイル
```

関節の位置計算はIssue #3、アーム描画はIssue #4、操作機能はIssue #5で実装します。
GitHub Pagesへのデプロイ設定はIssue #13で追加します。
