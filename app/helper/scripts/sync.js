// Copies the shared engine and catalog from the browser app, so both use one source of truth.
import {copyFileSync, mkdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'src/shared'), {recursive: true});
for (const f of ['engine.js', 'recipes.js']) copyFileSync(join(root, '../source/src', f), join(root, 'src/shared', f));
console.log('Synced engine.js and recipes.js from the browser app.');
