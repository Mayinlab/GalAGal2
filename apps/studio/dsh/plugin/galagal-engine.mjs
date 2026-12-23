import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineTool } from '@deepseek-ai/dsh-tools';

const engineApiRoot = process.env.GALAGAL_ENGINE_API
  || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'vendor', 'webgal', 'packages', 'engine-api');

const { createEnginePlugin } = await import(pathToFileURL(path.join(engineApiRoot, 'src', 'plugin.js')).href);

export const name = 'galagal-engine';
export const inject = ['tools'];

function toParameters(inputSchema = {}) {
  const properties = inputSchema.properties ?? {};
  const required = new Set(inputSchema.required ?? []);
  const parameters = {};
  for (const [key, spec] of Object.entries(properties)) {
    const type = spec.type === 'integer' ? 'number' : spec.type || 'string';
    parameters[key] = {
      type: ['string', 'number', 'boolean', 'array', 'object'].includes(type) ? type : 'string',
      description: spec.description || key,
    };
    if (required.has(key)) {
      parameters[key].required = true;
    }
    if (type === 'array') {
      parameters[key].items = spec.items || { type: 'object', additionalProperties: true };
    }
    if (type === 'object') {
      parameters[key].additionalProperties = true;
    }
  }
  return parameters;
}

export function apply(ctx) {
  const plugin = createEnginePlugin();
  const workspaceRoot = process.env.GALAGAL_WORKSPACE;

  for (const tool of plugin.tools) {
    ctx.tools.register(defineTool({
      name: tool.name,
      description: `${tool.description} Calls the GalAGal engine API and returns { ok, data } or { ok, error }.`,
      parameters: toParameters(tool.inputSchema),
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      async execute(args) {
        const input = { ...args };
        if (workspaceRoot && input.workspaceRoot === undefined) {
          input.workspaceRoot = workspaceRoot;
        }
        return plugin.call(tool.name, input);
      },
    }));
  }
}
