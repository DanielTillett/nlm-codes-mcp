import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { startSseServer } from "../build/transports/sse.js";

test(
  "SSE routes two SDK sessions independently and retires closed sessions",
  { timeout: 8000 },
  async (t) => {
    const log = () => {};
    const server = await startSseServer(
      { port: 0, ssePath: "/stream", name: "fixture", version: "1" },
      { info: log, error: log, debug: log, warn: log },
    );
    const url = new URL(
      "http://127.0.0.1:" + server.address().port + "/stream",
    );
    const clients = [1, 2].map(
      (i) => new Client({ name: "client" + i, version: "1" }),
    );
    t.after(async () => {
      await Promise.all(clients.map((c) => c.close()));
      server.closeAllConnections();
      server.close();
    });
    const malformed = new URL(url);
    malformed.pathname = "//";
    assert.equal((await fetch(malformed)).status, 400);
    assert.equal((await fetch(new URL("/health", url))).status, 200);
    const sessions = [];
    await Promise.all(
      clients.map((client, i) =>
        client.connect(
          new SSEClientTransport(url, {
            fetch: (input, init) => {
              if (init?.method === "POST")
                sessions[i] = new URL(input).searchParams.get("sessionId");
              return fetch(input, init);
            },
          }),
        ),
      ),
    );
    const id = sessions[0];
    assert.ok(id);
    assert.notEqual(id, sessions[1]);
    await clients[0].close();
    assert.ok((await clients[1].listTools()).tools.length);
    const response = await fetch(url + "?sessionId=" + id, { method: "POST" });
    assert.equal(response.status, 404);
  },
);
