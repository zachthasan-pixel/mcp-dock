import {LayoutGrid,Bookmark,FileCode2,CircleHelp,Moon,Sun,Plus,Search,SlidersHorizontal,ChevronDown,ChevronUp,List,FolderOpen,CheckCheck,FilePlus2,Trash2,ShieldCheck,Download,BookOpen,Plug,Zap,Copy,Check,Cloud,Monitor,Clock3,FolderClosed,LibraryBig,Globe,ExternalLink,X,FileText,KeyRound,Terminal,LockKeyhole,Unplug,Heart,SquareTerminal,Info,TriangleAlert,Activity,Server,PenLine,CodeXml,Settings2,FileCheck2,BookMarked,CheckCircle2,RefreshCw,ScrollText,LoaderCircle,BookOpenCheck} from 'lucide';
const icons={LayoutGrid,Bookmark,FileCode2,CircleHelp,Moon,Sun,Plus,Search,SlidersHorizontal,ChevronDown,ChevronUp,List,FolderOpen,CheckCheck,FilePlus2,Trash2,ShieldCheck,Download,BookOpen,Plug,Zap,Copy,Check,Cloud,Monitor,Clock3,FolderClosed,LibraryBig,Globe,ExternalLink,X,FileText,KeyRound,Terminal,LockKeyhole,Unplug,Heart,SquareTerminal,Info,TriangleAlert,Activity,Server,PenLine,CodeXml,Settings2,FileCheck2,BookMarked,CheckCircle2,RefreshCw,ScrollText,LoaderCircle,BookOpenCheck};
export const $=s=>document.querySelector(s);
export const $$=s=>Array.from(document.querySelectorAll(s));
export const esc=s=>String(s).replace(/[<>&"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function icon(name,size=18){
  const nodes=icons[name][2];
  return `<svg aria-hidden="true" class="lucide" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${nodes.map(([tag,attrs])=>`<${tag} ${Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')}/ >`.replace('/ >','/>')).join('')}</svg>`;
}
const logos=__LOGOS__;
export function logo(id){
  const backup={filesystem:'FolderClosed',time:'Clock3',context7:'LibraryBig',deepwiki:'BookOpen'};
  return `<span class="logo l-${esc(id)}" aria-hidden="true">${logos[id]?`<img src="data:image/svg+xml;base64,${logos[id]}" alt="">`:icon(backup[id]||'Server',25)}</span>`;
}
export function read(k,f){try{return JSON.parse(localStorage.getItem('dock.'+k))??f}catch{return f}}
export function remember(k,v){try{localStorage.setItem('dock.'+k,JSON.stringify(v));return true}catch{return false}}
let timer;
export function toast(msg){
  const el=$('#toast');clearTimeout(timer);el.hidden=false;el.textContent=msg;
  timer=setTimeout(()=>el.hidden=true,3200);
}
export function save(text,file,type='text/plain'){
  const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=file;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function modal(title,html,cls=''){
  const m=$('#modal');m.className=cls;
  m.innerHTML=`<div class="line modalHead"><h2 id="modalTitle">${esc(title)}</h2><button class="icon close" aria-label="Close dialog">${icon('X',21)}</button></div><div class="modalBody">${html}</div>`;
  m.querySelector('.close').onclick=()=>m.close();
  if(!m.open)m.showModal();
  return m;
}
export async function copy(text,btn){
  let ok=false;
  try {await navigator.clipboard.writeText(text);ok=true} catch {
    const field=document.createElement('textarea');field.className='sr';field.value=text;
    ($('#modal').open?$('#modal'):document.body).append(field);field.select();
    try{ok=document.execCommand('copy')}catch{}
    field.remove();
  }
  if(!ok){
    modal('Copy manually','<p>Select this text and copy it with your keyboard.</p><textarea readonly aria-label="Ready to copy" rows="8">'+esc(text)+'</textarea>');
    $('#modal textarea').select();return;
  }
  if(btn&&!btn.disabled){
    let orig=btn.innerHTML;btn.innerHTML=icon('Check',17)+(btn.textContent.trim()?'Copied':'');btn.disabled=true;
    setTimeout(()=>{btn.innerHTML=orig;btn.disabled=false},1550);
  }
  toast('Copied to clipboard');
}
export const link=(href,name)=>`<a class="doc" target="_blank" rel="noopener noreferrer" href="${esc(href)}">${esc(name)}${icon('ExternalLink',14)}</a>`;
export const feedback=(msg,type='warn')=>`<div class="message ${type}">${icon(type==='good'?'CheckCircle2':type==='note'?'Info':'TriangleAlert',17)}<span>${esc(msg)}</span></div>`;
export function block(text,file,klass=''){
  const re=/"(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|\[[\w.-]+\]/g;
  let out='',cursor=0;
  for(const m of text.matchAll(re)){
    out+=esc(text.slice(cursor,m.index));
    const key=/^\s*:/.test(text.slice(m.index+m[0].length))||m[0][0]==='[';
    out+='<span class="'+(key?'key':'val')+'">'+esc(m[0])+'</span>';
    cursor=m.index+m[0].length;
  }
  out+=esc(text.slice(cursor));
  return `<div class="codebox ${klass}"><div class="line codehead"><span>${icon('FileCode2',16)}${esc(file)}</span><div><button class="down icon" aria-label="Download configuration" title="Download configuration">${icon('Download',16)}</button><button class="copy icon" title="Copy configuration" aria-label="Copy configuration">${icon('Copy',16)}</button></div></div><pre tabindex="0" aria-label="Configuration"><code>${out}</code></pre></div>`;
}
export function attachBlock(el,text,file){
  el.querySelector('.down').onclick=()=>save(text+'\n',file);
  el.querySelector('.copy').onclick=e=>copy(text,e.currentTarget);
}
export const licenses=__NOTICES__;

