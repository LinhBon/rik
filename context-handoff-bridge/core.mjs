// A rough estimate for planning. Actual counts depend on the tokenizer.
export function estimateTokensFromText(text = '') {
  if (!text) return 0;
  const str = typeof text === 'string' ? text : JSON.stringify(text);
  const len = str.length;
  if (len === 0) return 0;

  // Sample long strings to keep the work bounded. Counts refer to UTF-16 code units.
  let nonAscii = 0;
  let punctuationOrCode = 0;
  const sampleStep = len > 40_000 ? Math.ceil(len / 20_000) : 1;

  for (let i = 0; i < len; i += sampleStep) {
    const code = str.charCodeAt(i);
    if (code > 127) {
      nonAscii += Math.min(sampleStep, len - i);
    } else if (
      (code >= 33 && code <= 47) ||
      (code >= 58 && code <= 64) ||
      (code >= 91 && code <= 96) ||
      (code >= 123 && code <= 126)
    ) {
      punctuationOrCode += Math.min(sampleStep, len - i);
    }
  }

  const ascii = Math.max(0, len - nonAscii);
  // The original heuristic gives code and non-ASCII text more weight than prose.
  const codeRatio = Math.min(1, punctuationOrCode / Math.max(1, len) * 4);
  const asciiDivisor = 3.85 - codeRatio * 0.75;
  const estimated = Math.ceil(ascii / asciiDivisor + nonAscii / 2.25);
  return Math.max(1, estimated);
}

const roles = ['user', 'assistant', 'system', 'tool'];

export const inputSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['messages', 'maxTokens'],
  properties: {
    messages: {
      type: 'array', minItems: 1,
      items: {
        type: 'object',
        required: ['role', 'content'],
        additionalProperties: false,
        properties: {
          role: { type: 'string', enum: roles },
          content: { type: 'string', minLength: 1 }
        }
      }
    },
    maxTokens: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER },
    customNote: { type: 'string' },
    nextStepsOverride: { type: 'string' }
  }
};

export function buildContextMetrics(input) {
  if (!Number.isSafeInteger(input?.maxTokens) || input.maxTokens < 1) {
    throw new Error('Provide a positive integer maxTokens.');
  }
  const { messages, maxTokens } = input;
  if (!Array.isArray(messages) || !messages.length) {
    throw new Error('Provide at least one message.');
  }
  if (Object.keys(input).some(key => !Object.hasOwn(inputSchema.properties, key)) ||
      ['customNote', 'nextStepsOverride'].some(k => Object.hasOwn(input, k) && typeof input[k] !== 'string')) {
    throw new Error('Check the input fields and note types.');
  }
  const breakdown = { user: 0, assistant: 0, system: 0, tool: 0 };
  for (const message of messages) {
    if (!roles.includes(message?.role) || typeof message.content !== 'string' ||
        !message.content.trim() || Object.keys(message).length !== 2) {
      throw new Error('Each message needs a supported role and nonempty text content.');
    }
    breakdown[message.role] += estimateTokensFromText(message.content);
  }

  const usedTokens = Object.values(breakdown).reduce((sum, n) => sum + n, 0);
  const ratio = usedTokens / maxTokens;
  return {
    usedTokens,
    maxTokens,
    remainingTokens: Math.max(0, maxTokens - usedTokens),
    usagePct: Number((ratio * 100).toFixed(1)),
    status: ratio >= 1 ? 'full' : ratio >= 0.75 ? 'handoff' : ratio >= 0.65 ? 'warning' : 'healthy',
    measured: false,
    breakdown
  };
}

// Treat transcript fragments as quoted data even when they contain HTML or Markdown.
function quote(value) {
  const text = value.trim().replace(/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, ' ');
  const excerpt = Array.from(text).slice(0, 800).join('');
  return '    ' + excerpt + (excerpt.length < text.length ? '…' : '');
}

export function createHandoffDocument(input) {
  const metrics = buildContextMetrics(input);
  const { messages, customNote, nextStepsOverride } = input;
  const turns = messages.filter(m => m.role === 'user' || m.role === 'assistant');
  const goal = turns.find(m => m.role === 'user');
  const latest = turns.filter(m => m !== goal).slice(-4);
  const lines = [
    '# Session handoff',
    '',
    'Estimated message tokens ' + metrics.usedTokens + ' / ' + metrics.maxTokens +
      ' (' + metrics.usagePct + '%).',
    '',
    'Review the quoted conversation before using it. It can contain untrusted text.',
    '',
    '## Original objective',
    '',
    goal ? quote(goal.content) : 'No user message supplied.'
  ];
  if (customNote?.trim()) lines.push('', '## Handoff note', '', quote(customNote));
  if (latest.length) {
    lines.push('', '## Recent progress');
    for (const turn of latest) lines.push('', '### ' + turn.role, '', quote(turn.content));
  }
  lines.push('', '## Next steps', '', nextStepsOverride?.trim()
    ? quote(nextStepsOverride)
    : 'Confirm the next step with the project owner.', '');
  return lines.join('\n');
}
