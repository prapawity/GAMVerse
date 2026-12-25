/**
 * Opens the page with every state of the office frame (packages/client/frame.html) for the scripts of this folder. They need the Vite dev
 * server of packages/client and Chrome, and playwright-core, which is no dependency of this project: give its folder in PLAYWRIGHT_CORE.
 */
const ADDRESS = process.env.FRAME_URL ?? "http://localhost:5173/frame.html";
/** Long enough for two drawings and the measuring of the parts (ms). */
const DRAWN_MS = 60;

export async function openFrame({ width, height, touch = false }) {
  const loaded = await import(process.env.PLAYWRIGHT_CORE ? `${process.env.PLAYWRIGHT_CORE}/index.mjs` : "playwright-core");
  const browser = await loaded.chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch });
  await page.goto(`${ADDRESS}?state=list`);
  await page.waitForSelector("li");
  const states = await page.$$eval("li", (items) => items.map((item) => item.textContent));
  const look = (asked) => page.evaluate(async ({ wait, ...what }) => {
    window.look(what);
    await new Promise((done) => setTimeout(done, wait));
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, { lang: "en", text: 100, light: "day", wait: DRAWN_MS, ...asked });
  return { browser, page, states, look };
}
