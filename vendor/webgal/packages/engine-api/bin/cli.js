#!/usr/bin/env node
import { call, listMethods } from '../src/engine.js';

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--json') {
      args.json = argv[i + 1];
      i += 1;
      continue;
    }
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i += 1;
      }
      continue;
    }
    args._.push(token);
  }
  return args;
}

function coerce(value) {
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value !== '' && !Number.isNaN(Number(value)) && /^-?\d+(\.\d+)?$/.test(value)) {
    return Number(value);
  }
  return value;
}

const parsed = parseArgs(process.argv.slice(2));
const method = parsed._[0];

if (!method || method === 'help' || parsed.help) {
  process.stdout.write(
    [
      'Usage: galagal-engine <method> [--json \'{...}\'] [--key value]',
      `Methods: ${listMethods().join(', ')}`,
      '',
    ].join('\n'),
  );
  process.exit(method ? 0 : 1);
}

let input = {};
if (parsed.json) {
  input = JSON.parse(parsed.json);
} else {
  for (const [key, value] of Object.entries(parsed)) {
    if (key === '_' || key === 'json') continue;
    input[key] = coerce(value);
  }
}

const result = await call(method, input);
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
process.exit(result.ok ? 0 : 1);
