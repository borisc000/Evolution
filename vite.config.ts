import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const notices = ['three', '@fontsource-variable/manrope']
  .map((pkg) => readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .join('\n')

export default defineConfig(({ mode }) => {
  const portable = mode === 'portable'
  return {
    plugins: [
      ...(portable ? [viteSingleFile()] : []),
      {
        name: 'runtime-licenses',
        apply: 'build',
        transformIndexHtml: (html) => html.replace('</body>', '<!--\n' + notices + '\n-->\n</body>'),
      },
    ],
    build: {
      outDir: portable ? 'portable' : 'dist',
      ...(portable
        ? {}
        : {
            rollupOptions: {
              output: {
                manualChunks(id: string) {
                  if (id.includes('/three/build/three.core')) return 'three-core'
                  if (id.includes('/three/build/three.module')) return 'three-webgl'
                },
              },
            },
          }),
    },
  }
})
