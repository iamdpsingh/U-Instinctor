/**
 * Constrained Pareto Model Optimizer (`T3.3`, Constitution §3.4):
 * argmax_m [ alpha * Q_hat(m) - beta * C_hat(m)/B - gamma * L_hat(m)/L_max ]
 */

export function scoreCandidate(model, { alpha = 0.55, beta = 0.25, gamma = 0.2, budgetMicroUsd, maxLatencyMs, healthScore = 1.0 }) {
  const effectiveQuality = model.qualityScore * healthScore;
  const costRatio = budgetMicroUsd > 0 ? model.estCostMicroUsd / budgetMicroUsd : 1.0;
  const latencyRatio = maxLatencyMs > 0 ? model.p95LatencyMs / maxLatencyMs : 1.0;
  return alpha * effectiveQuality - beta * costRatio - gamma * latencyRatio;
}

/**
 * Filters and ranks catalog candidates under strict region residency, latency, budget,
 * and health/circuit-breaker constraints.
 */
export function rankParetoCandidates(
  catalog,
  {
    homeRegion,
    allowCrossRegionFailover = false,
    budgetMicroUsd,
    maxLatencyMs,
    weights = { alpha: 0.55, beta: 0.25, gamma: 0.2 },
    healthTracker = null,
  }
) {
  const eligible = catalog.filter((m) => {
    const regionOk =
      m.regions.includes("local") ||
      m.regions.includes(homeRegion) ||
      allowCrossRegionFailover;
    if (!regionOk) return false;
    if (m.p95LatencyMs > maxLatencyMs) return false;
    if (m.estCostMicroUsd > budgetMicroUsd) return false;
    if (healthTracker && !healthTracker.isAvailable(m.provider, m.modelId)) return false;
    return true;
  });

  return eligible
    .map((m) => ({
      model: m,
      utility: scoreCandidate(m, {
        ...weights,
        budgetMicroUsd,
        maxLatencyMs,
        healthScore: healthTracker ? healthTracker.healthScore(m.provider, m.modelId) : 1.0,
      }),
    }))
    .sort((a, b) => b.utility - a.utility);
}
