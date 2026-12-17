import fs from 'node:fs'; import { stories, tests } from './spec.mjs';
fs.writeFileSync(new URL('./spec.json', import.meta.url), JSON.stringify({ stories, tests }, null, 1));
