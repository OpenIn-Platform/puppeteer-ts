import puppeteer, { type Browser, type Cookie } from 'puppeteer';

function getLaunchOptions(): NonNullable<Parameters<typeof puppeteer.launch>[0]> {
  const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
  return {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
    ],
    ...(executablePath ? { executablePath } : {}),
  };
}

export class CourtseePuppeteer {
  private status: 'processing' | 'idle' = 'idle';
  private cookies: Cookie[] = [];

  constructor(
    private readonly email: string,
    private readonly password: string,
    private readonly log: (msg: string, ...args: unknown[]) => void = console.log.bind(console),
    private readonly logError: (msg: string, ...args: unknown[]) => void = console.error.bind(console),
  ) {}

  private setIdle() {
    this.status = 'idle';
  }

  private setProcessing() {
    this.status = 'processing';
  }

  private async waitForStatus() {
    while (this.status === 'processing') {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  async login({ skipWaiting = false }: { skipWaiting?: boolean } = {}) {
    this.log('Courtsee: logging in');
    if (!skipWaiting) {
      await this.waitForStatus();
    }

    try {
      this.setProcessing();
      const browser = await puppeteer.launch(getLaunchOptions());
      const page = await browser.newPage();
      await page.goto('https://courtsee.com/auth/login');

      let isLoggedIn = true;
      let timeout = 0;
      while (timeout < 3) {
        if (
          await page.evaluate(
            () => document.querySelector('input[name="email"]') !== null,
          )
        ) {
          isLoggedIn = false;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 5000));
        timeout += 1;
      }

      if (isLoggedIn) {
        this.cookies = await browser.cookies();
        await page.close();
        await browser.close();
        this.setIdle();
        return 'Already logged in';
      }

      await new Promise((resolve) => setTimeout(resolve, 5000));

      this.log('Courtsee: typing email');
      for (const char of this.email) {
        await page.focus('input[name="email"]');
        await page.type('input[name="email"]', char);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      this.log('Courtsee: typing password');
      for (const char of this.password) {
        await page.focus('input[name="password"]');
        await page.type('input[name="password"]', char);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      await page.click('button[type="submit"]');

      timeout = 0;
      while (timeout < 5) {
        const u = page.url();
        if (u === 'https://courtsee.com' || u === 'https://courtsee.com/') {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 5000));
        timeout += 1;
      }

      this.cookies = await browser.cookies();
      await page.close();
      await browser.close();

      this.setIdle();
      return 'Login successful';
    } catch (error) {
      this.setIdle();
      this.logError('Courtsee: login failed', error);
      return 'Failed to login';
    }
  }

  async extractCourtseeVideo(url: string): Promise<string> {
    this.log('Courtsee: extracting m3u8', url);
    await this.waitForStatus();

    let browser: Browser | undefined;
    try {
      this.setProcessing();
      browser = await puppeteer.launch(getLaunchOptions());

      if (!this.cookies?.length) {
        await this.login({ skipWaiting: true });
        this.setProcessing();
      }

      await browser.setCookie(...this.cookies);
      const page = await browser.newPage();
      await page.goto(url);

      let m3u8Request: string | null = null;
      page.on('request', (request) => {
        const reqUrl = request.url();
        if (reqUrl.includes('stream_0/stream.m3u8')) {
          m3u8Request = reqUrl;
        }
      });

      const maxTimeout = 12 * 5;
      let timeout = 0;
      while (!m3u8Request) {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        timeout += 1;
        if (timeout > maxTimeout) {
          throw new Error('Timeout waiting for m3u8 request');
        }
      }

      await page.close();
      await browser.close();
      browser = undefined;

      this.setIdle();
      return m3u8Request;
    } catch (error) {
      if (browser) {
        await browser.close().catch(() => {});
      }
      this.setIdle();
      this.logError('Courtsee: extract failed', error);
      throw error;
    }
  }
}
