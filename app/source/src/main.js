import './recipes.js';
import {apps,setup,checkUrl,checkLocal,checkFolder,checkId,combine,additions,inspect,table,command} from './engine.js';
import {$,$$,icon,logo,read,remember,toast,modal,copy,save,link,feedback,block,attachBlock,esc,licenses} from './ui.js';
import {probe} from './probe.js';

// Capture only the unmodified shell for the offline download. No form values or settings.
const cleanHTML='<!doctype html>\n'+document.documentElement.outerHTML;
if(location.protocol==='file:')$('#sourceZip').hidden=true;
const ids=['github','notion','figma','linear','stripe','cloudflare','sentry','context7','microsoft-learn','deepwiki','filesystem','time'];
const built=RECIPES.slice().sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));
const custom=[];
const servers=()=>custom.concat(built);
const find=id=>servers().find(s=>s.id===id);
const mobile=matchMedia('(max-width: 820px)');
let active=built[0],app=read('app','vscode'),saved=read('saved',[]),view=read('view','grid'),mode='catalog',folder='',scope='project',currentProbe;
if(!Object.hasOwn(apps,app))app='vscode';
if(!Array.isArray(saved))saved=[];
saved=saved.filter(i=>ids.includes(i));
const isSaved=id=>saved.includes(id);
const labelCat={Documentation:'docu',Productivity:'prod',Design:'design',Development:'dev',Utilities:'util',Business:'biz',Custom:'custom'};
const isLocal=s=>s.transport==='stdio';
const appOptions=Object.entries(apps).map(([id,a])=>`<option value="${id}">${a.label||a.name}</option>`).join('');
const anyTool=id=>id!=='chatgpt';
const allowedTool=(s,id)=>id!=='claude'||isLocal(s);
const docsFor=(s,id)=>id==='claude'&&!isLocal(s)?'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp':apps[id].docs;
function setTheme(theme){
  document.documentElement.dataset.theme=theme;
  $('#theme').innerHTML=icon(theme==='dark'?'Sun':'Moon',20);
  $('#theme').setAttribute('aria-label','Switch to '+(theme==='dark'?'light':'dark')+' mode');
}
$$('i[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
setTheme(read('theme','light'));
$('#theme').onclick=()=>{const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';setTheme(theme);remember('theme',theme)};
$('#categories').innerHTML=Object.keys(labelCat).map(c=>`<option>${c}</option>`).join('');
const dup=id=>!!find(id)||Object.hasOwn(apps,id)||['openai','microsoft','claudecode','custom'].includes(id);
function drawCards(){
  const q=$('#search').value.trim().toLowerCase(),f=$('#filter').value;
  const list=servers().filter(s=>(mode!=='saved'||isSaved(s.id))&&[s.id,s.name,s.description,s.category,s.url||'',s.transport,isLocal(s)?'local':'remote'].join(' ').toLowerCase().includes(q)&&(f==='all'||[s.transport,s.category,s.auth].includes(f)));
  $('#results').textContent=list.length+(list.length===1?' server shown':' servers shown');
  $('#setup').hidden=!list.length;
  $('.workspace').classList.toggle('noResults',!list.length);
  if(list.length&&!list.includes(active)){active=list[0];drawSetup()}
  $('#saveCount').textContent=saved.length||'';
  $('#cards').classList.toggle('rows',view==='list');
  for(const id of ['grid','list'])$('#'+id+'View').setAttribute('aria-pressed',view===id);
  $('#cards').innerHTML=list.map(s=>`<article class="serverCard ${active.id===s.id?'selected':''}">
    <button class="choose" data-id="${esc(s.id)}" aria-pressed="${active.id===s.id}" aria-label="Set up ${esc(s.name)}">
    ${logo(s.custom?'custom':s.id)}
    <span class="serverText"><strong>${esc(s.name)}</strong><span class="desc">${esc(s.description)}</span></span>
    <span class="meta"><span class="tag ${labelCat[s.category]}">${s.category}</span><span class="transport">${icon(isLocal(s)?'Monitor':'Cloud',15)}${isLocal(s)?'Local':'Remote'}</span></span>
    </button>
    <button class="bookmark icon" data-save="${esc(s.id)}" aria-pressed="${isSaved(s.id)}" aria-label="${isSaved(s.id)?'Unsave':'Save'} ${esc(s.name)}" title="${isSaved(s.id)?'Remove from saved':'Save server'}">${icon('Bookmark',19)}</button>
    </article>`).join('');
  if(!list.length){
    const empty=mode==='saved'&&!saved.length;
    $('#cards').innerHTML=`<section class="empty"><span>${icon(empty?'Bookmark':'Search',30)}</span><h2>${empty?'No saved servers yet':'No matching servers'}</h2><p>${empty?'Use the bookmark on a server to find it here.':'Try a different name or clear your filters.'}</p><button class="btn" id="resetSearch">${empty?'Browse catalog':'Clear filters'}</button></section>`;
    $('#resetSearch').onclick=()=>{resetSearch();if(empty)location.hash='catalog';drawCards();};
  }
}
function resetSearch(){$('#filter').value='all';$('#search').value=''}
$('#search').oninput=$('#filter').onchange=drawCards;
for(const id of ['grid','list'])$('#'+id+'View').onclick=()=>{view=id;remember('view',view);drawCards()};
$('#cards').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.save){
    const k=b.dataset.save,s=find(k);
    if(isSaved(k))saved=saved.filter(t=>t!==k);else saved.push(k);
    const ok=remember('saved',saved.filter(id=>ids.includes(id)));
    if(s.custom||!ok)toast(isSaved(k)?'Saved for this tab only':'Removed from saved');
    drawCards();$('#cards button[data-save="'+k+'"]')?.focus({preventScroll:true});
  }else if(b.dataset.id){
    active=find(b.dataset.id);drawCards();drawSetup();showSetup();
    if(!mobile.matches)$('#cards [data-id="'+active.id+'"]')?.focus({preventScroll:true});
  }
};
function showSetup(){
  if(mobile.matches){
    document.body.classList.add('sheet');$('.scrim').hidden=false;
    for(const x of $$('header,.intro,.library,footer'))x.inert=true;
    $('#setup').focus();
  }else{
    const pos=$('#setup').getBoundingClientRect();
    if(pos.top<0||pos.top>innerHeight*.46)$('#setup').scrollIntoView({block:'start'});
  }
  $('#setup').scrollTop=0;
}
function hideSetup(){
  if(!document.body.classList.contains('sheet'))return;
  document.body.classList.remove('sheet');$('.scrim').hidden=true;
  for(const x of $$('header,.intro,.library,footer'))x.inert=false;
  $('#cards [data-id="'+active.id+'"]')?.focus({preventScroll:true});
}
$('.scrim').onclick=hideSetup;
mobile.onchange=hideSetup;
document.addEventListener('keydown',e=>{
  if($('#modal').open)return;
  if(e.key==='Escape'){hideSetup();return}
  if(e.key==='/'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.target.matches('input,textarea,select')&&mode!=='tools'&&!document.body.classList.contains('sheet')){
    e.preventDefault();$('#search').focus();
  }
});
function orderSteps(s,id,result,cmd){
  const a=apps[id],n=s.name,oauth=result.auth==='oauth';
  const env=result.variable?'Set '+result.variable+' in the environment that launches '+a.name+'. ':'';
  const envRestart=env?env+'Restart '+a.name+' if it is open. ':'';
  const merge='For a new file, choose Copy configuration and paste it in. For an existing file, open the Configuration tab and choose “Merge with an existing file”, so the new entry sits beside your current servers.';
  const steps={
    chatgpt:['On ChatGPT web, open Plugins and choose Add, then “Add custom MCP server”.','Name it '+n+', paste the URL and choose '+(result.auth==='none'?'no authentication':'OAuth')+'. Read the warning, then create it.',(oauth?'Sign in to '+n+' when asked. ':'')+'When ChatGPT shows the new plugin, choose Connect.','In a new chat, type @ and select '+n+'. Try a read-only request first.'],
    claude:result.direct?['Open Claude Desktop, then Customize › Connectors. Choose Add, then “Add custom connector”.','Paste the server URL and check the name. Choose Continue.',(oauth?'Check the sign-in method Claude Desktop detected, then choose Add, then Connect, to sign in to '+n+'. ':'Choose Add. ')+'Review the permissions before you allow access.','In a chat, turn the connector on from the tools menu and try a read-only request.']:['Open Claude Desktop settings. Under Developer, choose Edit Config.',merge,'Fully quit Claude Desktop and reopen it. Check the server under Developer.'],
    vscode:result.link?['Choose “Open in VS Code”. Review the server details and choose Install only if you trust this provider.',(oauth?'Sign in to '+n+' when VS Code asks. ':envRestart)+'Run “MCP: List Servers” in the Command Palette to start or inspect it.','In Agent chat, open the tools picker and confirm the tools appear.']:['Open your project in VS Code. Create or open .vscode/mcp.json, the editor-managed workspace file that uses a “servers” map.',merge,envRestart+(oauth?'Sign in to '+n+' when asked. ':'')+'Run “MCP: List Servers” in the Command Palette, then confirm the tools in Agent chat.'],
    cursor:result.link?['Choose “Open in Cursor”, review the entry and approve it if you trust the provider.',(oauth?'Sign in to '+n+' when Cursor asks. ':envRestart)+'Open Cursor settings and check the server in Tools & Integrations.','Enable its tools, then try a read-only request in Agent chat.']:['Open ~/.cursor/mcp.json, or create it.',merge,envRestart+(oauth?'Sign in to '+n+' when asked. ':'')+'Open Cursor settings, check the server in Tools & Integrations and enable its tools.'],
    code:cmd?.scope==='user'?['Open a terminal in any folder and paste the command. It adds the server for all your projects.',env+'Start Claude Code in any folder. Type /mcp to check it'+(oauth?' and choose it to sign in to '+n+'.':'.'),'Try a read-only request and check which tool was used.']
      :cmd?['Open a terminal in your project folder and paste the command. It adds the server to .mcp.json in that folder.',env+'Start Claude Code in that folder and approve the project server when asked. Type /mcp to check it'+(oauth?' and choose it to sign in to '+n+'.':'.'),'Try a read-only request and check which tool was used.']:['Open your project and create or open .mcp.json at its root.',merge,env+'Start Claude Code in the project, approve the server, then type /mcp to check it'+(oauth?' and sign in.':'.')],
    codex:cmd?['Open a terminal and paste the command. Codex adds the server to ~/.codex/config.toml for you.',(oauth?'Run codex mcp login '+s.id+' to sign in to '+n+'. ':env)+'Restart Codex if it is open.','Type /mcp in Codex to check the server, then try a read-only request.']:['Open ~/.codex/config.toml. Create a backup if the file exists.','Append this section once at the end, or open the Configuration tab and choose “Merge with an existing file”.',(oauth?'Run codex mcp login '+s.id+' to sign in. ':env)+'Restart Codex, then type /mcp to check the server.']
  }[id];
  // Background notes are shown under the list, not as numbered steps.
  const notes=steps.notes=[];
  if(result.link&&!result.direct)notes.push('If '+a.name+' does not open, use the Configuration tab: copy the file for '+a.path+', or choose “Merge with an existing file” if you already have one.');
  if(id==='vscode')notes.push('Using GitHub Copilot outside VS Code? The Copilot CLI reads ~/.copilot/mcp-config.json, which uses an “mcpServers” map. Renaming .vscode/mcp.json will not convert it.');
  if(id==='chatgpt')notes.push('Access depends on your plan and administrator. Some workspaces call this Apps: open Settings, then Apps, then Create.');
  if(id==='claude'&&!result.direct)notes.push('On macOS, the file is in ~/Library/Application Support/Claude/. On Windows, it is in %APPDATA%\\Claude\\.');
  if(id==='cursor'||id==='codex')notes.push('On Windows, “~” means your user folder (%USERPROFILE%).');
  if(cmd?.scope==='user')notes.push('The Configuration tab has the '+a.path+' file for a single project instead.');
  else if(cmd)notes.push('Prefer editing the file? Open the Configuration tab for '+a.path+'.');
  return steps;
}
function guide(steps){return '<ol class="steps">'+steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'+(steps.notes||[]).map(x=>'<p class="hint">'+esc(x)+'</p>').join('')}
function drawSetup(){
  currentProbe?.abort();
  const s=active,a=apps[app],local=isLocal(s),aside=$('#setup');
  aside.innerHTML=`<div class="panel connect">
    <div class="line setupHead"><h2>Connection setup</h2><div class="inline">
    ${s.custom?'<button id="edit" class="textBtn">'+icon('PenLine',15)+'Edit</button>':link(s.docs,'Server docs')}
    <button class="icon mobileClose" aria-label="Close setup">${icon('X',21)}</button></div></div>
    <div class="diagram">
      <div class="end"><div>${logo(s.custom?'custom':s.id)}</div><b>${esc(s.name)}</b></div>
      <div class="connection"><span></span><div>${icon('Plug',19)}</div><span></span></div>
      <div class="end"><div>${logo(app)}</div><b>${a.name}</b></div>
    </div>
    <div class="setupBody">
      <label for="client">Connect to</label><div class="selectBox client">${logo(app)}<select id="client">${appOptions}</select>${icon('ChevronDown',18)}</div>
      ${s.id==='filesystem'?`<label for="folder" class="fileHead">Folder to share</label><div class="folderInput"><input id="folder" value="${esc(folder)}" placeholder="/Users/you/MCP-Demo" spellcheck="false" autocomplete="off"><button id="applyFolder" class="btn">Apply</button></div>`:''}
      <div id="action"></div>
    </div></div>`;
  $('.mobileClose').onclick=hideSetup;
  if(s.custom)$('#edit').onclick=()=>customForm(s);
  $('#client').value=app;
  $('#client').onchange=e=>{app=e.target.value;remember('app',app);drawSetup();$('#client').focus({preventScroll:true})};
  if($('#folder')){
    $('#folder').oninput=()=>{folder=$('#folder').value;$('#action').innerHTML=feedback('Choose Apply to update the configuration.','note')};
    $('#folder').onkeydown=e=>{if(e.key==='Enter')$('#applyFolder').click()};
    $('#applyFolder').onclick=()=>{folder=$('#folder').value.trim();actions()};
  }
  actions();
}
function actions(){
  const el=$('#action'),s=active,a=apps[app],canProbe=built.includes(s)&&!isLocal(s);
  let result,error,cmd=null;
  try{result=setup(s,app,folder);cmd=command(s,app,folder,scope)}catch(e){error=e.message}
  const extra=`<div class="docLine">${link(docsFor(s,app),a.name+' guide')}${canProbe?'<button class="textBtn" id="test">'+icon('Activity',16)+'Test server</button>':s.source?link(s.source,'Source code'):''}</div>`;
  if(error){
    el.innerHTML=feedback(error)+`<p class="hint">${esc(s.note)}</p>`+extra;
  }else{
    const {direct,text,link:uri,variable}=result,cmdFirst=!!cmd&&!uri&&(app==='code'||app==='codex'),steps=orderSteps(s,app,result,cmdFirst?cmd:null);
    // Permission notes come before the main action, never behind a tab.
    const cautions=[variable?`Set ${variable} in the environment that launches ${a.name}. Keep the token itself out of this page.`:'',s.caution||(isLocal(s)?s.note:'')].filter(Boolean);
    let mainBtn,brief='';
    if(direct)mainBtn=`<button class="btn solid wide copyurl">${icon('Copy',17)}Copy server URL</button><a class="btn wide webLink" href="${esc(uri)}" target="_blank" rel="noopener noreferrer">Open ${app==='claude'?'Claude Connectors':'ChatGPT Plugins'}${icon('ExternalLink',16)}</a>`;
    else if(uri){mainBtn=`<a class="btn solid wide" id="launch" href="${esc(uri)}">${icon('ExternalLink',17)}Open in ${a.name}</a>`;brief='Review and approve the install in '+a.name+'.'}
    else if(cmdFirst){mainBtn=`<button class="btn solid wide primaryCmd">${icon('SquareTerminal',17)}Copy command</button>`;brief=cmd.where}
    else mainBtn=`<button class="btn solid wide primaryCopy">${icon('Copy',17)}Copy configuration</button>`;
    const tabs=direct?[]:[['steps','Setup steps'],...(cmd&&!cmdFirst?[['cmd','Command']]:[]),['config','Configuration']];
    el.innerHTML=`
    ${cautions.map(c=>feedback(c,'note')).join('')}
    ${direct?`<label class="fileHead" for="endpoint">Server URL</label><input readonly id="endpoint" value="${esc(text)}">`:''}
    ${cmdFirst&&app==='code'?`<fieldset class="scopePick"><legend>Add for</legend><label><input type="radio" name="scope" value="project"${cmd.scope==='project'?' checked':''}>This project</label><label><input type="radio" name="scope" value="user"${cmd.scope==='user'?' checked':''}${cmd.userOk?'':' disabled'}>All projects</label></fieldset>${cmd.userOk?'':'<p class="hint">Servers that use a token variable can be added to one project only, where Claude Code fills in the variable.</p>'}`:''}
    ${cmdFirst?`<pre class="oneLine" tabindex="0" aria-label="Command"><code>${esc(cmd.text)}</code></pre>`:''}
    <div class="primary">${mainBtn}</div>
    ${brief?'<p class="center brief">'+esc(brief)+'</p>':''}
    <div class="options">
    ${tabs.length?`<div class="tabRow" role="group" aria-label="Setup details">${tabs.map(([k,t])=>`<button class="tab" data-tab="${k}">${t}</button>`).join('')}</div>`:''}
    <div id="instructions" data-pane="steps">${guide(steps)}${!isLocal(s)&&!s.caution?`<p class="hint">${esc(variable&&s.id==='github'?'Use a GitHub personal access token with only the permissions you need.':s.note)}</p>`:''}</div>
    ${cmd&&!cmdFirst?`<div data-pane="cmd"><pre class="oneLine" tabindex="0" aria-label="Command"><code>${esc(cmd.text)}</code></pre><button class="btn wide copyCmd">${icon('Copy',16)}Copy command</button><p class="hint">${esc(cmd.where)} Written for macOS and Linux terminals. On Windows, use the Configuration tab if PowerShell changes the quotes; that gives you the workspace file contents instead.</p></div>`:''}
    ${!direct?`<div id="configTab" data-pane="config"><p class="hint">${esc(a.label||a.name)} file: <b>${esc(a.path)}</b>. For a new file, paste all of this. For an existing file, use the merge button below.</p>${block(text,a.file)}<button id="openTools" class="merge textBtn">${icon('FilePlus2',16)}Merge with an existing file</button></div>`:''}
    </div>
    ${extra}`;
    el.querySelectorAll('input[name=scope]').forEach(r=>r.onchange=()=>{scope=r.value;actions()});
    if(direct){
      $('.copyurl').onclick=e=>copy(text,e.currentTarget);
      $('#endpoint').onclick=e=>e.target.select();
    }else{
      attachBlock(el,text,a.file);
      if($('.primaryCopy'))$('.primaryCopy').onclick=e=>copy(text,e.currentTarget);
      for(const b of $$('.primaryCmd,.copyCmd'))b.onclick=e=>copy(cmd.text,e.currentTarget);
      if($('#launch'))$('#launch').onclick=()=>toast('If the editor stays closed, use the Configuration tab.');
      const show=t=>{
        $$('#action [data-pane]').forEach(p=>p.hidden=p.dataset.pane!==t);
        $$('.tab').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===t));
      };
      $$('.tab').forEach(b=>b.onclick=()=>show(b.dataset.tab));
      show('steps');
      $('#openTools').onclick=()=>{hideSetup();$('#target').value=app;targetChosen=true;selected=new Set([s.id]);$('#toolPath').value=folder;drawTools();location.hash='tools'};
    }
  }
  if($('#test'))$('#test').onclick=()=>testServer(s);
}
function testServer(s){
  if(!built.includes(s)||!s.url)return;
  const m=modal('Test '+s.name,`<p>This check contacts the provider from your browser without signing in. It requests the list of tools and does not run them. Your browser still shares normal connection details, such as your IP address, with the provider.</p><code class="endpoint">${esc(s.url)}</code><p class="hint">Some providers refuse browser checks. Your AI app may still connect.</p><div aria-live="polite" id="probeResponse"></div><button class="btn solid wide" id="runTest">Run check</button>`);
  m.onclose=()=>{currentProbe?.abort();m.onclose=null};
  const b=$('#runTest'),out=$('#probeResponse');
  b.onclick=async()=>{
    const controller=currentProbe=new AbortController();
    b.disabled=true;b.textContent='Checking…';out.innerHTML='';
    const r=await probe(s.url,controller.signal);
    if(controller.signal.aborted||!m.open)return;
    out.innerHTML=feedback(r.message,r.state==='ok'?'good':r.state==='auth'?'note':'warn')+(r.name?'<p>Server name: <b>'+esc(r.name)+'</b></p>':'')+(r.tools?.length?'<ul class="toolNames">'+r.tools.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':'');
    b.disabled=false;b.textContent='Check again';
  };
}


function customForm(old){
  const m=modal(old?'Edit custom server':'Add custom server',`
  <p class="hint">Use a server you trust. Custom settings last until you reload this tab. Keep secrets out of all fields.</p>
  <form id="custom" autocomplete="off">
    <label for="nickname">Server name</label><input id="nickname" placeholder="Research notes" maxlength="44" required>
    <label for="kind">Connection</label><div class="selectBox"><select id="kind"><option value="http">Remote · Streamable HTTP</option><option value="stdio">Local · stdio</option></select>${icon('ChevronDown')}</div>
    <div id="remoteFields">
      <label for="url">MCP server URL</label><input id="url" placeholder="https://example.com/mcp" spellcheck="false" type="text" maxlength="700">
      <label for="auth">Authentication</label><div class="selectBox"><select id="auth"><option value="oauth">Sign in via OAuth</option><option value="none">No sign-in</option><option value="token">Bearer token from environment</option></select>${icon('ChevronDown')}</div>
      <div id="variable" hidden><label for="var">Environment variable name</label><input id="var" maxlength="72" placeholder="MY_MCP_TOKEN"><p class="hint">Enter only the variable name. Set its value outside this app.</p></div>
    </div>
    <div id="localFields" hidden>
      <label for="cmd">Executable</label><input id="cmd" placeholder="node" maxlength="600" spellcheck="false">
      <label for="args">Arguments <span class="muted">· one per line</span></label><textarea id="args" placeholder="/Users/you/server.js" rows="3" spellcheck="false" maxlength="6000"></textarea>
      <p class="hint">Your AI app can run this program with your permissions. Check the source and arguments first. MCP Dock never runs local commands.</p>
    </div>
    <div id="customError" role="alert"></div>
    <button type="submit" class="btn solid wide">${old?'Update server':'Add server'}</button>
  </form>`);
  const field=sel=>m.querySelector(sel);
  function showFields(){
    const remote=field('#kind').value==='http';
    field('#remoteFields').hidden=!remote;field('#localFields').hidden=remote;
    field('#variable').hidden=field('#auth').value!=='token';
  }
  if(old){
    for(const [key,v] of Object.entries({nickname:old.name,kind:old.transport,url:old.url,auth:old.auth,var:old.envName,cmd:old.command,args:old.args?.join('\n')}))field('#'+key).value=v||'';
    showFields();
  }
  field('#kind').onchange=field('#auth').onchange=showFields;
  field('#nickname').focus();
  field('#custom').onsubmit=e=>{
    e.preventDefault();
    try{
      const val=sel=>field('#'+sel).value.trim(),name=val('nickname');
      if(!name)throw Error('Name the server first.');
      const id=old?.id||name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'server-'+(custom.length+1);
      checkId(id);
      if(!old&&dup(id))throw Error('This name is in use. Pick another name.');
      const s={id,name,custom:true,category:'Custom',transport:val('kind'),note:'Verify the provider and permissions before enabling any tools. This entry is available only in this tab.'};
      if(!isLocal(s)){
        s.url=checkUrl(val('url')).url;s.auth=val('auth');s.description=new URL(s.url).hostname;
        if(s.auth==='token'){s.envName=val('var');if(!s.envName)throw Error('Enter the environment variable name.')}
      }else{
        s.command=val('cmd');s.args=val('args').split(/\r?\n/).filter(i=>i.length);s.auth='none';
        checkLocal(s.command,s.args);s.description='Local command · '+s.command;
      }
      setup(s,'cursor');
      if(old)custom[custom.indexOf(old)]=s;else custom.unshift(s);
      active=s;m.close();resetSearch();
      if(mode==='tools'){
        const t=$('#target').value;
        drawTools();
        if(allowedTool(s,t)){selected.add(s.id);drawTools();toast(name+' selected for '+apps[t].name)}
        else $('#validMsg').innerHTML=feedback(name+' was added, but '+apps[t].name+' connects remote servers through Customize › Connectors, not a file. Open it in the catalog for connection steps, or choose another app above to build a file.','note');
      }else{
        if(mode==='saved'&&!isSaved(s.id))saved.push(s.id);
        drawCards();drawSetup();showSetup();
      }
    }catch(err){field('#customError').innerHTML=feedback(err.message)}
  };
}
$$('.customBtn').forEach(b=>b.onclick=()=>customForm());
let selected=new Set(),targetChosen=false,loadedName='';
$('#target').innerHTML=Object.entries(apps).filter(([id])=>anyTool(id)).map(([id,c])=>'<option value="'+id+'">'+(c.label||c.name)+(id==='claude'?' · local only':'')+'</option>').join('');
$('#target').value=anyTool(app)?app:'vscode';
function clearOutput(){
  $('#output').innerHTML=`<div class="empty"><span>${icon('FileCode2',33)}</span><h3>Your configuration will appear here</h3><p>Select servers and choose Build configuration. Leave Existing configuration blank to start a new file.</p></div>`;
  $('#clearOutput').hidden=true;
}
function invalidate(){$('#validMsg').innerHTML='';clearOutput()}
function drawTools(){
  const id=$('#target').value,candidates=servers().filter(s=>allowedTool(s,id));
  selected=new Set([...selected].filter(k=>candidates.find(s=>s.id===k)));
  $('#paste').placeholder=id==='codex'?'# Existing config.toml\n[mcp_servers.example]\nurl = "https://example.org/mcp"':'{\n  "'+table(id)+'": {}\n}';
  $('#toolTip').textContent=id==='claude'?'Claude Desktop adds remote servers through Customize › Connectors. Only local servers are listed here; use the catalog for the rest.':'Choose one or more. Existing entries with the same name will block the merge.';
  $('#targetNote').hidden=!(app==='chatgpt'&&!targetChosen);
  $('#targetNote').innerHTML=feedback('ChatGPT connects through its own Plugins screen and has no settings file. Choose which app’s file to build here, or use the catalog for ChatGPT steps.','note');
  $('#choices').innerHTML=candidates.map(s=>`<label class="choice"><input type="checkbox" value="${s.id}" ${selected.has(s.id)?'checked':''}>${logo(s.custom?'custom':s.id)}<span>${esc(s.name)}</span></label>`).join('');
  $('#folderTool').hidden=!selected.has('filesystem');
  invalidate();
}
$('#choices').onchange=e=>{
  const b=e.target;if(b.checked)selected.add(b.value);else selected.delete(b.value);
  $('#folderTool').hidden=!selected.has('filesystem');clearOutput();
};
$('#paste').oninput=()=>{loadedName='';invalidate()};$('#toolPath').oninput=clearOutput;
$('#deselect').onclick=()=>{selected.clear();drawTools()};
$('#clearFile').onclick=()=>{$('#paste').value='';invalidate()};
$('#target').onchange=()=>{targetChosen=true;drawTools()};
$('#clearOutput').onclick=clearOutput;
$('#openFile').onclick=()=>$('#upload').click();
$('#upload').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  // Drop any earlier result at once, so a stale download is never left beside a failed import.
  clearOutput();$('#validMsg').innerHTML='';
  const build=$('#combine');build.disabled=true;
  try{
    if(file.size>800000)throw Error('it is larger than 800 KB');
    const body=await file.text();
    if(body.length>200000||body.includes('\u0000'))throw Error('it is not a plain text file under 200,000 characters');
    $('#paste').value=body;loadedName=file.name;invalidate();$('#validate').click();
  }catch(err){
    const kept=$('#paste').value.trim()?(loadedName?' The input still holds “'+loadedName+'”.':' The input still holds your earlier text.'):'';
    $('#validMsg').innerHTML=feedback('Could not use “'+file.name+'”: '+err.message+'.'+kept);
  }finally{build.disabled=false}
};
$('#validate').onclick=()=>{
  const el=$('#validMsg');
  try{
    const {names,key}=inspect($('#paste').value,$('#target').value);
    el.innerHTML=names.length?feedback('Basic checks passed for '+names.length+' server'+(names.length===1?'':'s')+'. Authentication and availability still need verification.','good'):feedback('The file parses, but there are no servers in “'+key+'”. Add servers below.','note');
  }catch(err){el.innerHTML=feedback(err.message)}
};
$('#combine').onclick=()=>{
  const el=$('#output'),id=$('#target').value,a=apps[id],file=a.file,existing=$('#paste').value.trim()!=='';
  try{
    const items=[...selected].map(k=>({s:find(k),folder:$('#toolPath').value}));
    const text=combine($('#paste').value,id,items),total=inspect(text,id).names.length;
    const extra=existing?additions(id,items):'';
    const notes=items.map(({s,folder})=>{
      const data=setup(s,id,folder);
      if(data.variable)return 'Set '+data.variable+' in the environment that launches '+a.name+' before you open it.';
      if(s.caution)return s.name+': '+s.caution;
      if(isLocal(s))return s.name+': '+s.note;
      return '';
    }).filter(Boolean);
    const addFile=file.replace(/^\./,'').replace(/(\.[a-z]+)$/,'-additions$1');
    // Permission notes and the redaction warning come before anything can be downloaded.
    el.innerHTML=feedback('Added '+items.length+' server'+(items.length===1?'':'s')+'. The '+(existing?'merged file':'file')+' contains '+total+' server'+(total===1?'':'s')+'.','good')
      +notes.map(x=>feedback(x,'note')).join('')
      +(existing?feedback('Keep your original file. If you removed credentials or settings from this copy, copy only the new server entries into the original on your device. Never replace a working file with the redacted copy.','warn')
        +`<h3 class="outHead">New entries only</h3><p class="hint">Copy these into the “${esc(table(id))}” section of your original ${esc(a.path)}.</p>`+block(extra,addFile,'additions')
        +`<button id="saveAdditions" class="btn wide solid">${icon('Download',18)}Download new entries</button><h3 class="outHead">Full merged copy</h3>`:'')
      +block(text,file,'merged')+`<button id="saveMerged" class="btn wide ${existing?'':'solid'}">${icon('Download',18)}Download ${existing?'merged copy':'file'}</button><p class="hint">${existing?'Use the merged copy only if nothing was removed from your pasted file. If you removed or replaced anything, copy the new entries only. Back up <b>'+esc(a.path)+'</b> before you change it, and check any inline comments after merging. ':'Save it as <b>'+esc(a.path)+'</b>. '}Restart ${esc(a.name)} and sign in if asked.</p>`+link(a.docs,'Installation guide');
    if(existing){const add=el.querySelector('.codebox.additions');add.querySelector('.down').onclick=()=>save(extra+'\n',addFile);add.querySelector('.copy').onclick=e=>copy(extra,e.currentTarget);$('#saveAdditions').onclick=()=>save(extra+'\n',addFile)}
    const merged=el.querySelector('.codebox.merged');
    merged.querySelector('.down').onclick=()=>save(text+'\n',file);
    merged.querySelector('.copy').onclick=e=>copy(text,e.currentTarget);
    $('#saveMerged').onclick=()=>save(text+'\n',file);
  }catch(err){el.innerHTML=feedback(err.message)}
  $('#clearOutput').hidden=false;$('#review').scrollIntoView({block:'nearest'});
};
function tryLearn(){
  if($('#modal').open)$('#modal').close();
  active=find('microsoft-learn');resetSearch();
  if(mode!=='catalog'){window.addEventListener('hashchange',()=>showSetup(),{once:true});location.hash='catalog'}
  else{route();showSetup()}
}
// First visit: one question, then straight to a working example in that app.
function start(){
  const m=modal('Connect your AI app in three steps',`<ol class="startSteps"><li class="now"><b>Pick the app you use</b></li><li>Pick a server</li><li>Follow one action</li></ol>
  <div class="appGrid" role="group" aria-label="Your AI app">${Object.entries(apps).map(([id,a])=>`<button class="appPick" data-app="${id}" aria-pressed="${id===app}">${logo(id)}<span>${esc(a.name)}</span></button>`).join('')}</div>
  <p class="hint">You can change this at any time in “Connect to”. Nothing is installed until you approve it in your app.</p>`,'start');
  m.querySelector('.appGrid').onclick=e=>{
    const b=e.target.closest('[data-app]');if(!b)return;
    app=b.dataset.app;remember('app',app);remember('started',true);
    m.querySelector('.modalBody').innerHTML=`<ol class="startSteps"><li class="done">${esc(apps[app].name)}</li><li class="now"><b>Pick a server</b></li><li>Follow one action</li></ol>
    <p>Start with <b>Microsoft Learn</b>. It is free, needs no account and only reads public documentation, so it is a low-risk first test.</p>
    <button class="btn solid wide" id="startLearn">${logo('microsoft-learn')}Set up Microsoft Learn in ${esc(apps[app].name)}</button>
    <button class="btn wide" id="startBrowse">${icon('LayoutGrid',17)}Browse all servers</button>`;
    $('#startLearn').onclick=tryLearn;
    $('#startBrowse').onclick=()=>{m.close();if(mode!=='catalog')location.hash='catalog';else{drawSetup()}$('#search').focus()};
  };
  m.addEventListener('close',()=>{remember('started',true);if(mode!=='tools')drawSetup()},{once:true});
}
$('#help').onclick=()=>{
  modal('Quick guide',`<p>MCP lets your AI app use tools from other services. MCP Dock prepares the connection and leaves you in control of what gets installed.</p>
  <button class="btn wide" id="restart">${icon('Plug',17)}Start the three-step setup</button>
  <h3>Try it without a new account</h3>
  ${guide(['Choose Microsoft Learn in the catalog and select your AI app under “Connect to”.','VS Code or Cursor: choose Open in VS Code or Open in Cursor, review the server and approve it. Claude Code or Codex: copy the one-line command and paste it in a terminal, or use the file on the Configuration tab. ChatGPT or Claude Desktop: choose Copy server URL and follow the connector steps.','Ask your assistant to find a Microsoft Learn guide to building a web app. Check which tool it used.'])}
  <button class="btn solid wide" id="tryLearn">${logo('microsoft-learn')}Try Microsoft Learn</button>
  <h3>Already have a settings file?</h3><p>Open Config tools, pick your app and the servers to add, then choose Build configuration. If you paste a copy with secrets removed, choose <b>Download new entries</b> and copy them into your original file. Never replace a working file with the redacted copy.</p>
  <h3>What stays in this browser?</h3><p>Setup runs in this tab. Only bookmarks for catalog servers, the last app, layout, theme and whether you have seen the start screen are saved in this browser. Custom entries and pasted files disappear when you reload.</p>
  <p>The Test server button contacts the selected provider from your browser without signing in. It requests the list of tools and does not run them. Your browser still shares normal connection details, such as your IP address, with the provider. Providers may refuse browser checks. Always check sign-in and permissions in your AI app before you approve a connection.</p>
  <button id="getOffline" class="btn wide">${icon('Download',17)}Download offline app</button>`);
  $('#restart').onclick=start;
  $('#tryLearn').onclick=tryLearn;
  $('#getOffline').onclick=offline;
};
function offline(){
  save(cleanHTML,'MCP-Dock.html','text/html');
  const m=$('#modal');
  if(m.open)m.close();
  toast('Open the downloaded HTML in your browser. Live checks need internet.');
}
$('#offline').onclick=offline;
$('#about').onclick=()=>modal('About MCP Dock',`<p>MCP Dock 1.1 helps you prepare settings for Model Context Protocol servers. It is independent of the listed providers. Product names and marks belong to their owners.</p>
<p>The app uses the ${link('https://github.com/modelcontextprotocol/typescript-sdk','MCP TypeScript SDK')}, ${link('https://github.com/microsoft/node-jsonc-parser','Microsoft JSONC parser')} and ${link('https://github.com/squirrelchat/smol-toml','smol-toml')}. Server availability and sign-in depend on each provider, plan and workspace.</p><h3>Open-source notices</h3><pre class="notices">${esc(licenses)}</pre>`);
function route(){
  mode=['saved','tools'].includes(location.hash.slice(1))?location.hash.slice(1):'catalog';
  hideSetup();
  for(const id of ['catalog','saved','tools']){
    const a=$('#'+id+'Nav');
    if(mode===id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  $('#browse').hidden=mode==='tools';$('#tools').hidden=mode!=='tools';
  $('#pageTitle').textContent=mode==='catalog'?'Server catalog':'Saved servers';
  $('#introText').textContent=mode==='catalog'?'Choose an MCP server to set it up in your AI app.':'Your bookmarks in this browser. Custom servers last for this tab.';
  resetSearch();
  if(mode==='saved'&&saved.length&&!isSaved(active.id))active=find(saved[0]);
  if(mode!=='tools'){drawCards();drawSetup()}
  else {if(!selected.size&&!$('#paste').value)$('#target').value=anyTool(app)?app:'vscode';drawTools()}
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
route();
if(!read('started',false)&&!location.hash)start();

