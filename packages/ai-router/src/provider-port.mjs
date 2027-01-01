/**
 * SDK-free unified HTTP/2 + SSE ProviderPort (`<= 250 LOC`, ADR-0018).
 * Supports OpenAI-compatible, Anthropic, Gemini, Ollama, and vLLM wire formats
 * driven strictly by remote/injected model catalog entries (zero hardcoded model IDs).
 */

function buildRequestSpec(entry, { systemPrompt, userPrompt, maxTokens = 1024, temperature = 0.0, apiKey = "" }) {
  const protocol = entry.protocol;
  const base = entry.baseUrl.replace(/\/$/, "");

  if (protocol === "openai-compatible" || protocol === "vllm") {
    return {
      url: `${base}/v1/chat/completions`,
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: {
        model: entry.modelId,
        temperature,
        max_tokens: maxTokens,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      },
      extract: (json) => ({
        text: json?.choices?.[0]?.message?.content ?? "",
        inputTokens: json?.usage?.prompt_tokens ?? 0,
        outputTokens: json?.usage?.completion_tokens ?? 0,
      }),
    };
  }

  if (protocol === "anthropic") {
    return {
      url: `${base}/v1/messages`,
      headers: {
        "Content-Type": "application/json",
        "anthropic-version": entry.apiVersion ?? "2023-06-01",
        ...(apiKey ? { "x-api-key": apiKey } : {}),
      },
      body: {
        model: entry.modelId,
        max_tokens: maxTokens,
        temperature,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      },
      extract: (json) => ({
        text: json?.content?.[0]?.text ?? "",
        inputTokens: json?.usage?.input_tokens ?? 0,
        outputTokens: json?.usage?.output_tokens ?? 0,
      }),
    };
  }

  if (protocol === "gemini") {
    return {
      url: `${base}/v1beta/models/${encodeURIComponent(entry.modelId)}:generateContent`,
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { "x-goog-api-key": apiKey } : {}),
      },
      body: {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: { temperature, maxOutputTokens: maxTokens },
      },
      extract: (json) => ({
        text: json?.candidates?.[0]?.content?.parts?.[0]?.text ?? "",
        inputTokens: json?.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: json?.usageMetadata?.candidatesTokenCount ?? 0,
      }),
    };
  }

  if (protocol === "ollama") {
    return {
      url: `${base}/api/chat`,
      headers: { "Content-Type": "application/json" },
      body: {
        model: entry.modelId,
        stream: false,
        options: { temperature, num_predict: maxTokens },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      },
      extract: (json) => ({
        text: json?.message?.content ?? "",
        inputTokens: json?.prompt_eval_count ?? 0,
        outputTokens: json?.eval_count ?? 0,
      }),
    };
  }

  throw new Error(`Unsupported ProviderPort protocol: ${protocol}`);
}

/**
 * Parses raw Server-Sent Events (SSE) text into structured `{ event, data }` frames.
 */
export function parseSseEvents(rawText) {
  const frames = [];
  for (const block of String(rawText).split(/\r?\n\r?\n/)) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    let event = "message";
    const dataLines = [];
    for (const line of trimmed.split(/\r?\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    const data = dataLines.join("\n");
    if (data && data !== "[DONE]") frames.push({ event, data });
  }
  return frames;
}

export class HttpProviderPort {
  constructor({ fetchImpl = globalThis.fetch, defaultTimeoutMs = 15_000 } = {}) {
    this.fetchImpl = fetchImpl;
    this.defaultTimeoutMs = defaultTimeoutMs;
  }

  async invoke(catalogEntry, request) {
    const spec = buildRequestSpec(catalogEntry, request);
    const controller = new AbortController();
    const timeoutMs = request.timeoutMs ?? catalogEntry.timeoutMs ?? this.defaultTimeoutMs;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      const res = await this.fetchImpl(spec.url, {
        method: "POST",
        headers: spec.headers,
        body: JSON.stringify(spec.body),
        signal: controller.signal,
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        const err = new Error(`Provider ${catalogEntry.provider}/${catalogEntry.modelId} HTTP ${res.status}: ${errText.slice(0, 200)}`);
        err.statusCode = res.status;
        throw err;
      }
      const json = await res.json();
      const extracted = spec.extract(json);
      return {
        provider: catalogEntry.provider,
        modelId: catalogEntry.modelId,
        latencyMs: Date.now() - startedAt,
        ...extracted,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
