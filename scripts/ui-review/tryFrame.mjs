/**
 * Uses the office frame with keyboard and pointer, as far as it works without a server: node scripts/ui-review/tryFrame.mjs
 * What it needs: browser.mjs. It ends with 1 when something does not work.
 */
import { openFrame } from "./browser.mjs";

/** Longer than a new button waits (NEW_BUTTON_WAIT_MS) and than the invented server of the page needs. */
const SETTLED_MS = 500;
const HOUR_MS = 3_600_000;

const { browser, page, look } = await openFrame({ width: 1440, height: 900 });
let wrong = 0;
const check = (what, works, more = "") => { if (!works) wrong += 1; console.log(`${works ? "ok   " : "WRONG"} ${what}${works ? "" : ` ${more}`}`); };
const wait = (ms = SETTLED_MS) => page.waitForTimeout(ms);
const at = async (state, more = {}) => { await look({ state, ...more }); await page.evaluate(() => { window.frameWishes.length = 0; }); await wait(); };
const wishes = () => page.evaluate(() => window.frameWishes.slice());
const asked = async (part) => (await wishes()).some((wish) => wish.includes(part));
const change = (code) => page.evaluate(`window.frameStore.change((${code})(window.frameStore.get()))`);
const focus = () => page.evaluate(() => document.activeElement === document.body ? "nothing" : document.activeElement.textContent.slice(0, 60) || document.activeElement.tagName);
const button = (name, within = "body") => page.locator(within).getByRole("button", { name }).filter({ visible: true }).first();
const panels = () => page.locator(".k-panel").count();
const words = (part) => page.locator(part).first().innerText();
page.setDefaultTimeout(6_000);
page.on("pageerror", (error) => check("no error in the page", false, error.message));

