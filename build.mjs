// Packs everything into one index.html: node build.mjs (needs `npm install` once)
// three.js is MIT licensed, see CREDITS.md
import esbuild from 'esbuild'; import fs from 'fs';
// three.js makes a second program for every paint that shows both its sides; our paints don't need to know
const oneSided = { name: 'one-sided', setup(b) { b.onLoad({ filter: /three\.module\.js$/ }, (a) => { const t = fs.readFileSync(a.path, 'utf8'), u = t.replace(/doubleSided: material\.side === DoubleSide/, 'doubleSided: false'); if (u === t) throw new Error('three.js changed: doubleSided'); return { contents: u, loader: 'js' }; }); } };
const pack = async (entry, define) => (await esbuild.build({ entryPoints: [entry], plugins: [oneSided], define, bundle: true, minify: !process.env.PLAIN, write: false, format: 'iife', target: 'es2020', legalComments: 'none', nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean) })).outputFiles[0].text;
const js = (await pack('src/main.js', { ROWS: JSON.stringify(await pack('src/rows.js', {})) })).replace(/<\/script/gi, '<\\/script');
fs.writeFileSync(process.argv[2] || 'index.html', fs.readFileSync('index.src.html', 'utf8').replace('/*GAME*/', () => js)); console.log((js.length / 1024 | 0) + ' KB');
