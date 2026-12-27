import { createRequire } from "node:module";
import { installAudioPeers } from "./audioPeers.mjs";
import { audioPlan, TrialError } from "./checks.mjs";

const client = createRequire(new URL("../../packages/client/package.json", import.meta.url));
const testing = createRequire(new URL("../../.loadtest/package.json", import.meta.url));
const AUDIO_URL = "wss://localhost:17880";
const PAGE_URL = "https://localhost:17880/";
const CONNECT_LIMIT_MS = 60000;
const SAMPLE_LIMIT_MS = 10000;
const CLOSE_LIMIT_MS = 12000;

async function bounded(work, ms) {
  let timer;
  try {
    return await Promise.race([
      work,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new TrialError("Voice browser timed out")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function openVoiceLab(teamCount) {
  const { chromium } = testing("playwright-core");
  const browsers = [];
  const closeBrowsers = () => Promise.allSettled(browsers.map((browser) => browser.close()));
  const pages = [];
  try {
    for (let i = 0; i < teamCount; i++) {
      // Separate browser processes keep simultaneous WebRTC playback independent across teams.
      const browser = await chromium.launch({
        channel: "chrome",
        headless: true,
        args: [
          "--autoplay-policy=no-user-gesture-required",
          "--disable-background-timer-throttling",
          "--disable-backgrounding-occluded-windows",
          "--disable-renderer-backgrounding",
        ],
      });
      browsers.push(browser);
      const page = await browser.newPage({ ignoreHTTPSErrors: true });
      pages.push(page);
      // Use the local LiveKit origin so Chromium opens same-origin sockets. Keep application cookies off these pages.
      const response = await page.goto(PAGE_URL);
      if (!response?.ok() || page.url() !== PAGE_URL) throw Error("Local voice service unavailable");
      await page.setContent("<!doctype html><title>Local audio check</title>");
      await page.addScriptTag({ path: client.resolve("livekit-client") });
      await page.evaluate(installAudioPeers, audioPlan(i));
    }
  } catch (error) {
    await closeBrowsers();
    throw error;
  }
  return {
    async connect(team, grants) {
      if (!grants.every(({ url, token }) => url === AUDIO_URL && typeof token === "string" && token))
        throw Error("Expected local meeting grants");
      const page = pages[team];
      const tickets = grants.map(({ url, token }) => ({ url, token }));
      await bounded(
        page.evaluate((tickets) => window.trialAudio.connect(tickets), tickets),
        CONNECT_LIMIT_MS,
      );
    },
    publish: () =>
      bounded(Promise.all(pages.map((page) => page.evaluate(() => window.trialAudio.publish()))), CONNECT_LIMIT_MS),
    sample: () =>
      bounded(Promise.all(pages.map((page) => page.evaluate(() => window.trialAudio.sample()))), SAMPLE_LIMIT_MS),
    async close() {
      try {
        await bounded(
          Promise.allSettled(pages.map((page) => page.evaluate(() => window.trialAudio.close()))),
          CLOSE_LIMIT_MS,
        );
      } finally {
        await closeBrowsers();
      }
    },
  };
}
