import { createEnginePlugin } from './plugin.js';

function encodeMessage(message) {
  const json = JSON.stringify(message);
  return `Content-Length: ${Buffer.byteLength(json, 'utf8')}\r\n\r\n${json}`;
}

function createParser(onMessage) {
  let buffer = Buffer.alloc(0);
  return (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (true) {
      const headerEnd = buffer.indexOf('\r\n\r\n');
      if (headerEnd < 0) {
        const newline = buffer.indexOf('\n');
        if (newline >= 0 && !buffer.slice(0, newline).toString('utf8').includes('Content-Length')) {
          const line = buffer.slice(0, newline).toString('utf8').trim();
          buffer = buffer.slice(newline + 1);
          if (line) {
            onMessage(JSON.parse(line));
          }
          continue;
        }
        return;
      }
      const header = buffer.slice(0, headerEnd).toString('utf8');
      const match = header.match(/Content-Length:\s*(\d+)/i);
      if (!match) {
        buffer = buffer.slice(headerEnd + 4);
        continue;
      }
      const length = Number(match[1]);
      const start = headerEnd + 4;
      if (buffer.length < start + length) {
        return;
      }
      const body = buffer.slice(start, start + length).toString('utf8');
      buffer = buffer.slice(start + length);
      onMessage(JSON.parse(body));
    }
  };
}

export function startMcpServer({ stdin = process.stdin, stdout = process.stdout } = {}) {
  const plugin = createEnginePlugin();

  const send = (message) => {
    stdout.write(encodeMessage(message));
  };

  const handle = async (message) => {
    if (!message || typeof message !== 'object') {
      return;
    }
    const { id, method, params } = message;
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: plugin.name, version: plugin.version },
        },
      });
      return;
    }
    if (method === 'notifications/initialized' || method === 'initialized') {
      return;
    }
    if (method === 'tools/list') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          tools: plugin.tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema,
          })),
        },
      });
      return;
    }
    if (method === 'tools/call') {
      const name = params?.name;
      const input = params?.arguments ?? {};
      const result = await plugin.call(name, input);
      send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          isError: result.ok === false,
          structuredContent: result,
        },
      });
      return;
    }
    if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
      return;
    }
    if (id !== undefined) {
      send({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      });
    }
  };

  const parse = createParser((message) => {
    handle(message).catch((error) => {
      if (message?.id !== undefined) {
        send({
          jsonrpc: '2.0',
          id: message.id,
          error: { code: -32000, message: error instanceof Error ? error.message : String(error) },
        });
      }
    });
  });

  stdin.on('data', parse);
  return { plugin };
}
