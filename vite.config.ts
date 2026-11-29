import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    // 게임(index.html)과 전투 밸런스 시뮬레이터(balance.html) 두 쪽을 함께 만든다.
    rollupOptions: {
      input: {
        game: 'index.html',
        balance: 'balance.html',
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
