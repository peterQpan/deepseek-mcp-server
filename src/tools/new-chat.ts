import type { Page } from 'playwright-core';
import { requireNotOnSignInPage } from '../utils/helpers.js';
import { DEEPSEEK_URL } from '../security.js';
import { selectors } from '../utils/selectors.js';

export async function deepseekNewChat(page: Page): Promise<{ success: boolean; message: string }> {
  await requireNotOnSignInPage(page);
  await page.goto(DEEPSEEK_URL);
  await requireNotOnSignInPage(page);
  await page.getByRole('textbox', { name: selectors.input.textbox.name }).waitFor({ state: 'visible', timeout: 10000 });
  await requireNotOnSignInPage(page);

  return { success: true, message: '已创建新对话' };
}
