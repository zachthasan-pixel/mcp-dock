// D12: the packager must refuse a page without its application script, in normal and optimized Python.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const python = ['python3','python'].find(p => spawnSync(p,['--version']).status === 0);
const root = path.resolve(import.meta.dirname, '..');

function fixture(html){
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'dock-release-'));
  for (const f of ['release.py','README.md','package.json','package-lock.json','build.js']) fs.copyFileSync(path.join(root,f), path.join(dir,f));
  for (const d of ['src','assets','tests']) fs.cpSync(path.join(root,d), path.join(dir,d), {recursive:true});
  fs.mkdirSync(path.join(dir,'dist'));
  fs.writeFileSync(path.join(dir,'dist/index.html'), html);
  return dir;
}

test('release.py rejects a missing script under python and python -O', {skip: !python && 'Python not found'}, () => {
  for (const flags of [[],['-O']]) {
    const dir = fixture('<!doctype html><html><body>No script</body></html>');
    const r = spawnSync(python, [...flags,'-I','release.py'], {cwd:dir, encoding:'utf8'});
    assert.equal(r.status, 1, flags.join(' ') + ' ' + r.stdout + r.stderr);
    assert.match(r.stderr, /Release check failed/);
    assert.equal(fs.existsSync(path.join(dir,'dist/MCP-Dock.zip')), false);
    assert.deepEqual(fs.readdirSync(path.join(dir,'dist')).filter(f => f.endsWith('.zip')), []);
    fs.rmSync(dir, {recursive:true, force:true});
  }
});

test('release.py explains a missing build instead of a traceback', {skip: !python && 'Python not found'}, () => {
  const dir = fixture('');
  fs.rmSync(path.join(dir,'dist/index.html'));
  const r = spawnSync(python, ['-I','release.py'], {cwd:dir, encoding:'utf8'});
  assert.equal(r.status, 1);
  assert.match(r.stderr, /npm run build/);
  assert.doesNotMatch(r.stderr, /Traceback/);
  fs.rmSync(dir, {recursive:true, force:true});
});
