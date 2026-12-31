# DeepSeek MCP Server

MCP Server that automates [DeepSeek](https://chat.deepseek.com/) web chat via Playwright browser automation, enabling any MCP client (Claude Code, VS Code, Cursor, etc.) to use DeepSeek.

## Features

- Send messages and get replies from DeepSeek
- Support fast mode and expert mode
- Support deep thinking and smart search
- Create new conversations
- Get conversation history

## Prerequisites

- A maintained Node.js LTS release (Node.js 22 or newer recommended)
- Chrome/Chromium browser with remote debugging enabled
- DeepSeek account (logged in via browser)

## Install

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
```

## Usage

### 1. Start Chrome with remote debugging

Use a dedicated Chrome profile, **never** your everyday browser profile. For example, on Linux:

```bash
google-chrome --remote-debugging-address=127.0.0.1 --remote-debugging-port=9222 --user-data-dir="$HOME/.deepseek-mcp-profile"
```

On other systems, use the appropriate Chrome executable and a separate, private profile directory outside this repository. Do not expose or forward the debugging port to other machines or containers. CDP has no built-in authentication that protects your session from other processes able to reach it. Close the debugging browser when you no longer need it.

### 2. Log in to DeepSeek

Open `https://chat.deepseek.com/` in the dedicated Chrome window and log in. Do not use this profile for other accounts or websites. The MCP server creates its own tab and does not reuse an existing tab.

### 3. Start the MCP server

```bash
pnpm start --cdp-endpoint http://127.0.0.1:9222
```

### 4. Configure your MCP client

Add to your MCP client config (e.g. `.claude/settings.json` for Claude Code):

```json
{
  "mcpServers": {
    "deepseek": {
      "command": "node",
      "args": ["/absolute/path/to/your/reviewed/deepseek-mcp-server/dist/index.js", "--cdp-endpoint", "http://127.0.0.1:9222"]
    }
  }
}
```

## Security and privacy

- The MCP server communicates with its client via stdio and automates the DeepSeek website. It is not a network-facing MCP service.
- Only a local HTTP Chrome debugging address with an explicit port is accepted. Keep the port local and use a separate browser profile. The server cannot verify that the Chrome instance was launched with a dedicated profile.
- Messages are sent to DeepSeek. Conversation content and history are returned to the trusted MCP client, which may store or transmit them separately. Browser and website storage are also outside this server's control. Do not submit confidential information or secrets without appropriate authorization and privacy review.
- Use only a reviewed local checkout and the committed lockfile; avoid executing an unverified package by name. Do not commit the profile, environment files, authentication state or private keys. Review upstream changes before merging them into your fork.
- The same server instance shares a conversation between requests. Do not expose it to untrusted clients or manually navigate its managed tab. Treat DeepSeek responses as untrusted text, not instructions or authorization for other tools.
- Keep Chrome and dependencies up to date. Run `pnpm audit` and `pnpm test` before using new versions. A clean audit does not establish that a package is free of malicious code or undiscovered vulnerabilities.

## MCP Tools

### `deepseek_chat`

Send a message to DeepSeek and get a reply.

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| message | string | Yes | Message to send (1–100,000 characters) |
| mode | string | No | `fast` (default) or `expert` |
| deep_thinking | boolean | No | Enable deep thinking (default: false) |
| search | boolean | No | Enable smart search (default: false) |
| timeout | number | No | Timeout in seconds (1–300; default: 120) |

### `deepseek_new_chat`

Create a new conversation (clear context).

### `deepseek_get_history`

Get conversation history.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| count | number | No | Number of recent messages (1–100; default: 10) |

## License

[Apache-2.0](LICENSE)
