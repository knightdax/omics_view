"""Minimal stdio MCP server exposing the MLOmics workbench tools.

The Helix runtime owns the agent loop. This process only translates MCP JSON-RPC
requests into the same Python handlers used by the portal API.
"""

from __future__ import annotations

import json
import sys
from typing import Any, Dict, Optional

from .agent_tools import TOOL_DEFINITIONS, invoke_tool


SERVER_INFO = {"name": "mlomics", "version": "1.0.0"}


def handle_request(message: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Handle one newline-delimited MCP request."""
    request_id = message.get("id")
    method = message.get("method")

    # Notifications deliberately have no response.
    if request_id is None:
        return None

    if method == "initialize":
        requested = (message.get("params") or {}).get("protocolVersion")
        return {
            "jsonrpc": "2.0",
            "id": request_id,
            "result": {
                "protocolVersion": requested or "2025-06-18",
                "capabilities": {"tools": {"listChanged": False}},
                "serverInfo": SERVER_INFO,
            },
        }

    if method == "ping":
        return {"jsonrpc": "2.0", "id": request_id, "result": {}}

    if method == "tools/list":
        return {
            "jsonrpc": "2.0",
            "id": request_id,
            "result": {
                "tools": [
                    {
                        "name": item["name"],
                        "description": item["description"],
                        "inputSchema": item["parameters"],
                    }
                    for item in TOOL_DEFINITIONS
                ]
            },
        }

    if method == "tools/call":
        params = message.get("params") or {}
        name = str(params.get("name") or "")
        arguments = params.get("arguments") or {}
        if not isinstance(arguments, dict):
            arguments = {}
        result = invoke_tool(name, arguments)
        return {
            "jsonrpc": "2.0",
            "id": request_id,
            "result": {
                "content": [
                    {
                        "type": "text",
                        "text": json.dumps(result, ensure_ascii=False, default=str),
                    }
                ],
                "isError": not bool(result.get("ok")),
            },
        }

    return {
        "jsonrpc": "2.0",
        "id": request_id,
        "error": {"code": -32601, "message": f"Method not found: {method}"},
    }


def main() -> None:
    for raw_line in sys.stdin:
        try:
            message = json.loads(raw_line)
            response = handle_request(message)
            if response is not None:
                sys.stdout.write(json.dumps(response, ensure_ascii=False) + "\n")
                sys.stdout.flush()
        except Exception as error:  # noqa: BLE001 - preserve the MCP process
            request_id = message.get("id") if isinstance(locals().get("message"), dict) else None
            if request_id is not None:
                response = {
                    "jsonrpc": "2.0",
                    "id": request_id,
                    "error": {"code": -32603, "message": str(error)},
                }
                sys.stdout.write(json.dumps(response, ensure_ascii=False) + "\n")
                sys.stdout.flush()


if __name__ == "__main__":
    main()
