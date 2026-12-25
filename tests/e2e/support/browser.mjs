import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const systemBrowsers = {
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/opt/homebrew/bin/chromium',
  ],
  win32: [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)']]
    .filter(Boolean)
    .map((folder) => `${folder}\\Google\\Chrome\\Application\\chrome.exe`),
  linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
};

/**
 * Launch Chrome/Chromium on the real GPU. Forcing SwiftShader (software WebGL)
 * is slower and sometimes loses the WebGL context, leaving a blank city; it is
 * only allowed as the fallback for machines without a GPU.
 */
export function launchBrowser() {
  const executablePath =
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ??
    (systemBrowsers[process.platform] ?? []).find((path) => existsSync(path));
  return chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
  });
}
