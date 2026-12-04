// Gera src/app/site.css: só as regras de globals.css + dark-mode.css que as
// páginas públicas usam. O painel e o portal continuam com os arquivos
// completos. Roda sozinho antes de `npm run dev` e `npm run build`
// (predev/prebuild), então globals.css segue sendo a única fonte da verdade.
//
// Como decide: segue os imports a partir de src/app/(public) e do layout raiz,
// junta o texto desses arquivos e mantém a regra se ALGUM seletor dela tiver
// todas as classes citadas nesse texto (ou montadas como `prefixo-${...}`).
// Seletores sem classe (html, body, button, :root...) ficam sempre.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const require = createRequire(path.join(raiz, 'package.json'));
let postcss;
try { postcss = require('postcss'); } catch { postcss = require(require.resolve('postcss', { paths: [path.dirname(require.resolve('next/package.json'))] })); }

const SRC = path.join(raiz, 'src');
const ENTRADAS = ['src/app/globals.css', 'src/app/dark-mode.css'];
const SAIDA = 'src/app/site.css';

// 1) Arquivos usados pelo site público (seguindo imports)
const inicio = [path.join(SRC, 'app', 'layout.tsx')];
const andar = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) andar(p); else if (/\.(tsx?|jsx?)$/.test(f)) inicio.push(p); } };
andar(path.join(SRC, 'app', '(public)'));
const resolver = (de, spec) => {
  let base;
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(de), spec);
  else return null;
  for (const c of [base, `${base}.tsx`, `${base}.ts`, `${base}.jsx`, `${base}.js`, path.join(base, 'index.tsx'), path.join(base, 'index.ts')]) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
};
const visto = new Set(); const fila = [...inicio]; let texto = '';
while (fila.length) {
  const f = fila.pop(); if (visto.has(f)) continue; visto.add(f);
  const t = fs.readFileSync(f, 'utf8');
  // comentários e imports (nomes de arquivo) não contam como classe usada
  texto += `\n${t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/^\s*(import|export)\s[^;]*?from\s*['"][^'"]+['"];?|^\s*import\s*['"][^'"]+['"];?/gm, '')}`;
  for (const m of t.matchAll(/(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g)) {
    const r = resolver(f, m[1] || m[2] || m[3]);
    if (r && /\.(tsx?|jsx?)$/.test(r)) fila.push(r);
  }
}

// 2) Uma classe "existe" no site se aparece como palavra no texto, ou se o
//    código monta o nome com `prefixo-${...}`.
const cache = new Map();
const existe = (cls) => {
  if (cache.has(cls)) return cache.get(cls);
  const esc = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let ok = new RegExp(`(^|[^\\w-])${esc}([^\\w-]|$)`).test(texto);
  for (let i = cls.indexOf('-'); !ok && i > 0; i = cls.indexOf('-', i + 1)) ok = texto.includes(`${cls.slice(0, i + 1)}\${`);
  cache.set(cls, ok);
  return ok;
};
const seletorUsado = (s) => {
  const semNot = s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '').replace(/\[[^\]]*\]/g, '');
  const classes = [...semNot.matchAll(/[.#](-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
  return classes.every(existe);
};

// 3) Monta o CSS reduzido, mantendo a ordem original
const partes = [];
let total = 0; let mantidas = 0;
for (const arq of ENTRADAS) {
  const root = postcss.parse(fs.readFileSync(path.join(raiz, arq), 'utf8'), { from: arq });
  root.walkComments((c) => c.remove());
  root.walkRules((r) => {
    if (r.parent?.type === 'atrule' && /keyframes$/i.test(r.parent.name)) return;
    total++;
    if (r.selectors.some(seletorUsado)) mantidas++; else r.remove();
  });
  partes.push(root);
}
// animações só se alguma regra mantida usa
const usadas = new Set();
for (const root of partes) root.walkDecls(/^(animation|animation-name)$/, (d) => { for (const w of d.value.split(/[\s,]+/)) usadas.add(w); });
for (const root of partes) {
  root.walkAtRules(/keyframes$/i, (a) => { if (!usadas.has(a.params.trim())) a.remove(); });
  // tira @media/@supports que ficaram vazios
  let mudou = true;
  while (mudou) { mudou = false; root.walkAtRules((a) => { if (a.nodes && a.nodes.length === 0) { a.remove(); mudou = true; } }); }
}
const cab = '/* GERADO por scripts/gerar-css-site.mjs a partir de globals.css e dark-mode.css.\n   Não edite aqui: edite globals.css (roda sozinho no dev e no build). */\n';
const css = cab + partes.map((r) => r.toString().trim()).join('\n\n') + '\n';
const caminho = path.join(raiz, SAIDA);
if (!fs.existsSync(caminho) || fs.readFileSync(caminho, 'utf8') !== css) fs.writeFileSync(caminho, css);
console.log(`site.css: ${mantidas} de ${total} regras (${Math.round(css.length / 1024)} KB)`);
