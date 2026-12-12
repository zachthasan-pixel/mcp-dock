import {parseTree, printParseErrorCode, modify, applyEdits} from 'jsonc-parser';
import {parse as readTOML, stringify as writeTOML} from 'smol-toml';

export const apps = {
  vscode: {name:'VS Code',label:'VS Code · editor-managed workspace',file:'mcp.json',path:'.vscode/mcp.json',docs:'https://code.visualstudio.com/docs/agents/reference/mcp-configuration'},
  cursor: {name:'Cursor',file:'mcp.json',path:'~/.cursor/mcp.json',docs:'https://cursor.com/docs/context/mcp'},
  chatgpt: {name:'ChatGPT',link:'https://chatgpt.com/plugins',docs:'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt'},
  claude: {name:'Claude Desktop',link:'https://claude.ai/customize/connectors',file:'claude_desktop_config.json',path:'claude_desktop_config.json',docs:'https://modelcontextprotocol.io/docs/develop/connect-local-servers'},
  code: {name:'Claude Code',file:'.mcp.json',path:'.mcp.json',docs:'https://code.claude.com/docs/en/mcp'},
  codex: {name:'Codex',file:'config.toml',path:'~/.codex/config.toml',docs:'https://developers.openai.com/codex/mcp'}
};
export const table = id => id==='vscode'?'servers':id==='codex'?'mcp_servers':'mcpServers';
const bad = k => ['__proto__','constructor','prototype'].includes(k);
const fail = m => {throw new Error(m)};
const record = x => x!==null && typeof x==='object' && !Array.isArray(x) && [Object.prototype,null].includes(Object.getPrototypeOf(x));
const varName = v => typeof v==='string' && /^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(v);
const tokenPattern = /(?<![A-Za-z0-9])(?:gh[pousr]_|github_pat_|sk-(?:proj-|ant-)?|sk_live_|rk_live_|xox[baprs]-)[a-zA-Z0-9_-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY|Bearer\s+(?!\$\{)\S{6,}/i;
export function checkUrl(input){
  let u;
  try {u = new URL(input)} catch {fail('Enter a full server URL, including https://.')}
  if(!/^https?:\/\/[^/]/i.test(input)||/[\s\\]/.test(input)) fail('Enter a complete URL that starts with https:// (or http:// on localhost) and has no spaces or backslashes.');
  const loop=['localhost','127.0.0.1','[::1]'].includes(u.hostname);
  if(!loop&&!u.hostname.startsWith('[')){
    const labels=u.hostname.replace(/\.$/,'').split('.');
    if(labels.length<2||labels.some(l=>!/^(?!-)[a-z0-9-]{1,63}(?<!-)$/i.test(l))||/^\d+$/.test(labels.at(-1))&&labels.length!==4) fail('Check the server address. Each part of the host name needs letters or digits, for example docs.example.org.');
  }
  if(!loop && u.protocol!=='https:') fail('Use HTTPS, or HTTP on localhost for development.');
  if(u.username || u.password || input.includes('?') || input.includes('#') || tokenPattern.test(input)) fail('Remove credentials, query strings and fragments from the URL. Keep keys in your AI app.');
  return {loop,url:input};
}
export function checkId(id){
  if(typeof id!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(id) || bad(id)) fail('Use a short unique ID with letters, digits, dashes or underscores.');
  if(tokenPattern.test(id)) fail('This ID looks like an access key. Choose a plain, descriptive ID.');
}
export function checkLocal(command,args){
  if(!command?.trim() || !(/^([a-zA-Z]:[\\/]|\/)/.test(command) || /^[\w.+-]+$/.test(command)) || /[<>"|;&`\r\n]/.test(command)) fail('Enter only an executable name or its absolute path. Put arguments on separate lines.');
  if(!Array.isArray(args)||args.some(x=>typeof x!=='string')) fail('Arguments must be a list of strings.');
  if(tokenPattern.test(JSON.stringify(args)) || args.some(x=>/^--?(password|token|api[-_]key|secret)(=|$)/i.test(x))) fail('Remove any secret arguments. Set credentials outside MCP Dock.');
}
export function checkFolder(p){
  const x=p.trim();
  if(!/^(?:\/|[a-zA-Z]:[\\/])[^/\\]/.test(x) || /(?:^|[\\/])\.{1,2}(?:[\\/]|$)|[\x00-\x1f"|<>;&`$%*?]/.test(x)) fail('Choose an absolute path to a dedicated subfolder. Avoid wildcards and variables.');
  return x;
}
export function authFor(s,id){
  return !s.custom&&s.id==='github'&&id==='vscode'?'oauth':s.auth;
}
export function setup(s,id,folder=''){
  checkId(s.id);
  const remote=s.transport==='http', app=apps[id];
  const auth=authFor(s,id), token=auth==='token', variable=s.envName||'GITHUB_PAT_TOKEN';
  const direct=id==='chatgpt'||(id==='claude'&&remote);
  if(!remote&&id==='chatgpt') fail('ChatGPT needs a publicly reachable remote server. Choose another app for a local command.');
  if(remote){
    const {loop}=checkUrl(s.url);
    if(direct&&(loop||/^(?:0\.|10\.|127\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.|\[|localhost$)|\.(local|localhost|internal)$/i.test(new URL(s.url).hostname.replace(/\.$/,'')))) fail('This app connects from the cloud. Use a publicly reachable HTTPS server or select a local editor.');
    if(token&&(tokenPattern.test(variable)||!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(variable)))fail('Enter a valid environment variable name.');
  }else checkLocal(s.command,s.args);
  if(direct&&token) fail(s.id==='github'?'Use the built-in GitHub integration in this app. For the GitHub MCP endpoint, select VS Code for browser sign-in or a client that accepts a token variable.':'This path needs a client that accepts your bearer token variable. Select an editor, Claude Code or Codex.');
  if(direct)return {direct:true,text:s.url,auth,link:app.link};
  const entry={};
  if(['vscode','code'].includes(id)||(!remote&&id==='cursor'))entry.type=s.transport;
  if(remote) {
    entry.url=s.url;
    if(token){
      if(id==='codex')entry.bearer_token_env_var=variable;
      else entry.headers={Authorization:'Bearer '+ '$'+'{'+(id==='code'?'':'env:')+variable+'}'};
    }
  }else{
    entry.command=s.command;
    entry.args=s.args.map(a=>a==='{{folder}}'?checkFolder(folder):a);
  }
  const obj={[table(id)]:{[s.id]:entry}};
  const text=id==='codex'?writeTOML(obj).trim():JSON.stringify(obj,null,2);
  let link='';
  if(!s.custom&&remote){
    if(id==='vscode')link='vscode:mcp/install?'+encodeURIComponent(JSON.stringify({name:s.id,...entry}));
    if(id==='cursor')link='cursor://anysphere.cursor-deeplink/mcp/install?name='+encodeURIComponent(s.id)+'&config='+encodeURIComponent(btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(entry)))));
  }
  return {text,entry,link,auth,variable:token?variable:null,direct:false};
}

function parseJson(text,jsonc){
  const errors=[];
  let tree;
  try {tree=parseTree(text,errors,{allowTrailingComma:jsonc,disallowComments:!jsonc})}
  catch {fail('The configuration is nested too deeply.')}
  if(errors.length||!tree){
    const e=errors[0]||{offset:0,error:4},line=text.slice(0,e.offset).split('\n').length;
    const what=printParseErrorCode(e.error).replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase();
    fail('Line '+line+' — '+what+'. Check commas, brackets and double quotes.'+(jsonc?'':' This app needs strict JSON.'));
  }
  function unpack(n,level){
    if(level>45)fail('The configuration is nested too deeply.');
    if(n.type==='object'){
      const o=Object.create(null);
      for(const pair of n.children){
        const [key,val]=pair.children;
        if(bad(key.value))fail('Remove reserved property names before merging.');
        if(Object.hasOwn(o,key.value))fail('A key is repeated on line '+text.slice(0,key.offset).split('\n').length+'. Give each entry a unique name.');
        o[key.value]=unpack(val,level+1);
      }
      return o;
    }
    if(n.type==='array')return n.children.map(c=>unpack(c,level+1));
    return n.value;
  }
  return unpack(tree,0);
}
// Fields whose values are environment variable names, not secrets.
const nameFields=new Set(['env_http_headers','bearer_token_env_var','env_vars']);
function screen(o,depth=0,names=false){
  if(depth>45)fail('Too many nested values.');
  if(typeof o==='string' && tokenPattern.test(o))fail('This file may contain a secret. Use a variable reference in a redacted copy.');
  if(!o||typeof o!=='object')return;
  for(const [k,v] of Object.entries(o)){
    if(bad(k))fail('Reserved property names are unsupported.');
    const isName=names||nameFields.has(k);
    // The exemption covers real variable names only, so a literal value is still caught.
    if(!(isName&&varName(v)) && typeof v==='string' && /(?:password|secret|api[_-]?key|token|authorization)$/i.test(k) && v && !/^(Bearer\s+)?\$\{[^}]+\}$/i.test(v)) fail('A credential may be present in “'+k+'”. Use a variable reference in a redacted copy.');
    screen(v,depth+1,isName);
  }
}
export function inspect(text,id){
  if(text.length>200000)fail('Choose a configuration of 200,000 characters or fewer.');
  if(!text.trim())fail('Paste or open a configuration first.');
  if(tokenPattern.test(text))fail('Remove possible secrets from this file, including comments.');
  let data;
  if(id==='codex'){
    try{data=readTOML(text)}catch(e){fail('Invalid TOML'+(e.line?' on line '+e.line:'')+'. Check table names, quotes and duplicate entries.')}
  }else data=parseJson(text,id==='vscode');
  if(!record(data))fail('The root of the configuration must be an object.');
  screen(data);
  const key=table(id);
  if(['servers','mcpServers','mcp_servers'].some(k=>k!==key&&Object.hasOwn(data,k)))fail('Wrong format for '+apps[id].name+'. It expects “'+key+'”. Switch the app or use its configuration file.');
  if(key in data&&!record(data[key]))fail('“'+key+'” must be an object with named servers.');
  const servers=data[key]||{},names=Object.keys(servers);
  if(names.length>250)fail('Check up to 250 entries at a time.');
  for(const [name,cfg] of Object.entries(servers)){
    if(!name.trim()||!record(cfg))fail('Each server needs a name and a settings object.');
    const http=Object.hasOwn(cfg,'url'),local=Object.hasOwn(cfg,'command');
    if(http===local)fail('Each server needs exactly one URL or local command.');
    if(http){
      if(id==='claude')fail('Add remote servers in Claude Desktop under Customize › Connectors. This file is for local commands.');
      if(typeof cfg.url!=='string')fail('The server URL must be text.');
      checkUrl(cfg.url);
      if((id==='code'&&!Object.hasOwn(cfg,'type'))||(Object.hasOwn(cfg,'type')&&!['http','sse','streamable-http'].includes(cfg.type)))fail('A remote entry needs the correct transport type, such as “http”.');
    }else {
      if(typeof cfg.command!=='string'||!cfg.command.trim())fail('Local commands cannot be empty.');
      if(Object.hasOwn(cfg,'type')&&cfg.type!=='stdio')fail('Local commands must use stdio.');
      if('args' in cfg&&(!Array.isArray(cfg.args)||cfg.args.some(x=>typeof x!=='string')))fail('Arguments must be a list of strings.');
    }
    if(id==='vscode'&&!Object.hasOwn(cfg,'type'))fail('Set the transport type to “http” or “stdio” for VS Code.');
    if(Array.isArray(cfg.args)&&cfg.args.some(x=>/^--?(password|token|api[-_]key|secret)(=|$)/i.test(x)))fail('Remove possible secret arguments from your file.');
    for(const k of ['headers','env','http_headers','env_http_headers']){
      if(k in cfg&&(!record(cfg[k])||Object.values(cfg[k]).some(v=>typeof v!=='string')))fail('“'+k+'” must be an object (table) of names and text values.');
    }
    if('env_http_headers' in cfg&&!Object.values(cfg.env_http_headers).every(varName))fail('Each env_http_headers value must be an environment variable name, such as NOTES_AUTH.');
    if('bearer_token_env_var' in cfg&&!varName(cfg.bearer_token_env_var))fail('bearer_token_env_var must be an environment variable name, such as MY_TOKEN.');
    if('env_vars' in cfg&&(!Array.isArray(cfg.env_vars)||!cfg.env_vars.every(varName)))fail('env_vars must be a list of environment variable names.');
  }
  return {names,servers,key};
}
// The new entries alone, as a fresh document, for copying into an original file by hand.
export function additions(id,items){
  return combine('',id,items);
}
export function combine(text,id,items){
  const initial=text.trim()?text:(id==='codex'?'':'{}'),key=table(id);
  const before=initial?inspect(initial,id):{names:[]};
  let merged=initial;
  const keys=new Set(before.names);
  if(!items.length)fail('Select at least one server to add.');
  for(const {s,folder} of items){
    if(keys.has(s.id))fail('“'+s.id+'” already exists. Deselect it to keep the current entry. Nothing was replaced.');
    keys.add(s.id);
    const cfg=setup(s,id,folder);
    if(cfg.direct)fail(s.name+' is added in your app, not in a file. In ChatGPT, open Plugins. In Claude Desktop, open Customize › Connectors.');
    if(id==='codex')merged+=(merged?(merged.endsWith('\n')?'\n':'\n\n'):'')+cfg.text+'\n';
    else merged=applyEdits(merged,modify(merged,[key,s.id],cfg.entry,{formattingOptions:{insertSpaces:true,tabSize:2,eol:initial.includes('\r\n')?'\r\n':'\n'}}));
  }
  const result=inspect(merged,id);
  if(result.names.length!==keys.size||!result.names.every(k=>keys.has(k))) fail('Could not confirm the merged file. Keep your original.');
  return merged;
}

// One terminal command that asks the client itself to add the server, so no file is edited by hand.
// Single quotes keep ${VAR} references literal, so a token value never lands in the command or the file.
export const quote = a => /^[A-Za-z0-9_@%+=:,./-]+$/.test(a) ? a : "'" + a.replace(/'/g, "'\\''") + "'";
export function command(s,id,folder='',want='project'){
  if(!['code','codex','vscode'].includes(id))return null;
  const r=setup(s,id,folder);
  if(r.direct)return null;
  const e=r.entry,remote=s.transport==='http',q=quote;
  if(id==='code'){
    const head=remote&&e.headers?' --header '+q('Authorization: '+e.headers.Authorization):'';
    // Project scope writes .mcp.json, the same file as the Configuration tab, where ${VAR} expansion is documented.
    // So a server with a token variable stays project-scoped; others may be added for all projects (user scope).
    const userOk=!head,scope=want==='user'&&userOk?'user':'project';
    return {text:remote?`claude mcp add --scope ${scope} --transport http ${q(s.id)} ${q(e.url)}${head}`:`claude mcp add --scope ${scope} ${q(s.id)} -- ${[e.command,...e.args].map(q).join(' ')}`,
      scope,userOk,
      where:scope==='user'?'Adds the server for all your projects, saved in ~/.claude.json. Run it from any folder.':'Writes the server to .mcp.json in your project folder. Run it from that folder.'};
  }
  if(id==='codex'){
    const tok=e.bearer_token_env_var?' --bearer-token-env-var '+q(e.bearer_token_env_var):'';
    return {text:remote?`codex mcp add ${q(s.id)} --url ${q(e.url)}${tok}`:`codex mcp add ${q(s.id)} -- ${[e.command,...e.args].map(q).join(' ')}`,
      where:'Adds the server to ~/.codex/config.toml without touching other entries.'};
  }
  return {text:'code --add-mcp '+q(JSON.stringify({name:s.id,...e})),
    where:'Adds the server to your VS Code user profile. Needs the “code” command on your PATH.'};
}
