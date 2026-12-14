import { defineConfig } from 'vite';

export default defineConfig(({ command, isPreview }) => ({
  // 開発時はルート、公開ビルドとそのプレビューはリポジトリ名の配下で配信する。
  base: command === 'serve' && !isPreview ? '/' : '/fukuwarai/',
}));
