#!/usr/bin/env node

import { parseArgs } from 'node:util';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { BrowserManager } from './browser.js';
import { ChatLock } from './utils/lock.js';
import { deepseekChat } from './tools/chat.js';
import { deepseekNewChat } from './tools/new-chat.js';
import { deepseekGetHistory } from './tools/history.js';
import { DEFAULT_CDP_ENDPOINT } from './security.js';

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--') args.shift();
  const { values } = parseArgs({
    args,
    options: { 'cdp-endpoint': { type: 'string', default: DEFAULT_CDP_ENDPOINT } },
    strict: true,
  });

  const server = new McpServer({ name: 'deepseek-mcp-server', version: '0.1.0' });
  const chatLock = new ChatLock();
  const browserManager = new BrowserManager({ cdpEndpoint: values['cdp-endpoint']! });

  async function withPage<T>(operation: () => Promise<T>) {
    await chatLock.acquire();
    try {
      const result = await operation();
      return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      const message = error instanceof Error && error.message.startsWith('NOT_LOGGED_IN:')
        ? 'Not logged in. Sign in to DeepSeek in the dedicated browser profile.'
        : 'DeepSeek operation failed. Check the dedicated browser, sign-in state and page.';
      // Playwright errors may include prompt text, URLs or browser details.
      return { isError: true, content: [{ type: 'text' as const, text: JSON.stringify({ error: message }) }] };
    } finally {
      chatLock.release();
    }
  }

  server.tool('deepseek_chat', 'Send a message to DeepSeek and get a reply', {
    message: z.string().min(1).max(100_000).describe('Message to send to DeepSeek'),
    mode: z.enum(['fast', 'expert']).default('fast'),
    deep_thinking: z.boolean().default(false),
    search: z.boolean().default(false),
    timeout: z.number().int().min(1).max(300).default(120),
  }, async params => withPage(() => deepseekChat(browserManager.getPage(), params)));

  server.tool('deepseek_new_chat', 'Create a new DeepSeek conversation', {},
    async () => withPage(() => deepseekNewChat(browserManager.getPage())));

  server.tool('deepseek_get_history', 'Get current conversation history', {
    count: z.number().int().min(1).max(100).default(10),
  }, async params => withPage(() => deepseekGetHistory(browserManager.getPage(), params)));

  try {
    await browserManager.connect();
    const transport = new StdioServerTransport();
    await server.connect(transport);
  } catch (error) {
    await browserManager.disconnect().catch(() => undefined);
    throw error;
  }

  const shutdown = async () => {
    await browserManager.disconnect().catch(() => undefined);
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

main().catch(() => {
  console.error('Failed to start DeepSeek MCP. Check arguments and the dedicated local Chrome debugging instance.');
  process.exitCode = 1;
});