const parts = {
  async "panels open, Esc closes them, the focus returns"() {
    await at("desk");
    for (const door of ["People", "Chat", "Rooms", "Menu"]) {
      await page.locator(".k-rail-item", { hasText: door }).click();
      await wait(150);
      const opened = await panels();
      await page.keyboard.press("Escape");
      await wait(150);
      check(`${door}: opens, Esc closes, focus on its button`, opened === 1 && await panels() === 0 && (await focus()).includes(door), `${opened} ${await focus()}`);
    }
  },
  async "a row keeps the focus when it opens and closes"() {
    await at("people-here");
    const row = page.locator(".k-page .k-row").filter({ visible: true }).nth(3), name = (await row.innerText()).split("\n")[0];
    await row.focus();
    for (const now of ["true", "false"]) {
      await page.keyboard.press("Enter");
      await wait(200);
      check(`Enter ${now === "true" ? "opens" : "closes"} the row and the focus stays`, (await focus()).startsWith(name) && await page.evaluate(() => document.activeElement.getAttribute("aria-expanded")) === now, `${name} / ${await focus()}`);
    }
    await change("() => ({ chosen: 'p40' })");
    await wait(200);
    check("somebody chosen on the map is on the page", await page.locator(".k-opened-row").filter({ visible: true }).count() === 1);
  },
  async "a button that has just changed takes no press"() {
    await at("knock");
    await change("(state) => ({ matters: [{ kind: 'call', id: 'c', person: 'p3', name: 'Wichai', untilMs: state.nowMs + 30000 }] })");
    await wait(60);
    await page.locator(".f-ask button").last().click();
    check("the first press is not taken", !await asked("answerCall"));
    await wait();
    await page.locator(".f-ask button").last().click();
    check("half a second later it is", await asked("answerCall"), String(await wishes()));
    await at("desk-none");
    await change("(state) => ({ me: { ...state.me, atDesk: true } })");
    await wait(60);
    const before = (await wishes()).length;
    await page.locator(".k-bar .is-side").click();
    check("the bar too, when only its button is new", (await wishes()).length === before, String(await wishes()));
  },
  async "the talk list, its switch and phone count"() {
    await at("talk-list-more");
    const list = page.locator(".f-talk-list"), names = () => list.locator("li strong").allTextContents();
    const before = await names(), cover = await page.locator(".f-faces-place").boundingBox();
    check("only four names cover the corner", before.length === 4 && cover?.width === 240 && cover.height < 300, JSON.stringify(cover));
    await change("(state) => ({ talk: { ...state.talk, people: state.talk.people.map((p, i) => ({ ...p, talking: i === 4 })) } })");
    await wait(100);
    check("a speaker beyond the list does not move the names", JSON.stringify(await names()) === JSON.stringify(before));
    const more = list.getByRole("button", { name: "1 more" });
    await more.press("Enter");
    const toggle = page.getByRole("switch", { name: "Show names on the map" });
    await toggle.waitFor();
    await page.keyboard.press("Escape");
    check("Esc returns to the overflow button", (await focus()).includes("1 more"));
    await button("In the talk", ".k-bar").press("Enter");
    await toggle.press("Space");
    await page.keyboard.press("Escape");
    await at("talk-list");
    check("names stay hidden when the frame reopens", await list.count() === 0);
    await button("Start camera", ".k-bar").click();
    check("a camera still brings the faces back", await page.locator(".f-faces.is-wide").isVisible());
    await button("Stop camera", ".k-bar").click();
    await button("In the talk", ".k-bar").click();
    await toggle.press("Space");
    await page.keyboard.press("Escape");
    check("the names are back", await list.isVisible());
    await page.setViewportSize({ width: 390, height: 844 });
    await at("talk-list");
    check("on a phone only the count remains", await page.locator(".f-faces-place").count() === 0 && await button("In the talk 3", ".k-bar").isVisible());
    await page.setViewportSize({ width: 1440, height: 900 });
  },
  async "mic, camera and who hears"() {
    await at("talk");
    await button(/Turn off mic/).click();
    check("mic off", await asked('["setMic",false]'));
    await change("() => ({ mic: { state: 'blocked' } })");
    await wait(100);
    await page.locator('.k-bar [data-state="blocked"]').first().click();
    check("a blocked mic is tried again", await asked('["tryDeviceAgain","mic"]'), String(await wishes()));
    await at("deaf");
    await button("Hear everybody again", ".f-ask").click();
    await wait(200);
    check("hear everybody again, the sentence goes", await asked('["hearOthers",true]') && await page.locator(".f-ask").count() === 0);
    await at("deaf-knock");
    check("a knock is not hidden by it, the bar says it", /knock/i.test(await words(".f-ask")) && /sound/.test(await words(".f-now")), `${await words(".f-ask")} / ${await words(".f-now")}`);
  },
  async "messages"() {
    const field = page.locator(".f-write :is(input, textarea)");
    await at("chat");
    await field.fill("draft");
    await page.keyboard.press("Escape");
    await wait(200);
    await page.locator(".k-rail-item", { hasText: "Chat" }).click();
    await wait(200);
    if (await field.count() === 0) await page.locator(".k-panel .k-row").filter({ visible: true }).first().click();
    await wait(200);
    check("what I typed is still there after closing", await field.inputValue().catch(() => "no field") === "draft");
    await field.fill("hello");
    await page.keyboard.press("Enter");
    await wait(200);
    check("Enter sends, and my message is shown", await asked('"hello"') && await page.locator(".f-lines").getByText("hello").isVisible());
    const talk = "(state, more) => ({ chat: { ...state.chat, talk: { ...state.chat.talk, messages: { state: 'ready', items: more(state.chat.talk.messages.items) } } } })";
    const add = (id, mine) => change(`(state) => (${talk})(state, (items) => [...items, ...Array.from({ length: ${id === "many" ? 14 : 1} }, (_, at) => ({ id: "${id}" + at, mine: ${mine}, name: "Manee", picture: null, atMs: state.nowMs, text: "${id} " + at, way: "sent" }))])`);
    const lines = () => page.locator(".f-lines > :not([hidden])").allInnerTexts();
    await add("many", false);
    await wait(100);
    await button(/Earlier/).click();
    await wait(100);
    const reading = String(await lines());
    await add("late", false);
    await wait(100);
    check("a new message does not move what I read", String(await lines()) === reading && await button(/New message/i, ".f-turn").count() === 1, `${reading} / ${await lines()}`);
    await button(/New message/i, ".f-turn").click();
    await wait(100);
    check("... and one press shows it", (await lines()).join().includes("late 0"), String(await lines()));
  },
  async "booking a room"() {
    // Somebody else books the time that is written at the bottom of the panel, in the first room.
    const takeIt = () => change(`(state) => { const time = document.querySelector(".k-panel > footer").innerText.match(/(\\d\\d):(\\d\\d)/), from = state.booking.dayMs + time[1] * ${HOUR_MS} + time[2] * 60000, items = state.booking.rooms.items; return { booking: { ...state.booking, rooms: { state: "ready", items: items.map((room, at) => at === 0 ? { ...room, taken: [...room.taken, { fromMs: from, toMs: from + ${HOUR_MS} }] } : room) } } }; }`);
    await at("book");
    const book = page.locator(".k-panel > footer").getByRole("button", { name: /Book/ }), chosen = await words(".k-panel > footer");
    await change("(state) => ({ nowMs: state.nowMs + 240000 })");
    await wait();
    check("the proposed time stays while minutes pass", await words(".k-panel > footer") === chosen, `${chosen} / ${await words(".k-panel > footer")}`);
    await takeIt();
    await wait(60);
    await book.click();
    check("taken by somebody else: it says so, and a press that was on its way books nothing", await page.locator(".f-moved").count() === 1 && !await asked('"book"'), `${await words(".k-panel > footer")} ${await wishes()}`);
    await wait();
    await book.dblclick();
    await wait();
    const booked = (await wishes()).filter((wish) => wish.startsWith('["book"')).length;
    check("two quick presses book once, and it says booked", booked === 1 && await page.locator(".f-booked").count() === 1 && await book.count() === 0, `${booked} ${await words(".k-panel > footer")}`);
    await page.locator(".k-panel > footer").getByRole("button").first().click();
    await wait(150);
    await page.locator(".k-page .k-row").filter({ visible: true }).last().click();
    await wait(150);
    await button(/Give/).click();
    await wait(150);
    check("giving back asks first", await page.locator(".k-question").count() === 1 && !await asked("giveBack"));
    await page.locator(".k-question").getByRole("button").last().click();
    await wait(150);
    check("... then gives it back", await asked("giveBack"));
  },
  async "a time that I chose myself and that is taken"() {
    await at("book");
    await page.locator(".f-line .k-answer, .f-line label", { hasText: "11:30" }).first().click();
    await change(`(state) => ({ booking: { ...state.booking, rooms: { state: "ready", items: state.booking.rooms.items.map((room, at) => at === 0 ? { ...room, taken: [...room.taken, { fromMs: state.booking.dayMs + 11.5 * ${HOUR_MS}, toMs: state.booking.dayMs + 12.5 * ${HOUR_MS} }] } : room) } } })`);
    await wait();
    await page.locator(".k-panel > footer").getByRole("button", { name: /Book/ }).click({ force: true });
    check("cannot be booked", !await asked('"book"'), String(await wishes()));
  },
  async "furnishing"() {
    await at("furnish");
    await change("(state) => ({ furnish: { ...state.furnish, changed: true } })");
    await wait(100);
    const close = page.locator(".k-panel > header").getByRole("button", { name: "Close" });
    await close.click();
    await wait(100);
    check("closing unsaved work asks", await page.locator(".k-question").count() === 1);
    await close.click();
    await wait(100);
    check("a second Close throws nothing away", !await asked('"stop"') && await panels() === 1, String(await wishes()));
  },
  async "the map knows which part of it is free"() {
    await at("desk");
    const place = () => page.locator("[data-figure=me]").boundingBox(), before = await place();
    await page.locator(".k-rail-item", { hasText: "People" }).click();
    await wait(300);
    const after = await place(), panel = await page.locator(".f-panel").boundingBox();
    check("my figure moves out from under a panel", after.x > panel.x + panel.width && after.x !== before.x, JSON.stringify([before, after, panel]));
    await at("meeting");
    check("behind a document the map takes no focus", await page.locator(".f-map[inert]").count() === 1);
  },
  async "leaving"() {
    await at("leave");
    await page.keyboard.press("Escape");
    await wait(200);
    check("Esc answers with stay", await page.locator(".f-leave").count() === 0 && !await asked("leaveOffice"));
    await page.setViewportSize({ width: 390, height: 844 });
    await at("in-talk", { text: 150 });
    await page.locator(".k-bar .is-danger").click();
    check("on a phone with the largest letters one can leave beside an open panel", await asked("leaveTalk"));
    await page.setViewportSize({ width: 1440, height: 900 });
  },
};

try {
  for (const [name, run] of Object.entries(parts)) {
    try { await run(); } catch (error) { check(name, false, `stopped: ${error.message.slice(0, 200)}`); }
  }
} finally { await browser.close(); }
console.log(`${wrong} wrong`);
process.exitCode = wrong > 0 ? 1 : 0;
