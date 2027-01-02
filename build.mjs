// Packs everything into one index.html: node build.mjs (needs `npm install` once)
// three.js is MIT licensed, see CREDITS.md
import esbuild from 'esbuild'; import fs from 'fs';
const pack = async (entry, define) => (await esbuild.build({ entryPoints: [entry], define, bundle: true, minify: !process.env.PLAIN, write: false, format: 'iife', target: 'es2020', legalComments: 'none', nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean) })).outputFiles[0].text;
const js = (await pack('src/main.js', { ROWS: JSON.stringify(await pack('src/rows.js', {})) })).replace(/<\/script/gi, '<\\/script');
fs.writeFileSync(process.argv[2] || 'index.html', fs.readFileSync('index.src.html', 'utf8').replace('/*GAME*/', () => js)); console.log((js.length / 1024 | 0) + ' KB');
