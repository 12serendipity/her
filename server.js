const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT || 3000);
const GITHUB_PAT = process.env.GITHUB_PAT || '';
const GITHUB_MODEL = process.env.GITHUB_MODEL || 'openai/gpt-4o-mini';
const GITHUB_MODELS_BASE_URL = 'https://models.inference.ai.azure.com';
const ROOT = __dirname;
const memorySnapshotStore = new Map();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(data));
}

function sendFile(res, filepath) {
  const ext = path.extname(filepath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const stream = fs.createReadStream(filepath);
  res.writeHead(200, { 'Content-Type': contentType });
  stream.pipe(res);
  stream.on('error', () => {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Failed to read file.');
  });
}

function createSnapshotId() {
  return `snap_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function clearSnapshot(snapshotId) {
  if (typeof snapshotId === 'string' && snapshotId) {
    memorySnapshotStore.delete(snapshotId);
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 12 * 1024 * 1024) {
        reject(new Error('Request body too large.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body.'));
      }
    });
    req.on('error', reject);
  });
}

function extractMessageText(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('\n')
      .trim();
  }
  return '';
}

function splitModelResponse(text) {
  const lines = String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const openingLine = lines[0] || '';
  const translation = lines.slice(1).join(' ').trim();
  return { openingLine, translation };
}

function parseTaggedResponse(text) {
  const raw = String(text || '');
  const engMatch = raw.match(/(?:^|\n)\s*ENG\s*:\s*(.+?)(?=\n\s*CN\s*:|$)/is);
  const cnMatch = raw.match(/(?:^|\n)\s*CN\s*:\s*(.+?)(?=\n\s*ENG\s*:|$)/is);
  return {
    openingLine: engMatch ? engMatch[1].trim() : '',
    translation: cnMatch ? cnMatch[1].trim() : ''
  };
}

function looksLikeChinese(text) {
  return /[\u4e00-\u9fff]/.test(String(text || ''));
}

function parseModelJson(text) {
  const raw = String(text || '').trim();
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const data = JSON.parse(match[0]);
    return {
      openingLine: typeof data.openingLine === 'string' ? data.openingLine.trim() : '',
      translation: typeof data.translation === 'string' ? data.translation.trim() : ''
    };
  } catch {
    return null;
  }
}

function parseLooseJson(text) {
  const raw = String(text || '').trim();
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

function shortenSentence(text, maxWords = 14) {
  const cleaned = String(text || '')
    .replace(/^["']+|["']+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';

  const sentences = cleaned.match(/[^.!?]+[.!?]?/g) || [cleaned];
  const preferred = sentences.find((sentence) => /\?$/.test(sentence.trim())) || sentences[0];
  const words = preferred.trim().split(/\s+/);
  const shortened = words.slice(0, maxWords).join(' ');
  return shortened.replace(/[,.!?;:]+$/g, '').trim();
}

async function callGitHubModels(messages, systemInstruction, options = {}) {
  if (!GITHUB_PAT) {
    throw new Error('Missing GITHUB_PAT. Add a GitHub PAT that starts with github_pat_ to your environment.');
  }

  const response = await fetch(`${GITHUB_MODELS_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${GITHUB_PAT}`
    },
    body: JSON.stringify({
      model: GITHUB_MODEL,
      messages: [{ role: 'system', content: systemInstruction }, ...messages],
      temperature: options.temperature ?? 0.35,
      top_p: options.top_p ?? 0.85,
      max_tokens: options.max_tokens ?? 96
    })
  });

  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || data?.message || 'GitHub Models request failed.';
    throw new Error(message);
  }

  const text = extractMessageText(data);
  if (!text) {
    throw new Error('GitHub Models returned an empty response.');
  }
  return text;
}

async function handleOpening(req, res) {
  const body = await readBody(req);
  const { imageName = 'uploaded image', imageBase64 = '', mimeType = 'image/jpeg' } = body;

  const content = [
    {
      type: 'text',
      text: [
        'Use the image only as inspiration for the opening tone.',
        'Do NOT describe the image itself in the reply.',
        'Return exactly two lines only.',
        'Line 1 must start with "ENG:".',
        'Line 2 must start with "CN:".',
        'The English line must be short, natural, and conversational.',
        `Image file name: ${imageName}`
      ].join('\n')
    }
  ];

  if (imageBase64) {
    content.push({
      type: 'image_url',
      image_url: {
        url: `data:${mimeType};base64,${imageBase64}`
      }
    });
  }

  const text = await callGitHubModels(
    [{ role: 'user', content }],
    'Return exactly two lines and nothing else. Line 1 must start with "ENG:" followed by one very short English sentence of 7 words or fewer. Line 2 must start with "CN:" followed by one short Simplified Chinese sentence. The English line should be inspired by the image, but must not directly describe the image.',
    { max_tokens: 64 }
  );

  const tagged = parseTaggedResponse(text);
  const fallback = parseModelJson(text) || splitModelResponse(text);
  const openingLine = shortenSentence(tagged.openingLine || fallback.openingLine || text, 7)
    .split(/[.!?]/)[0]
    .trim();
  let translation = shortenSentence(tagged.translation || fallback.translation || '', 18);
  if (!looksLikeChinese(translation)) {
    translation = '这是一段安静的回忆。';
  }

  sendJson(res, 200, {
    statusText: 'GitHub Models ready',
    openingLine: openingLine || 'REQUEST_ERROR [OPENING_10]',
    translation: translation || '请求失败 [OPENING_10]'
  });
}

async function handleChat(req, res) {
  const body = await readBody(req);
  const { message = '', imageName = '', history = [] } = body;

  const safeHistory = Array.isArray(history) ? history.slice(-8) : [];
  const historyText = safeHistory
    .map((item) => `${item.role === 'user' ? 'User' : 'Assistant'}: ${String(item.text || '')}`)
    .join('\n');

  const text = await callGitHubModels(
    [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: [
              `Image name: ${imageName || 'unknown image'}`,
              'Conversation history:',
              historyText || 'No previous messages.',
              '',
              `Latest user message: ${message}`,
              '',
              'Reply in warm, natural English in 1 to 3 sentences.',
              'On the next line, provide a concise Simplified Chinese translation of your English reply.'
            ].join('\n')
          }
        ]
      }
    ],
    'Return exactly two lines and nothing else. Line 1 must start with "ENG:" followed by a short English reply of at most 3 short sentences. Line 2 must start with "CN:" followed by a short Simplified Chinese translation.'
  );

  const parsed = parseTaggedResponse(text);
  const fallback = parseModelJson(text) || splitModelResponse(text);
  const reply = String(parsed.openingLine || fallback.openingLine || '').trim();
  let translation = shortenSentence(parsed.translation || fallback.translation, 30);

  if (!looksLikeChinese(translation)) {
    try {
      const translationText = await callGitHubModels(
        [
          {
            role: 'user',
            content: [
              'Translate this English reply into one natural Simplified Chinese sentence.',
              `English: ${reply}`,
              'Return only CN: followed by the Chinese text.'
            ].join('\n')
          }
        ],
        'Return exactly one line and nothing else. Start with "CN:" and then the Chinese translation.',
        { max_tokens: 64 }
      );
      const translatedTagged = parseTaggedResponse(translationText);
      translation = shortenSentence(
        translatedTagged.translation || splitModelResponse(translationText).openingLine || translationText,
        30
      );
    } catch {
      translation = '再多告诉我一点。';
    }
  }

  sendJson(res, 200, {
    reply: reply || 'REQUEST_ERROR [CHAT_10]',
    translation: translation || '请求失败 [CHAT_10]'
  });
}

function normalizeMemoryDialogueLine(line) {
  if (!line || typeof line !== 'object') return null;
  const role = line.role === 'you' || line.role === 'user' ? 'you' : 'gemini';
  const english = String(line.english || line.text || '').trim();
  const chinese = String(line.chinese || line.translation || '').trim();
  if (!english && !chinese) return null;
  return { role, english, chinese };
}

async function handleMemorySummary(req, res) {
  const body = await readBody(req);
  const { imageName = 'this memory', history = [] } = body;

  const safeHistory = Array.isArray(history)
    ? history.map((line) => normalizeMemoryDialogueLine(line)).filter(Boolean).slice(-12)
    : [];

  const historyText = safeHistory.length
    ? safeHistory
        .map((line) => [
          `${line.role === 'you' ? 'YOU' : 'AI'} EN: ${line.english || ''}`,
          `CN: ${line.chinese || ''}`
        ].join('\n'))
        .join('\n\n')
    : 'AI EN: A quiet memory.\nCN: 一段安静的回忆。';

  const text = await callGitHubModels(
    [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: [
              `Image name: ${imageName || 'this memory'}`,
              'Create a memory save preview from this conversation.',
              'Keep the title short and evocative.',
              'Write the summary in Simplified Chinese using 2 or 3 short sentences.',
              'Return a bilingual dialogue list preserving the original order.',
              'Return JSON only.',
              '',
              'Conversation:',
              historyText
            ].join('\n')
          }
        ]
      }
    ],
    [
      'Return valid JSON only.',
      'Use this exact shape:',
      '{"title":"...","summary":"...","dialogue":[{"role":"gemini","english":"...","chinese":"..."},{"role":"you","english":"...","chinese":"..."}]}',
      'Use role "gemini" for assistant lines and "you" for user lines.',
      'Each chinese field must be natural Simplified Chinese.',
      'Do not wrap the JSON in markdown.'
    ].join(' '),
    { max_tokens: 500, temperature: 0.25 }
  );

  const parsed = parseLooseJson(text) || {};
  const title = String(parsed.title || '').trim() || '未命名回忆';
  const summary = String(parsed.summary || '').trim() || '这段对话被保存为一份新的回忆。';
  const dialogue = Array.isArray(parsed.dialogue)
    ? parsed.dialogue.map((line) => normalizeMemoryDialogueLine(line)).filter(Boolean)
    : [];

  sendJson(res, 200, {
    title,
    summary,
    dialogue: dialogue.length ? dialogue : safeHistory
  });
}

async function handleSnapshot(req, res) {
  const body = await readBody(req);
  const { action = 'save', imageDataUrl = '', snapshotId = '' } = body;

  if (action === 'save') {
    if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
      throw new Error('Missing or invalid imageDataUrl.');
    }
    const id = createSnapshotId();
    memorySnapshotStore.set(id, imageDataUrl);
    sendJson(res, 200, { snapshotId: id });
    return;
  }

  if (action === 'get') {
    const snapshot = memorySnapshotStore.get(snapshotId);
    sendJson(res, 200, { imageDataUrl: snapshot || '' });
    return;
  }

  if (action === 'delete') {
    clearSnapshot(snapshotId);
    sendJson(res, 200, { ok: true });
    return;
  }

  throw new Error('Unknown snapshot action.');
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') {
      sendJson(res, 200, { ok: true });
      return;
    }

    const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'POST' && requestUrl.pathname === '/api/opening') {
      await handleOpening(req, res);
      return;
    }

    if (req.method === 'POST' && requestUrl.pathname === '/api/chat') {
      await handleChat(req, res);
      return;
    }

    if (req.method === 'POST' && requestUrl.pathname === '/api/memory-summary') {
      await handleMemorySummary(req, res);
      return;
    }

    if (req.method === 'POST' && requestUrl.pathname === '/api/memory-snapshot') {
      await handleSnapshot(req, res);
      return;
    }

    if (req.method === 'GET') {
      let filepath = path.join(ROOT, requestUrl.pathname === '/' ? 'app.html' : requestUrl.pathname);
      filepath = path.normalize(filepath);
      if (!filepath.startsWith(ROOT)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }

      if (fs.existsSync(filepath) && fs.statSync(filepath).isFile()) {
        sendFile(res, filepath);
        return;
      }
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  } catch (error) {
    sendJson(res, 500, {
      error: error instanceof Error ? error.message : 'Unknown server error.'
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Memory Garden server running at http://localhost:${PORT}`);
});
