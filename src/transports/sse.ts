import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import http from "http";
import { ServerConfig } from "../types.js";
import { createMcpServer } from "./mcp-server.js";

function sendError(
  res: http.ServerResponse,
  message: string,
  code: number = 400,
) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: message, code }));
}

export async function startSseServer(config: ServerConfig, logger: any) {
  const sessions = new Map<string, SSEServerTransport>();
  const httpServer = http.createServer(
    async (req: http.IncomingMessage, res: http.ServerResponse) => {
      const method = req.method || "";
      const url = req.url || "";

      // CORS headers for SSE
      const corsHeaders = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      };

      // Handle preflight OPTIONS requests
      if (method === "OPTIONS") {
        res.writeHead(200, corsHeaders);
        res.end();
        return;
      }

      // Health check endpoint
      if (method === "GET" && url === "/health") {
        res.writeHead(200, {
          "Content-Type": "application/json",
          ...corsHeaders,
        });
        res.end(JSON.stringify({ status: "ok", transport: "sse" }));
        return;
      }

      const endpoint = URL.parse(url, "http://localhost");
      if (!endpoint) return sendError(res, "Invalid request URL", 400);
      if (endpoint.pathname === config.ssePath) {
        if (method === "GET") {
          const transport = new SSEServerTransport(config.ssePath, res);
          const id = transport.sessionId;
          sessions.set(id, transport);
          res.once("close", () => sessions.delete(id));
          try {
            await createMcpServer(config, logger).connect(transport);
          } catch (error) {
            sessions.delete(id);
            logger.error("SSE connection failed", { error: String(error) });
            if (res.headersSent) res.end();
            else sendError(res, "SSE connection failed", 500);
          }
          return;
        }
        if (method === "POST") {
          const transport = sessions.get(
            endpoint.searchParams.get("sessionId") ?? "",
          );
          if (!transport) return sendError(res, "Unknown SSE session", 404);
          try {
            await transport.handlePostMessage(req, res);
          } catch {
            if (res.headersSent) res.end();
            else sendError(res, "SSE message failed", 500);
          }
          return;
        }
      }

      // Fallback for other requests
      sendError(res, "Not found", 404);
    },
  );

  httpServer.listen(config.port, () => {
    logger.info(
      `SSE MCP server listening on port ${config.port}, SSE endpoint: ${config.ssePath}`,
    );
  });
  return httpServer;
}
