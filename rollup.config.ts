import commonjs from '@rollup/plugin-commonjs'
import nodeResolve from '@rollup/plugin-node-resolve'
import typescript from '@rollup/plugin-typescript'

const normalizeGeneratedText = {
  name: 'normalize-generated-text',
  renderChunk(code) {
    return {
      // Only try the start of each run, even on long, indented lines.
      code: code.replace(/(?<![ \t])[ \t]+$/gm, ''),
      map: null
    }
  }
}

const config = {
  input: 'src/index.ts',
  output: {
    esModule: true,
    file: 'dist/index.js',
    format: 'es',
    sourcemap: true
  },
  plugins: [typescript(), nodeResolve({ preferBuiltins: true }), commonjs(), normalizeGeneratedText]
}

export default config
