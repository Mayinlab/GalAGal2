import http from 'node:http';

function sse(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function toolMessages(messages = []) {
  return messages.filter((message) => message.role === 'tool' || message.role === 'function');
}

function pickTool(tools, candidates) {
  const names = (tools || []).map((tool) => tool.function?.name || tool.name).filter(Boolean);
  return candidates.find((name) => names.includes(name)) || candidates[0];
}

export function startMockChatServer({ port = 0, apiKey = 'local-test-key-123456' } = {}) {
  const server = http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url?.startsWith('/v1/models')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: [{ id: 'galagal-mock', object: 'model' }] }));
      return;
    }
    if (req.method !== 'POST' || !req.url?.includes('/chat/completions')) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    const auth = req.headers.authorization || '';
    if (auth !== `Bearer ${apiKey}`) {
      res.writeHead(401, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'invalid api key' } }));
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    const tools = body.tools || [];
    const doneTools = toolMessages(body.messages);
    const createName = pickTool(tools, ['createProject', 'mcp__galagal__createProject']);
    const writeName = pickTool(tools, ['writeScene', 'mcp__galagal__writeScene']);
    let message;
    if (doneTools.length === 0) {
      message = {
        role: 'assistant',
        content: null,
        tool_calls: [{
          id: 'call_create',
          type: 'function',
          function: {
            name: createName,
            arguments: JSON.stringify({ projectId: 'rain-letter', name: 'Rain Letter' }),
          },
        }],
      };
    } else if (doneTools.length === 1) {
      message = {
        role: 'assistant',
        content: null,
        tool_calls: [{
          id: 'call_write',
          type: 'function',
          function: {
            name: writeName,
            arguments: JSON.stringify({
              projectId: 'rain-letter',
              sceneName: 'start.txt',
              text: 'changeBg:none;\nHero:The rain kept the letter dry.;\nend;\n',
            }),
          },
        }],
      };
    } else {
      message = {
        role: 'assistant',
        content: 'Created rain-letter and edited start.txt.',
      };
    }

    if (body.stream) {
      res.writeHead(200, {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
      });
      if (message.tool_calls) {
        sse(res, {
          id: 'chatcmpl-mock',
          object: 'chat.completion.chunk',
          choices: [{ index: 0, delta: { role: 'assistant', tool_calls: message.tool_calls }, finish_reason: null }],
        });
        sse(res, {
          id: 'chatcmpl-mock',
          object: 'chat.completion.chunk',
          choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
        });
      } else {
        sse(res, {
          id: 'chatcmpl-mock',
          object: 'chat.completion.chunk',
          choices: [{ index: 0, delta: { role: 'assistant', content: message.content }, finish_reason: null }],
        });
        sse(res, {
          id: 'chatcmpl-mock',
          object: 'chat.completion.chunk',
          choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
        });
      }
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }

    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({
      id: 'chatcmpl-mock',
      object: 'chat.completion',
      choices: [{ index: 0, message, finish_reason: message.tool_calls ? 'tool_calls' : 'stop' }],
    }));
  });

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      resolve({
        server,
        port: address.port,
        url: `http://127.0.0.1:${address.port}/v1`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const started = await startMockChatServer({ port: Number(process.env.PORT || 18080) });
  process.stdout.write(`${started.url}\n`);
}
