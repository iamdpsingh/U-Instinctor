import http from "node:http";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export function defaultSocketPath(homeDir = os.homedir()) {
  if (process.platform === "win32") {
    return "\\\\.\\pipe\\uinst-daemon";
  }
  return path.join(homeDir, ".uinst", "uinst.sock");
}

export function defaultTokenPath(homeDir = os.homedir()) {
  return path.join(homeDir, ".uinst", "ipc.token");
}

/**
 * Local UDS / Named-Pipe IPC client authenticating with 256-bit `X-UInst-Token`.
 */
export class UInstIpcClient {
  constructor({ socketPath = defaultSocketPath(), tokenPath = defaultTokenPath(), token = null, timeoutMs = 5_000 } = {}) {
    this.socketPath = socketPath;
    this.tokenPath = tokenPath;
    this.token = token;
    this.timeoutMs = timeoutMs;
  }

  async resolveToken() {
    if (this.token) {
      return this.token;
    }
    this.token = (await readFile(this.tokenPath, "utf8")).trim();
    return this.token;
  }

  async request(method, reqPath, body = null) {
    const token = await this.resolveToken();
    const payload = body === null ? null : JSON.stringify(body);
    const headers = {
      "X-UInst-Token": token,
      Accept: "application/json",
    };
    if (payload !== null) {
      headers["Content-Type"] = "application/json";
      headers["Content-Length"] = String(Buffer.byteLength(payload));
    }

    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          socketPath: this.socketPath,
          path: reqPath,
          method,
          headers,
          timeout: this.timeoutMs,
        },
        (res) => {
          let raw = "";
          res.setEncoding("utf8");
          res.on("data", (chunk) => {
            raw += chunk;
          });
          res.on("end", () => {
            let parsed = raw;
            try {
              parsed = raw ? JSON.parse(raw) : {};
            } catch {
              // Keep raw text when server returns non-JSON body.
            }
            if ((res.statusCode ?? 500) >= 400) {
              reject(new Error(`IPC ${method} ${reqPath} failed (${res.statusCode}): ${raw}`));
              return;
            }
            resolve({ statusCode: res.statusCode, data: parsed });
          });
        }
      );

      req.on("timeout", () => {
        req.destroy(new Error(`IPC request timed out after ${this.timeoutMs}ms`));
      });
      req.on("error", reject);
      if (payload !== null) {
        req.write(payload);
      }
      req.end();
    });
  }

  health() {
    return this.request("GET", "/health");
  }

  route(eventPayload) {
    return this.request("POST", "/v1/route", eventPayload);
  }
}
