import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import './src/recipes.js';
const read=p=>fs.readFileSync(p,'utf8');
const logos={};
for (let [id,path] of Object.entries({github:'github',notion:'notion',figma:'figma-color',linear:'linear',sentry:'sentry',stripe:'stripe',cloudflare:'cloudflare-color','microsoft-learn':'microsoft-color',vscode:'vscode',chatgpt:'openai',claude:'claude-color',code:'claudecode-color',codex:'codex-color',cursor:'cursor'})){
  const color={stripe:'#FFFFFF',linear:'#5E6AD2',sentry:'#382645'}[id]||'#11131a';
  const svg=read('assets/'+path+'.svg').replaceAll('currentColor',color).replace('<svg role="img"','<svg fill="'+color+'" role="img"');
  if(/script|onload|http(s)?:\/\/(?!www.w3.org)/i.test(svg.replace(/<title>.*?<\/title>/g,'')))throw Error(path);
  logos[id]=Buffer.from(svg).toString('base64');
}
let notices='Logos and trademarks identify their respective products. No endorsement implied.\nSVG assets converted to data URIs, with color changes for display. Third-party JS is bundled and minified.\n';
for(let [lib,path] of Object.entries({'Lobe Icons 1.107.0 · github.com/lobehub/lobe-icons':'lobe-LICENSE','Devicon · github.com/devicons/devicon':'devicon-LICENSE','Simple Icons 14.15.0 · github.com/simple-icons/simple-icons':'simple-LICENSE.md','@cfworker/json-schema 4.1.1':'cf-LICENSE'})){
  notices+='\n'+lib+'\n'+read('assets/'+path)+'\n';
}
for(const name of ['@modelcontextprotocol/client','@modelcontextprotocol/core','@opentelemetry/api','eventsource','eventsource-parser','jose','pkce-challenge','zod','jsonc-parser','smol-toml','@fontsource-variable/inter','lucide']){
  const dir='node_modules/'+name+'/';
  const pkg=JSON.parse(read(dir+'package.json'));
  notices+='\n'+name+' '+pkg.version+'\n'+read(dir+fs.readdirSync(dir).find(f=>/^LICENSE(\.md)?$/i.test(f)))+'\n';
}
const b=await build({entryPoints:['src/main.js'],target:'es2022',platform:'browser',bundle:true,minify:true,format:'iife',write:false,define:{__LOGOS__:JSON.stringify(logos),__NOTICES__:JSON.stringify(notices)},legalComments:'inline',metafile:true});
const script=b.outputFiles[0].text.trim().replace(/<\/script/gi,'<\\/script');
const font=fs.readFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2').toString('base64');
const css="@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,"+font+") format('woff2')}"+read('src/style.css');
const mark=read('assets/logo.svg');
const html=read('src/index.html').replace('__CONNECT__',RECIPES.filter(s=>s.url).map(s=>new URL(s.url).href).join(' ')).replace('__MARK__',mark).replace('__ICON__',Buffer.from(mark).toString('base64')).replace('__CSS__',()=>css).replace('__HASH__',createHash('sha256').update(script).digest('base64')).replace('__SCRIPT__',()=>script);
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',html);
console.log('Wrote self-contained dist/index.html',Buffer.byteLength(html),'bytes');

