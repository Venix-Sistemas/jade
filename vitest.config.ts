import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Sem isso, o glob padrão do Vitest também pega arquivos de teste dentro
    // de worktrees git (ex.: `.claude/worktrees/<nome>/test/...`, criadas por
    // sessões/agentes do Claude Code) e outras pastas de build, quebrando a
    // suíte por causa de `tsconfig.json`/config ausentes nesses diretórios.
    exclude: ['**/node_modules/**', '**/dist/**', '**/.nuxt/**', '**/.claude/**'],
    // Os testes que geram o CSS de todos os temas embutidos calculam as
    // escalas de 7 papéis por variante (~0,3 s cada, mais ~0,7 s do painel
    // bold das claras), com os arquivos em paralelo; 5 s não bastam. Vale
    // para os `beforeAll` também, que no CI passam dos 10 s padrão.
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // Só vale para `describe.concurrent`: abas de navegador que passam o tempo
    // esperando a página assentar
    maxConcurrency: 4,
    // Os de navegador só começam quando os outros acabam, e poucos por vez: ao
    // lado dos unitários, que ocupam o processador todo, o Windows chegava a
    // levar 45 s para criar uma aba, e os testes estouravam o tempo
    projects: [
      { extends: true, test: { name: 'unit', include: ['test/unit/**/*.test.ts', 'test/*.test.ts'], sequence: { groupOrder: 0 } } },
      // O código que o Nuxt só roda no navegador (`import.meta.client`)
      { extends: true, define: { 'import.meta.client': 'true', 'import.meta.server': 'false' }, test: { name: 'client', include: ['test/client/**/*.test.ts'], sequence: { groupOrder: 0 } } },
      { extends: true, test: { name: 'browser', include: ['test/browser/**/*.test.ts'], maxWorkers: 2, sequence: { groupOrder: 1 } } },
    ],
  },
})
