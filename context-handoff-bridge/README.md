# Context Handoff Bridge

Estimate how much of a token budget a conversation uses, then prepare a short Markdown handoff for a new session. The same functions are available through a command line and a local Model Context Protocol (MCP) server. Both use Node.js built-ins.

## Try the sample

Run these commands from this directory with Node.js 20 or later. The examples use a shell with standard input redirection.

```sh
node bridge.mjs status < example.json
node bridge.mjs handoff < example.json
node --test bridge.test.mjs
```

The sample gallery conversation uses an estimated 51 tokens. The handoff keeps the initial goal, the most recent four other user or assistant messages, a note and the next step. Each excerpt is limited to 800 Unicode code points. Review the output before saving it or copying it into another session.

## Bring your own messages

Use the shape in [example.json](example.json). Set `maxTokens` to your desired positive integer budget. Supply at least one message with a `role` and nonempty text `content`. Supported roles are `user`, `assistant`, `system` and `tool`. The strings `customNote` and `nextStepsOverride` are optional. Each input document can contain up to 8,388,608 UTF-16 code units.

Status includes all four roles. The estimator uses text length, punctuation and non-ASCII characters. Long messages are sampled. Actual token counts depend on the model, tokenizer, hidden instructions and message framing. The tool has no visibility into host usage or billing. The planning thresholds are 65% for a warning, 75% for a handoff and 100% for a full budget.

## Connect an MCP client

Configure a standard input/output server with `node` as the command and the absolute path to `bridge.mjs` followed by `mcp` as two arguments. For clients using an `mcpServers` configuration, replace the path in this example.

```json
{
  "mcpServers": {
    "context-handoff": {
      "command": "node",
      "args": ["/absolute/path/to/context-handoff-bridge/bridge.mjs", "mcp"]
    }
  }
}
```

The server uses newline-delimited JSON-RPC and advertises MCP revision 2025-06-18. Pass the same JSON object to `ctx_status` for estimated usage or `ctx_handoff` for Markdown. The server is stateless, so each call needs its own messages.

## Privacy and scope

Only send excerpts you have permission to share. The bridge reads standard input, returns results on standard output and sends errors to standard error. It has no web listener, session archive, automatic browser integration or launch hooks. The MCP client can still send or retain its inputs and outputs. System and tool message text is omitted from the handoff. User and assistant excerpts, notes and next steps may contain sensitive data or untrusted instructions. Review them manually.

This public edition adapts the estimator and handoff logic from Context Window & Auto-Handoff Bridge. The original project credited [Antigravity Context Window Monitor](https://github.com/AGI-is-going-to-arrive/Antigravity-Context-Window-Monitor) as design inspiration.
