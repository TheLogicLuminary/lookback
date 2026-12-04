import { AI_LIMITS } from '../../config/lookback';
import type { GenerateRequest, LlmClient, Schema } from './gemini';

export interface OpenAiOptions {
  apiKey: string;
  model: string;
  endpoint?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
}

export class OpenAiError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = 'OpenAiError';
  }
}

const DEFAULT_ENDPOINT = 'https://api.openai.com/v1/responses';
const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(signal.reason);
    });
  });

type JsonSchema = Record<string, unknown>;

export function toOpenAiSchema(schema: Schema): JsonSchema {
  const baseType = schema.type.toLowerCase();
  const out: JsonSchema = { type: schema.nullable ? [baseType, 'null'] : baseType };
  if (schema.description) out.description = schema.description;
  if (schema.enum) out.enum = schema.enum;
  if (schema.type === 'OBJECT') {
    const props = schema.properties ?? {};
    out.properties = Object.fromEntries(Object.entries(props).map(([k, v]) => [k, toOpenAiSchema(v)]));
    out.required = Object.keys(props);
    out.additionalProperties = false;
  } else if (schema.type === 'ARRAY' && schema.items) {
    out.items = toOpenAiSchema(schema.items);
  }
  return out;
}

interface ResponsesBody {
  output_text?: string;
  status?: string;
  incomplete_details?: { reason?: string } | null;
  output?: {
    type?: string;
    content?: { type?: string; text?: string; refusal?: string }[];
  }[];
}

function extractText(body: ResponsesBody): { text: string; refusal: string | null } {
  if (typeof body.output_text === 'string' && body.output_text.trim()) {
    return { text: body.output_text, refusal: null };
  }
  const parts: string[] = [];
  for (const item of body.output ?? []) {
    for (const c of item.content ?? []) {
      if (c.type === 'refusal' && c.refusal) return { text: '', refusal: c.refusal };
      if ((c.type === 'output_text' || c.type === 'text') && typeof c.text === 'string') parts.push(c.text);
    }
  }
  return { text: parts.join(''), refusal: null };
}

export function createOpenAiClient(opts: OpenAiOptions): LlmClient {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const endpoint = opts.endpoint ?? DEFAULT_ENDPOINT;
  const timeoutMs = opts.timeoutMs ?? 120_000;
  const maxRetries = opts.maxRetries ?? AI_LIMITS.maxRetries;
  const retryDelayMs = opts.retryDelayMs ?? 1000;

  async function call<T>(req: GenerateRequest, allowTemp: boolean): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new OpenAiError('OpenAI request timed out')), timeoutMs);
    req.signal?.addEventListener('abort', () => controller.abort(req.signal!.reason));

    try {
      const payload: Record<string, unknown> = {
        model: opts.model,
        instructions: req.system,
        input: req.prompt,
        text: {
          format: {
            type: 'json_schema',
            name: 'lookback_interpretation',
            strict: true,
            schema: toOpenAiSchema(req.schema),
          },
        },
      };
      if (allowTemp && req.temperature !== undefined && !/-pro\b/i.test(opts.model)) {
        payload.temperature = req.temperature;
      }

      const res = await fetchImpl(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${opts.apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        if (res.status === 400 && allowTemp && /temperature/i.test(detail)) {
          return await call<T>(req, false);
        }
        throw new OpenAiError(`OpenAI ${res.status}: ${detail.slice(0, 300)}`, res.status);
      }

      const body = (await res.json()) as ResponsesBody;
      const { text, refusal } = extractText(body);
      if (refusal) throw new OpenAiError(`OpenAI refused the request: ${refusal}`);
      if (!text) throw new OpenAiError(`OpenAI returned no content (${body.incomplete_details?.reason ?? body.status ?? 'unknown'})`);
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new OpenAiError('OpenAI returned malformed JSON');
      }
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async generateJson<T>(req: GenerateRequest): Promise<T> {
      for (let attempt = 0; ; attempt++) {
        try {
          return await call<T>(req, true);
        } catch (e) {
          const status = e instanceof OpenAiError ? e.status : undefined;
          const retryable = status === undefined ? !req.signal?.aborted && !(e instanceof OpenAiError) : RETRYABLE.has(status);
          if (!retryable || attempt >= maxRetries) throw e;
          await sleep(2 ** attempt * retryDelayMs, req.signal);
        }
      }
    },
  };
}
