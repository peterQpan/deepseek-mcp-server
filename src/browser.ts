import { chromium, type Browser, type Page } from 'playwright-core';
import { assertDeepSeekPage, DEEPSEEK_URL, isDeepSeekPage, validateCdpEndpoint } from './security.js';

export interface BrowserConfig {
  cdpEndpoint: string;
}

export class BrowserManager {
  private browser: Browser | null = null;
  private page: Page | null = null;
  private readonly config: BrowserConfig;

  constructor(config: BrowserConfig) {
    this.config = { cdpEndpoint: validateCdpEndpoint(config.cdpEndpoint) };
  }

  async connect(): Promise<Page> {
    this.browser = await chromium.connectOverCDP(this.config.cdpEndpoint);
    try {
      const context = this.browser.contexts()[0];
      if (!context) throw new Error('No browser context available.');
      const page = await context.newPage();
      this.page = page;

      // Prevent the managed tab from navigating to unrelated websites.
      page.on('framenavigated', frame => {
        if (frame === page.mainFrame() && !isDeepSeekPage(frame.url())) {
          void page.close().catch(() => undefined);
        }
      });

      await page.goto(DEEPSEEK_URL);
      assertDeepSeekPage(page.url());
      return page;
    } catch (error) {
      await this.disconnect().catch(() => undefined);
      throw error;
    }
  }

  getPage(): Page {
    if (!this.page || this.page.isClosed()) throw new Error('Browser page is unavailable.');
    assertDeepSeekPage(this.page.url());
    return this.page;
  }

  async disconnect(): Promise<void> {
    try {
      await this.page?.close();
    } finally {
      try {
        await this.browser?.close();
      } finally {
        this.page = null;
        this.browser = null;
      }
    }
  }
}
