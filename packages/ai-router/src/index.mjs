import { createHash } from "node:crypto";

import { CIRCUIT_OPEN_MS, DRIFT_WINDOW_SIZE, MIN_JSON_VALIDITY_RATE, ModelHealthTracker } from "./health-circuit.mjs";
import { rankParetoCandidates, scoreCandidate } from "./pareto.mjs";
import { HttpProviderPort, parseSseEvents } from "./provider-port.mjs";

export {
  CIRCUIT_OPEN_MS,
  DRIFT_WINDOW_SIZE,
  HttpProviderPort,
  MIN_JSON_VALIDITY_RATE,
  ModelHealthTracker,
  parseSseEvents,
  rankParetoCandidates,
  scoreCandidate,
};

function exactCacheKey({ tenantId, workspaceId, environment, kind, invalidationKey, promptHash }) {
  return `t:{${tenantId}}:cache:exact:${workspaceId}:${environment}:${kind}:${invalidationKey}:${promptHash}`;
}

export class MultiProviderAiRouter {
  constructor({
    catalog = [],
    providerPort = new HttpProviderPort(),
    healthTracker = new ModelHealthTracker(),
    exactCache = new Map(),
    semanticCacheRepo = null,
  } = {}) {
    this.catalog = catalog;
    this.providerPort = providerPort;
    this.healthTracker = healthTracker;
    this.exactCache = exactCache;
    this.semanticCacheRepo = semanticCacheRepo;
  }

  /**
   * Routes a request through: Exact Cache -> Semantic Cache (disabled on T3) ->
   * Pareto-ranked multi-provider failover with drift & circuit-breaker tracking.
   */
  async route(req) {
    const promptHash = createHash("sha256")
      .update(`${req.systemPrompt}\n${req.userPrompt}`)
      .digest("hex");
    const eKey = exactCacheKey({ ...req, promptHash });

    const exactHit = this.exactCache.get(eKey);
    if (exactHit && exactHit.expiresAtMs > Date.now()) {
      return { ...exactHit.value, cacheStatus: "HIT_EXACT" };
    }

    // Semantic cache is strictly disabled on T3 high-stakes actions.
    if (req.autonomyTier !== "T3" && this.semanticCacheRepo && Array.isArray(req.embedding)) {
      const semRes = await this.semanticCacheRepo.searchSemanticCache(
        { tenantId: req.tenantId, orgId: req.orgId },
        {
          workspaceId: req.workspaceId,
          environment: req.environment,
          kind: req.kind,
          embeddingModelId: req.embeddingModelId,
          invalidationKey: req.invalidationKey,
          embedding: req.embedding,
          minCosine: 0.94,
        }
      );
      if (semRes.rows.length > 0) {
        return {
          text: Buffer.from(semRes.rows[0].response_ciphertext).toString("utf8"),
          provider: "semantic-cache",
          modelId: req.embeddingModelId,
          latencyMs: 1,
          cacheStatus: "HIT_SEMANTIC",
        };
      }
    }

    const ranked = rankParetoCandidates(this.catalog, {
      homeRegion: req.homeRegion,
      allowCrossRegionFailover: Boolean(req.allowCrossRegionFailover),
      budgetMicroUsd: req.budgetMicroUsd,
      maxLatencyMs: req.maxLatencyMs,
      weights: req.weights,
      healthTracker: this.healthTracker,
    });

    if (ranked.length === 0) {
      throw new Error("No feasible model candidate satisfies residency, latency, budget, and health constraints");
    }

    const errors = [];
    for (const { model } of ranked) {
      try {
        const result = await this.providerPort.invoke(model, {
          systemPrompt: req.systemPrompt,
          userPrompt: req.userPrompt,
          maxTokens: req.maxTokens,
          temperature: req.temperature,
          apiKey: req.apiKeys?.[model.provider] ?? "",
        });
        const jsonValid = req.expectJson ? this._isValidJson(result.text) : true;
        this.healthTracker.recordSuccess(model.provider, model.modelId, { jsonValid });

        const response = { ...result, jsonValid, cacheStatus: "MISS" };
        if (jsonValid) {
          this.exactCache.set(eKey, { value: response, expiresAtMs: Date.now() + (req.cacheTtlMs ?? 300_000) });
        }
        return response;
      } catch (err) {
        this.healthTracker.recordFailure(model.provider, model.modelId);
        errors.push(`${model.provider}/${model.modelId}: ${err.message}`);
      }
    }

    throw new Error(`All Pareto candidates failed: ${errors.join(" | ")}`);
  }

  _isValidJson(text) {
    try {
      JSON.parse(text);
      return true;
    } catch {
      return false;
    }
  }
}
