# ADR-0010: MCP Client Config as Declared Intent vs. `ToolPort` Runtime Enforcement

- **Status:** Accepted
- **Date:** 2026-12-30
- **Deciders:** Agentic AI Architect, CISO
- **Traces to:** Constitution §4.5, §9.7, Erratum `E11`, `P57`

## Context and Problem Statement

Constitution §4.5 included an inline `permissions` object inside `.antigravity/mcp.json` (`allowPaths`, `denyTools`). Standard MCP clients do not enforce arbitrary client-side JSON permission fields uniformly, and reference git MCP tool names evolve independently.

## Decision Outcome

Retain `.antigravity/mcp.json` under an explicit `declaredIntent` block aligned with real `mcp-server-git` tool names, while treating client JSON strictly as **advisory intent**—hard security enforcement resides inside our internal `ToolPort` adapter, OS file permissions, andOPA `autonomy.rego` firewall.

## Verification Artifact

- [`../../.antigravity/mcp.json`](../../.antigravity/mcp.json) & `STATUS.md` Uncertainty Ledger.
