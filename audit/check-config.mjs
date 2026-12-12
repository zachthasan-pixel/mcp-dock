// Read-only config examples. Use Node.js 24. Pass the extracted source directory.
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const project=resolve(process.argv[2]||'source');
const load=path=>import(pathToFileURL(join(project,'src',path)).href);
await load('recipes.js');
const {setup,combine,inspect,apps}=await load('engine.js');
const outputs=[];
const run=(id,label,probe,expected)=>{
  let actual;try{actual=probe()}catch(e){actual='Rejected: '+e.message}
  outputs.push({id,label,actual,expected});
};
const recipes=globalThis.RECIPES;
const byID=k=>recipes.find(s=>s.id===k);
const item={s:byID('notion')};
const url='https://example.org/mcp';
const cursor=o=>JSON.stringify({mcpServers:{notes:o}});
const codex='[mcp_servers.notes]\nurl = "https://example.org/mcp"\n';
run('D01','Redacted input plus Notion',()=>{
 const output=combine(cursor({url,headers:{Authorization:''}}),'cursor',[item]);
 return {servers:Object.keys(JSON.parse(output).mcpServers),authorization:JSON.parse(output).mcpServers.notes.headers.Authorization};
},'Preserve the redaction. Warn users to transfer only new entries to the original.');
run('D03','Complete copied document inserted as an entry',()=>inspect(JSON.stringify({mcpServers:JSON.parse(setup(item.s,'cursor').text)}),'cursor').names,'Reject nested wrappers and explain the distinction in the UI.');
run('D05','VS Code output map',()=>Object.keys(JSON.parse(setup(item.s,'vscode').text)),'Label this as editor-managed workspace output.');
for(const [label,raw] of [
 ['Valid indirect header','env_http_headers = { Authorization = "NOTES_AUTH" }'],
 ['Invalid numeric variable name','bearer_token_env_var = 324'],
 ['Invalid date as a header table','http_headers = 1979-05-27'],
 ['Control, valid variable name','bearer_token_env_var = "NOTES_TOKEN"']
])run('D07',label,()=>inspect(codex+raw,'codex').names,label.startsWith('Invalid')?'Reject':'Accept');
run('D08','Harmless name',()=>setup({...item.s,id:'task-management',url,custom:true},'cursor').text,'Accept');
for (const id of ['cursor','vscode','code','claude','codex']) {
 const folder='/Users/demo/task-management',s=byID('filesystem');
 run('D08','Individual file, '+id,()=>setup(s,id,folder).entry.args.at(-1),'Accept');
 run('D08','Batch build, '+id,()=>inspect(combine('',id,[{s,folder}]),id).names,'Accept');
}
run('D09','Malformed host, no network request',()=>setup({...item.s,custom:true,url:'https://docs..org/mcp'},'chatgpt').text,'Reject');
run('D09','Boolean transport',()=>inspect(cursor({url,type:false}),'cursor').names,'Reject');
const matrix=[];
for(const id of Object.keys(apps))for(const s of recipes){
 let outcome;
 try{const c=setup(s,id,'/Users/demo/MCP-Demo');if(c.direct)outcome='URL';else{inspect(c.text,id);outcome='file'}}catch(e){outcome='blocked'}
 matrix.push({client:id,server:s.id,outcome});
}
console.log(JSON.stringify({observations:outputs,summary:Object.fromEntries(['file','URL','blocked'].map(k=>[k,matrix.filter(x=>x.outcome===k).length])),matrix},null,2));

