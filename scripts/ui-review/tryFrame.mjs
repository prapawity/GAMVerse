/**
 * Uses the office frame with keyboard and pointer, as far as it works without a server: node scripts/ui-review/tryFrame.mjs
 * What it needs: browser.mjs. It ends with 1 when something does not work.
 */
import { openFrame } from "./browser.mjs";

/** Longer than a new button waits (NEW_BUTTON_WAIT_MS) and than the invented server of the page needs. */
const SETTLED_MS = 500;
const HOUR_MS = 3_600_000;

const { browser, page, look } = await openFrame({ width: 1440, height: 900, touch: true });
let wrong = 0;
const check = (what, works, more = "") => { if (!works) wrong += 1; console.log(`${works ? "ok   " : "WRONG"} ${what}${works ? "" : ` ${more}`}`); };
const wait = (ms = SETTLED_MS) => page.waitForTimeout(ms);
const at = async (state, more = {}) => { await look({ state, ...more }); await page.evaluate(() => { window.frameWishes.length = 0; }); await wait(); };
const wishes = () => page.evaluate(() => window.frameWishes.slice());
const asked = async (part) => (await wishes()).some((wish) => wish.includes(part));
const change = (code) => page.evaluate(`window.frameStore.change((${code})(window.frameStore.get()))`);
const focus = () => page.evaluate(() => document.activeElement === document.body ? "nothing" : document.activeElement.textContent.slice(0, 60) || document.activeElement.tagName);
const button = (name, within = "body") => page.locator(within).getByRole("button", { name }).filter({ visible: true }).first();
const invitations = async () => (await wishes()).map(wish => JSON.parse(wish)).filter(([name]) => name === "invitation").map(([, text]) => text);
const panels = () => page.locator(".k-panel").count();
const words = (part) => page.locator(part).first().innerText();
const hud = () => page.evaluate(() => window.measureHud());
const media = () => page.locator(".f-media-dock [data-state], .k-bar-lines").evaluateAll(parts => JSON.stringify(parts.map(part => {
  const { x, y, width, height } = part.getBoundingClientRect();
  return [x, y, width, height];
})));
const desktop = { width: 1440, height: 900 }, phone = { width: 390, height: 844 };
const dock = ".f-map-tools", pad = ".walk-pad";
// Match the visible count, including the optional Thai word joiner that keeps คนใน together.
const idleActionFits = locator => locator.evaluate(item => {
  const label = item.querySelector(".k-words") ?? item.lastElementChild;
  const box = item.getBoundingClientRect(), word = label.getBoundingClientRect();
  return Number.parseFloat(getComputedStyle(label).fontSize) >= 16 && item.scrollWidth <= item.clientWidth + 1 &&
    word.left >= box.left && word.right <= box.right && word.top >= box.top && word.bottom <= box.bottom;
});
const dockOutline = locator => locator.evaluate(item => {
  const main = getComputedStyle(item), neighbour = getComputedStyle(item.parentElement.querySelector(".k-btn:not(.is-main)"));
  return main.borderStyle === "solid" && main.borderColor === neighbour.borderColor &&
    main.borderWidth === neighbour.borderWidth && main.borderColor !== main.backgroundColor;
});
const reachable = locator => locator.evaluateAll(items => {
  if (items.length !== 1) return false;
  const [item] = items, box = item.getBoundingClientRect();
  return box.width >= 48 && box.height >= 48 && box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight &&
    item.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
});
const fullyPressable = locator => locator.evaluate(item => {
  const box = item.getBoundingClientRect(), insetPx = 8;
  return [[box.left + insetPx, box.top + insetPx], [box.right - insetPx, box.top + insetPx],
    [box.left + insetPx, box.bottom - insetPx], [box.right - insetPx, box.bottom - insetPx],
    [box.left + box.width / 2, box.top + box.height / 2]].every(([x, y]) => item.contains(document.elementFromPoint(x, y)));
});
page.setDefaultTimeout(6_000);
page.on("pageerror", (error) => check("no error in the page", false, error.message));

// Check actual targets and their hit areas. A button below a scroll fold is not a visible answer.
const cardFits = expected => page.locator(".f-ask").evaluate((card, count) => {
  const box = card.getBoundingClientRect(), bar = document.querySelector(".f-bar").getBoundingClientRect();
  const buttons = [...card.querySelectorAll("button")];
  return buttons.length === count && box.height <= (innerWidth <= 800 ? 150 : 96) && box.top >= 0 && box.bottom <= bar.top &&
    box.left >= 0 && box.right <= innerWidth && buttons.every((button, index) => {
      const b = button.getBoundingClientRect(), previous = buttons[index - 1]?.getBoundingClientRect();
      const word = button.querySelector(".k-words");
      return b.width >= 48 && b.height >= 48 && (!previous || (b.left - previous.right >= 8 && b.top === previous.top)) &&
        b.left >= box.left && b.right <= box.right && b.top >= box.top && b.bottom <= box.bottom &&
        word.scrollWidth <= word.clientWidth + 1 && button.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));
    });
}, expected);

const parts = {
  async "Today opens only on request, and the dock offers each action once"() {
    await at("desk");
    const appointment = button(/Project meeting/, ".f-now");
    check("no morning card, even with appointments and unread chat", await page.locator(".f-today, .f-ask, .k-panel").count() === 0);
    await appointment.press("Enter");
    check("the appointment opens Today", await asked('["open","today"]') && await panels() === 1);
    await page.keyboard.press("Escape");
    check("Esc closes Today and returns to the appointment", await panels() === 0 && (await focus()).includes("Project meeting"));
    await at("desk-none");
    const mediaDock = ".f-media-dock";
    check("one desk shortcut", await button("Go to my desk", mediaDock).count() === 1);
    await button("Go to my desk", mediaDock).press("Enter");
    check("desk travel reaches the office", await asked("goToMyDesk"));
    await change("() => ({ matters: [{ kind: 'deskGiven' }] })");
    check("a desk announcement replaces the shortcut", await button("Go to my desk", mediaDock).count() === 0 && await button("Go to assigned desk", ".k-bar").isVisible());
    await wait();
    await button("Go to assigned desk", ".k-bar").press("Enter");
    check("only the announcement's action acknowledges it and requests a walk",
      (await wishes()).slice(-2).join() === '["putAway","deskGiven"],["goToMyDesk"]' && !await button("Go to assigned desk", ".k-bar").count());
    for (const state of ["idle-3d", "idle-eyes"]) {
      await at(state);
      check(state + " keeps zoom in Menu", await page.locator(dock + " button").count() === 3 && await page.locator(".world-control-dock").count() === 0);
      await button("Toys", dock).click();
      await button("From above (2D)", dock).click();
      check(state + " opens toys and returns to 2D", await asked("openToys") && await asked('["setView","2d"]'));
    }
  },
  async "walking controls and a floor press between arrows"() {
    await page.setViewportSize(phone);
    try {
      await at("idle", { text: 150 });
      const before = await media(), arrows = page.locator(pad + " button"), toggle = page.locator(dock + " [aria-expanded]");
      check("phone starts without a card or pad", await page.locator(".f-today, .f-ask, .walk-pad").count() === 0 && await toggle.innerText() === "Walking buttons");
      await toggle.tap();
      check("four arrows and a way to hide them", await arrows.count() === 4 && await toggle.innerText() === "Hide walking buttons");
      const [up, left, back, right] = await arrows.evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()));
      check("48 px targets and 8 px gaps", [up, left, back, right].every(rect => rect.width === 48 && rect.height === 48) &&
        back.left - left.right === 8 && right.left - back.right === 8 && back.top - up.bottom === 8);
      check("dock and arrows report covers, media stays put", await page.locator(".walk-pad[data-covers-map], .f-map-tools[data-covers-map]").count() === 2 && await media() === before);
      await arrows.first().press("Space");
      check("keyboard holds and releases Forward", (await wishes()).slice(-2).join() === '["keys","KeyW"],["keys"]');
      await arrows.nth(2).tap();
      check("a touch releases Back", (await wishes()).slice(-2).join() === '["keys","KeyS"],["keys"]');
      await toggle.focus();
      await page.mouse.move(up.x + 24, up.y + 24);
      await page.mouse.down();
      check("mouse holds Forward", (await wishes()).at(-1) === '["keys","KeyW"]');
      await page.keyboard.press("Enter");
      check("hiding while held sends stop before mouseup", await arrows.count() === 0 && (await wishes()).at(-1) === '["keys"]');
      await page.mouse.up();
      await toggle.press("Space");
      await at("idle", { text: 150 });
      check("arrows stay on after reopening", await arrows.count() === 4);
      const gap = { x: left.right + 4, y: left.top + 24 };
      check("the gap hits the map", await page.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest(".l-map")), gap));
      await page.touchscreen.tap(gap.x, gap.y);
      check("pressing that gap starts a walk and leaves Stop", await asked('"floor"') && await button("Stop walking", ".f-ask").isVisible() && await arrows.count() === 0);
      await wait();
      await button("Stop walking", ".f-ask").click();
      check("stopping restores the pad", await arrows.count() === 4 && await media() === before);
      await toggle.click();
      await at("talk-list", { text: 150 });
      check("off stays off in a talk", await arrows.count() === 0);
      await toggle.click();
      const talkPad = await page.locator(pad).boundingBox();
      const figureBottom = await page.locator("[data-body=me], [data-figure=me]").evaluateAll(parts => Math.max(...parts.map(part => part.getBoundingClientRect().bottom)));
      check("the talk uses the same pad with room above it", talkPad?.width === 160 && talkPad.y - figureBottom >= 8 && (await hud()).clearFigure, JSON.stringify({ talkPad, figureBottom }));
      await toggle.click();
    } finally {
      await page.mouse.up();
      await page.setViewportSize(desktop);
    }
  },
  async "idle and walking HUD budgets and figure clearance"() {
    try {
      for (const size of [desktop, phone]) {
        await page.setViewportSize(size);
        for (const lang of ["th", "en"]) for (const text of [100, 150]) {
          const cases = size === desktop
            ? [["idle", 20, 74], ["desk-none", 20, 74], ["walking", 20, 74], ["idle-3d", 20, 74], ["idle-eyes", 22, 70]]
            : [["pad-off", 28, 65], ["desk-none", 28, 65], ["walking", 36, 50], ["pad-on"]];
          for (const [state, max, min] of cases) {
            await look({ state, lang, text });
            const result = await hud(), where = `${size.width} ${lang} ${text}% ${state}`;
            const budget = text === 100 ? (max ? [max, min] : null)
              : ["idle", "desk-none", "pad-off"].includes(state) ? (size === desktop ? [26, 64] : [42, 55]) : null;
            check(where + " figure and name are clear", result.clearFigure, JSON.stringify(result));
            if (budget) check(`${where} covered ${result.covered.toFixed(1)}%, clear ${result.clear.toFixed(1)}%`,
              result.covered <= budget[0] && result.clear >= budget[1], JSON.stringify(budget));
            if (state !== "walking") {
              const row = await page.locator(dock + " button").evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()));
              check(where + " dock is a single 48 px row", row.length > 0 && row.every(item => item.height === 48 && item.top === row[0].top && item.left >= 0 && item.right <= size.width));
            }
          }
        }
      }
    } finally { await page.setViewportSize(desktop); }
  },
  async "card HUD budgets and fixed media controls"() {
    try {
      for (const size of [desktop, phone]) {
        await page.setViewportSize(size);
        const cases = size === desktop
          ? [["talk-card", 28, 52], ["people-talk-card", 56, 40], ["rooms-talk-card", 68, 30]]
          : [["meeting-card", 54, 45]];
        for (const lang of ["th", "en"]) for (const text of [100, 150]) {
          for (const [state, max, min] of cases) {
            await look({ state, lang, text });
            const result = await hud(), where = `${size.width} ${lang} ${text}% ${state}`, before = await media();
            const panel = state.startsWith("people-") || state.startsWith("rooms-");
            check(where + " has the expected panel, talk and one card", await panels() === Number(panel) &&
              await page.locator(".f-ask[data-covers-map]").count() === 1 && await page.locator(".f-tools").count() === 1 &&
              (text !== 100 || await page.locator(".f-session-strip").count() === 1));
            check(where + " has one row of reachable answers", await cardFits(size === desktop ? 3 : 2));
            check(where + " figure and name are clear", result.clearFigure, JSON.stringify(result));
            if (text === 100) check(`${where} covered ${result.covered.toFixed(1)}%, clear ${result.clear.toFixed(1)}%`,
              result.covered <= max && result.clear >= min, JSON.stringify({ max, min }));
            await change("() => ({ matters: [] })");
            await wait(100);
            check(where + " removing the card keeps media and audience fixed", await media() === before && await page.locator(".f-ask").count() === 0);
          }
        }
      }
    } finally { await page.setViewportSize(desktop); }
  },
  async "consent answers stay together and no close grants permission"() {
    try {
      for (const size of [desktop, phone]) {
        await page.setViewportSize(size);
        for (const lang of ["th", "en"]) for (const text of [100, 150]) {
          for (const state of ["card-queue", "knock-long", "camera-card", "mic-card", "share-card"]) {
            await look({ state, lang, text });
            check(`${size.width} ${lang} ${text}% ${state} keeps both answers visible`, await cardFits(2));
          }
        }
      }
      await at("card-queue");
      const answers = page.locator(".f-ask button");
      check("the recording terms are available and two more questions wait", (await words(".f-ask")).includes("60 minutes") && await words(".f-waiting") === "2 more waiting");
      const terms = page.locator(".f-ask-text");
      await terms.press("End");
      await wait();
      check("the keyboard reaches the last recording term with both answers still visible", await terms.evaluate(part =>
        document.activeElement === part && part.scrollHeight > part.clientHeight && part.scrollHeight - part.clientHeight - part.scrollTop < 2) && await cardFits(2));
      await answers.last().press("Escape");
      check("Escape on Agree declines only this recording", await asked('["answerRecording","r",false]') && await words(".f-waiting") === "1 more waiting");
      await answers.last().click();
      check("the new knock takes no press meant for the previous question", !await asked("answerKnock"));
      await wait();
      await answers.first().press("Enter");
      await wait();
      check("declining a knock advances to speaking permission", await asked('["answerKnock","k",false]') && await cardFits(2) &&
        await page.locator(".f-waiting").count() === 0 && await answers.last().innerText() === "Let them speak");
      await answers.last().press("Escape");
      check("nothing was granted by closing the queue", (await wishes()).join() === '["answerRecording","r",false],["answerKnock","k",false],["answerSpeaking","s",false]');
      for (const [state, no] of [["camera-card", "deviceProblem camera blocked"], ["mic-card", "trouble micAfterLoss"]]) {
        await at(state);
        await answers.last().press("Escape");
        check(state + " Escape keeps the device off", (await wishes()).join() === JSON.stringify(["putAway", no]));
      }
      await at("share-card");
      await answers.last().press("Escape");
      check("Esc never shows a paused screen to new people", (await wishes()).length === 0 && await cardFits(2));
    } finally { await page.setViewportSize(desktop); }
  },
  async "invite the first colleague and make a fresh link of the chosen kind"() {
    try {
      for (const size of [desktop, phone]) for (const lang of ["th", "en"]) for (const text of [100, 150]) {
        await page.setViewportSize(size);
        const th = lang === "th", where = `${size.width} ${lang} ${text}%`;
        const invite = button(th ? "ชวนเพื่อนร่วมงาน" : "Invite colleagues");
        const make = button(th ? "สร้างและคัดลอกลิงก์" : "Make and copy link", ".k-panel");
        await at("invite-first", { lang, text });
        const before = await media();
        check(where + " invite takes priority over choosing a desk", await reachable(invite));
        check(where + " the whole invite label fits", await idleActionFits(invite));
        if (size === phone) check(where + " Invite has the dock outline", await dockOutline(invite));
        await invite.press("Enter");
        const openMedia = await media();
        check(where + " one more press makes and copies", await reachable(make) && before === await media());
        await make.press("Enter");
        check(where + " copied for one person and no URL left to reuse", await asked("makeLink") &&
          (await words(".k-panel")).replaceAll("\u2060", "").includes(th ? "ลิงก์นี้ใช้ได้คนเดียว" : "This link works for one person") &&
          await page.locator(".k-panel input").count() === 0);
        const many = page.getByRole("radio").last();
        await many.click();
        await make.click();
        check(where + " many stays chosen for the next link", await many.isChecked() && await reachable(make) &&
          (await words(".k-panel")).includes(th ? "7 วัน" : "7 days"));
        await page.keyboard.press("Escape");
        check(where + " Escape returns to the office without moving media", await panels() === 0 && before === await media());
        check(where + " closing Invite keeps the open panel's media bounds", openMedia === await media());
        await at("invite-link", { lang, text });
        check(where + " clipboard refusal selects the link in a read-only field",
          await page.locator("input.calm-address").evaluate(input => input.readOnly && input.selectionStart === 0 && input.selectionEnd === input.value.length));
        check(where + " manual copy uses a full-size outlined field", await page.locator("input.calm-address").evaluate(input => {
          const field = input.closest(".k-field");
          return input.getBoundingClientRect().height >= 48 && Number.parseFloat(getComputedStyle(input).fontSize) >= 16 &&
            field && Number.parseFloat(getComputedStyle(field).borderWidth) >= 2 &&
            getComputedStyle(field).borderColor !== getComputedStyle(field).backgroundColor;
        }));
        await button(th ? "คัดลอกลิงก์" : "Copy the link", ".k-panel-body").click();
        check(where + " retry uses the same address once", (await wishes()).filter(wish => wish === '["copyLink"]').length === 1 && !await asked("makeLink") && !await page.locator("input.calm-address").count());
        check(where + " each expiry has a full-size line below its kind", await page.locator(".f-link-row:visible").evaluateAll(rows =>
          rows.length > 0 && rows.every(row => {
            const kind = row.querySelector("strong"), expiry = row.querySelector("small");
            return expiry.getBoundingClientRect().top >= kind.getBoundingClientRect().bottom &&
              Number.parseFloat(getComputedStyle(expiry).fontSize) >= 16 && row.querySelector("button").getBoundingClientRect().height >= 48;
          })));
      }
      await page.setViewportSize(desktop);
      await at("invite-member");
      check("a member sees Find instead of Invite", await button("Find a colleague").isVisible() && !await button("Invite colleagues").count());
      await button("Find a colleague").click();
      check("a member has no invite in empty People", !await button("Invite colleagues").count());
      await at("invite-people");
      await button("Invite colleagues", ".k-panel").press("Enter");
      check("empty People opens Invite", await reachable(button("Make and copy link", ".k-panel")));
      await at("invite");
      const rows = page.locator(".k-page .f-link-row");
      check("both kinds are listed together without copy buttons", await rows.locator("strong").allTextContents().then(names => names.join() === "One person,Many people") &&
        !await button("Copy the link").count() && await rows.getByRole("button", { name: "Close this link" }).count() === 2);
      await at("invite-same-id");
      for (const kind of ["once", "many"]) {
        const close = rows.first().getByRole("button", { name: "Close this link" });
        check(kind + " has a reachable Close", await reachable(close));
        await close.press("Enter");
        check(kind + " closes only its own row", await asked(JSON.stringify(["revokeLink", "1", kind])) &&
          (kind === "once" ? await rows.count() === 1 && await rows.locator("strong").innerText() === "Many people" : await rows.count() === 0));
      }
      await at("invite-busy");
      check("busy creation cannot make a duplicate", await button("Make and copy link").isDisabled());
      await at("invite-failed");
      await button("Try again").click();
      check("retry makes a new link after creation failed", await asked("makeLink") && await button("Make a link for the next person").isVisible());
    } finally { await page.setViewportSize(desktop); }
  },
  async "choose a free desk, look first or recover from another person's claim"() {
    try {
      for (const size of [desktop, phone]) for (const lang of ["th", "en"]) for (const text of [100, 150]) {
        await page.setViewportSize(size);
        const th = lang === "th", where = `${size.width} ${lang} ${text}%`;
        const choose = button(th ? /เลือกโต๊ะของ.*ฉัน/ : "Choose my desk");
        const use = button(th ? "ใช้โต๊ะนี้" : "Use this desk", ".k-panel");
        const walk = button(th ? "เดินไปดู" : "Walk there to look", ".k-panel");
        await at("desk-choose", { lang, text });
        const before = await media();
        check(where + " a free member can choose a desk", await reachable(choose));
        check(where + " the whole desk label fits", await idleActionFits(choose));
        if (size === phone) check(where + " Pick desk has the dock outline", await dockOutline(choose));
        await choose.press("Enter");
        check(where + " opening Choose my desk keeps all four media bounds", before === await media());
        await page.locator(".k-panel input").fill(th ? "ขาย" : "Sales");
        await page.locator(".k-row:visible").first().press("Enter");
        check(where + " search keeps the map number and both actions in reach", await reachable(use) && await reachable(walk) &&
          (await words(".k-opened-row")).includes(th ? "โต๊ะ 2" : "Desk 2") && before === await media());
        await walk.press("Enter");
        check(where + " looking sends only a walk", await asked('["goToRoom","zone-6"]') && !await asked("chooseDesk") && await panels() === 0);
        await at("desks-taken", { lang, text });
        await page.locator(".k-row:visible").first().click();
        await use.press("Enter");
        await wait();
        check(where + " the losing person sees why, keeps the list and does not walk", await panels() === 1 &&
          await page.locator('.k-panel [role="alert"]').isVisible() && !await asked("walkToClaimedDesk") &&
          (await words(".k-row:visible")).includes(th ? "โต๊ะ 3" : "Desk 3"));
        await page.locator(".k-row:visible").first().click();
        await use.press("Enter");
        const stop = button(th ? "หยุดเดิน" : "Stop walking", size === phone ? ".f-ask" : ".k-bar");
        await stop.waitFor(); // The safe-press interval begins when Stop replaces the previous action.
        await wait();
        check(where + " a successful claim closes and walks by desk id", await asked('["walkToClaimedDesk","desk-1"]') &&
          await panels() === 0 && !await choose.count() && before === await media());
        check(where + " Stop walking stays fully visible and pressable", await reachable(stop) && await idleActionFits(stop) && await fullyPressable(stop));
        if (size === desktop) {
          check(where + " the walking sentence and action share the flexible space", await stop.evaluate(item => !!item.closest(".f-now[data-gives-way]")));
          if (text === 150) check(where + " the compact Stop keeps its full accessible name", (await stop.innerText()).trim() === (th ? "หยุด" : "Stop"));
        }
        await stop.click();
        check(where + " Stop walking sends the stop request", await asked('["stopWalking"]'));
      }
      await page.setViewportSize(desktop);
      await at("desk-choose");
      await page.locator(".f-me").press("Enter");
      await button("Choose my desk", ".k-panel").press("Enter");
      await page.keyboard.press("Escape");
      check("Me also opens the list and Escape does not claim", await panels() === 0 && await asked('["open","desks"]') && !await asked("chooseDesk"));
      for (const state of ["desks-loading", "desks-empty", "desks-failed", "desks-owned"]) {
        await at(state);
        check(state + " has an explanation and no claim", await page.locator(".k-panel .k-note").isVisible() && !await button("Use this desk").count());
      }
    } finally { await page.setViewportSize(desktop); }
  },
  async "finishing a card or a status choice"() {
    await at("free-desk");
    await button("Not now", ".f-ask").press("Enter");
    check("Not now dismisses only this desk", await asked('["putAway","freeDesk d1"]') && !await asked("takeDesk") && await page.locator(".f-ask").count() === 0);
    await at("voice-alone");
    await button("Close", ".f-ask").click();
    check("voice trouble can be closed without retrying", await page.locator(".f-ask").count() === 0 && !await asked("tryVoiceAgain"));
    await at("voice-appointment");
    check("alone the appointment comes first", await button(/Project meeting/, ".f-now").isVisible() && await page.locator(".f-ask").count() === 0);
    await at("editing");
    check("editing has neither an appointment nor its travel button", await page.locator("button.f-now-words").count() === 0 && await button("Go to the room", ".k-bar").count() === 0);
    await at("me");
    await button("Busy", ".k-panel .k-page").press("Enter");
    check("Me closes after Busy and announces the choice", await panels() === 0 && await asked('["setMyState","busy"]') &&
      (await words(".k-confirmation")).includes("You are now shown as Busy"));
    for (const state of ["lost", "elsewhere"]) {
      await at(state);
      await button("Close", ".f-ask").click();
      check(state + " closes without moving or reconnecting the session", await page.locator(".f-ask").count() === 0 && (await wishes()).length === 0);
      await page.locator(".f-connection button").click();
      check(state + " can be reopened", await cardFits(2));
    }
  },
  async "Free again and returning to the meeting stay separate"() {
    try {
      for (const size of [desktop, phone]) {
        await page.setViewportSize(size);
        for (const lang of ["th", "en"]) for (const text of [100, 150]) {
          const where = `${size.width} ${lang} ${text}%`, th = lang === "th";
          const action = (name, within = "body") => page.locator(within).getByRole("button", { name, exact: true });
          const free = th ? "กลับมาว่าง" : "Free again", back = th ? "กลับเข้าประชุม" : "Back to the meeting";
          const primary = size === phone ? ".f-ask" : ".k-bar";
          await at("lunch-26", { lang, text });
          check(where + " lunch precedes a booking in 26 minutes", await reachable(action(free, primary)));
          await at("lunch-4", { lang, text });
          check(where + " at four minutes both actions are in reach", await reachable(action(th ? "ไปห้องประชุม" : "Go to the room", primary)) && await reachable(action(free)));
          await action(free).click();
          check(where + " one press changes only status", (await wishes()).join() === '["setMyState","free"]' && !(await action(free).count()));
          await at("meeting-status", { lang, text });
          check(where + " Free stays available inside the meeting", await reachable(action(free)));
          await page.locator(".k-bar .is-danger").click();
          await wait();
          const brief = size === desktop && text === 150;
          const left = brief ? (th ? "ออกจากประชุมแล้ว" : "Left the meeting") : (th ? "คุณออกจากประชุมแล้ว" : "You have left the meeting");
          if (size === desktop) check(where + " the complete exit sentence fits", await page.locator(".f-now-words > *").evaluateAll(lines =>
            lines.length > 0 && lines.every(line => line.scrollWidth <= line.clientWidth + 1 && line.scrollHeight <= line.clientHeight + 1)));
          check(where + " leaving while marked in a meeting offers both ways back",
            (await words(size === phone ? ".f-ask" : ".f-now")).includes(left) &&
            await reachable(action(back)) && await reachable(action(free)));
          await action(back).press("Enter");
          check(where + " rejoin requests no publication or status change", (await wishes()).join() === '["leaveTalk"],["joinTalk"]' &&
            await page.locator('.k-bar [data-state="off"]').count() === (size === phone ? 2 : 3));
          await at("left-meeting-people", { lang, text });
          check(where + " an open panel leaves both actions reachable", await reachable(action(free)) && await reachable(action(back)));
        }
      }
    } finally { await page.setViewportSize(desktop); }
  },
  async "Ask to come explains status and omits people already in the talk"() {
    try {
      for (const size of [desktop, phone]) {
        await page.setViewportSize(size);
        for (const lang of ["th", "en"]) for (const text of [100, 150]) {
          const where = `${size.width} ${lang} ${text}%`, th = lang === "th";
          const row = ".k-opened-row", ask = button(th ? "เรียกให้มาหา" : "Ask to come", row);
          await at("people-lunch", { lang, text });
          check(where + " disabled Ask explains why", await ask.isDisabled() &&
            (await ask.innerText()).replaceAll("\u2060", "").includes(th ? "คุณตั้งว่าไม่ว่าง กลับมาว่างก่อนจึงเรียกได้" : "You are shown as not free. Set yourself free first"));
          await ask.press("Enter");
          check(where + " disabled Ask sends nothing", !await asked("askToCome"));
          await button(th ? /^กลับ\u2060?มา\u2060?ว่าง$/ : /^Free again$/).click(); // The disabled Ask names the same words in its reason.
          await ask.click();
          check(where + " Free allows asking the same person", await asked('["setMyState","free"]') && await asked('["askToCome","p2"]'));
          for (const state of ["people-talk-card", "people-talk-visitor"]) {
            await at(state, { lang, text });
            if (state === "people-talk-card") check(where + " the partner explanation uses the strong text colour",
              await page.locator(row + " .k-row-more p").evaluate(line => getComputedStyle(line).color === getComputedStyle(line.closest(".k-panel")).color));
            if (state === "people-talk-card") check(where + " partner has a message instead of Ask", !(await ask.count()) &&
              (await words(row)).replaceAll("\u2060", "").includes(th ? "อยู่ในวงเดียวกับคุณแล้ว" : "Already in the talk with you"));
            else check(where + " others still have Ask", await ask.isEnabled());
            if (size !== phone) continue;
            const gap = await page.locator(row).evaluate(person => {
              const list = person.closest(".k-page"), pager = list.nextElementSibling;
              const top = pager.getBoundingClientRect().top, bottom = list.getBoundingClientRect().bottom;
              const tools = [...person.querySelectorAll(".k-row-more button")];
              // Probe the strip itself. A clipped part of a long row must never receive a press here.
              const measure = () => Math.min(...tools.map(tool => {
                const box = tool.getBoundingClientRect(), x = (box.left + box.right) / 2;
                for (let y = top - 0.5; y > top - 8; y--) {
                  if (tool.contains(document.elementFromPoint(x, y))) return top - y;
                }
                return top - Math.min(bottom, box.bottom);
              }));
              const start = measure();
              list.scrollTop = list.scrollHeight;
              return { start, end: measure(), listGap: top - bottom };
            });
            check(where + " " + state + " visible tools stay clear of the pager before and after scrolling",
              gap.listGap >= 8 && gap.start >= 8 && gap.end >= 8, JSON.stringify(gap));
          }
        }
      }
    } finally { await page.setViewportSize(desktop); }
  },
  async "an incoming card leaves a typed message and its focus alone"() {
    try {
      for (const size of [desktop, phone]) {
        await page.setViewportSize(size);
        await at("chat");
        const field = page.locator(".f-write :is(input, textarea)");
        await field.fill("still typing");
        await change("() => ({ matters: [{ kind: 'knock', id: 'k', name: 'Ann' }] })");
        await wait();
        await page.keyboard.type(" here");
        check(`${size.width} the caret stays in the draft and the knock still waits`, await field.evaluate(el => document.activeElement === el) &&
          await field.inputValue() === "still typing here" && await cardFits(2) && !await asked("answerKnock"));
      }
    } finally { await page.setViewportSize(desktop); }
  },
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
  async "the session strip, roster and phone overflow"() {
    await at("talk-list-more");
    const strip = page.locator(".f-session-strip"), tiles = strip.locator(".f-face");
    const cover = await strip.boundingBox();
    check("six compact tiles above the map", await tiles.count() === 6 && cover?.height < 140, JSON.stringify(cover));
    const names = () => tiles.locator("figcaption .k-cut").allTextContents();
    const before = await names();
    await change("(state) => ({ talk: { ...state.talk, people: state.talk.people.map((p, i) => ({ ...p, talking: i === 4 })) } })");
    await wait(100);
    check("speech highlights the tile without reordering it", JSON.stringify(await names()) === JSON.stringify(before) && await tiles.nth(4).locator(".k-tile.is-live").count() === 1);
    const roster = strip.getByRole("button", { name: /Participants/ });
    await roster.press("Enter");
    const toggle = page.getByRole("switch", { name: "Show names on the map" });
    await toggle.waitFor();
    await toggle.press("Space");
    await page.keyboard.press("Escape");
    await at("talk-list");
    check("hidden labels keep the session tiles", await tiles.count() === 3 && !await tiles.first().locator(".k-cut").isVisible());
    await roster.press("Enter");
    await toggle.press("Space");
    await page.keyboard.press("Escape");
    check("labels return", await tiles.first().locator(".k-cut").isVisible());
    await page.setViewportSize({ width: 390, height: 844 });
    await at("talk-list");
    check("phone shows both peers and self", await tiles.count() === 3);
    await at("crowd");
    const first = await tiles.first().textContent(), self = await tiles.last().textContent();
    await strip.getByRole("button", { name: /next/i }).click();
    await wait();
    check("paging changes peers and pins self", first !== await tiles.first().textContent() && self === await tiles.last().textContent());
    await page.setViewportSize({ width: 1440, height: 900 });
  },
  async "a new talk, the last listener leaving and the way out"() {
    try {
      for (const lang of ["th", "en"]) {
        const th = lang === "th", alone = th ? "ยังไม่มีผู้ร่วมสนทนา" : "No other participants";
        const plain = async selector => (await words(selector)).replaceAll("\u2060", "");
        // Both languages have room for the elapsed time in the long bar.
        await page.setViewportSize({ width: 1600, height: 900 });
        await at("talk-pair", { lang });
        check(lang + " no redundant talk sentence", await page.locator(".f-now").count() === 0);
        for (const size of [desktop, phone]) for (const text of [100, 150]) {
          await page.setViewportSize(size);
          const where = `${size.width} ${lang} ${text}%`;
          await at("talk-pair", { lang, text });
          if (size === phone) {
            check(where + " counts both people", await page.locator(".f-session-strip .f-face").count() === 2);
            await change("(state) => ({ talk: { ...state.talk, people: state.talk.people.map(p => ({ ...p, camera: true })) } })");
            await wait(100);
            check(where + " a colleague's camera leaves both names and figures clear", await page.locator(".f-session-strip").isVisible() &&
              await page.locator("[data-figure], [data-body]").evaluateAll(parts => {
                const covers = [...document.querySelectorAll(".f-top, .f-bar, [data-covers-map]")].map(part => part.getBoundingClientRect());
                return parts.length === 4 && parts.every(part => {
                  const box = part.getBoundingClientRect();
                  return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight &&
                    covers.every(c => !c.width || !c.height || c.bottom <= box.top || c.top >= box.bottom || c.right <= box.left || c.left >= box.right);
                });
              }));
          }
          await at("talk-alone", { lang, text });
          const roster = page.locator(".f-session-actions").getByRole("button", { name: /Participants/ }), leave = page.locator(".f-media-dock .is-danger");
          check(where + " the roster says only you and Leave stays available", await reachable(roster) && await reachable(leave));
          if (size === desktop && text === 100) check(where + " no stale count in the bar", await page.locator(".f-now").count() === 0);
          await roster.press("Enter");
          let list = await plain(".k-panel");
          const more = button(th ? "ดูต่อ" : "Next", ".k-panel .k-page-turner");
          if (await more.isVisible() && await more.isEnabled()) {
            await more.press("Enter");
            list += await plain(".k-panel");
          }
          check(where + " the list keeps both people with their actual state", list.includes(alone) &&
            list.includes(th ? "ไม่ได้ฟังอยู่" : "Not listening") && list.includes(th ? "ขาดการเชื่อมต่อ" : "Disconnected"));
          await leave.press("Enter");
          check(where + " Leave works from the roster", await asked("leaveTalk"));
        }
      }
    } finally { await page.setViewportSize(desktop); }
  },
  async "my camera alone leaves the compact talk and a clear map"() {
    try {
      for (const size of [desktop, phone]) for (const lang of ["th", "en"]) for (const text of [100, 150]) {
        await page.setViewportSize(size);
        await at("talk-self-preview", { lang, text });
        const where = `${size.width} ${lang} ${text}%`, before = await media();
        const preview = await page.locator(".f-session-tiles > .f-face").last().boundingBox(), result = await hud();
        check(where + " shows just one small local picture and keeps my figure clear", preview && preview.width <= (size === phone ? 120 : 240) &&
          await page.locator(".f-session-strip .f-face").count() === 3 && await page.locator(".f-faces, .f-phone-faces").count() === 0 && result.clearFigure, JSON.stringify({ preview, result }));
        check(where + " retains roster access", await page.locator(".f-session-actions button").first().isVisible());
        if (text === 100) check(where + " meets the preview map budget", result.covered <= (size === phone ? 45 : 30) && result.clear >= (size === phone ? 45 : 55), JSON.stringify(result));
        await change("(state) => ({ talk: { ...state.talk, people: state.talk.people.map((person, at) => ({ ...person, camera: at === 0 })) } })");
        await wait(100);
        check(where + " a colleague's camera restores today's faces and keeps media fixed", await page.locator(".f-session-strip").isVisible() && before === await media());
        await at("talk-self-preview", { lang, text });
        await change("() => ({ shared: { by: 'p2', name: 'Manee', shown: false, screens: 1 } })");
        await wait(100);
        check(where + " a minimized share also restores today's faces", await page.locator(".f-session-strip").isVisible());
      }
    } finally { await page.setViewportSize(desktop); }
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
    const book = page.locator(".k-panel > footer").getByRole("button", { name: "Reserve room" }), chosen = await words(".k-panel > footer");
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
    await button("Copy invitation", ".k-panel > footer").press("Enter");
    const [sent] = await invitations();
    check("the default subject names the meeting and copying confirms it", sent?.split("\n")[0].endsWith("'s meeting") && (await words(".f-invitation")).includes("Invitation copied"));
    await button("My bookings", ".k-panel").click();
    await wait(150);
    await page.locator(".k-page .k-row").filter({ visible: true }).last().click();
    await wait(150);
    await button("Copy invitation", ".k-opened-row").click();
    check("My bookings copies the same meeting", (await invitations())[1] === sent && Boolean(sent));
    await button("Cancel booking").click();
    await wait(150);
    check("giving back asks first", await page.locator(".k-question").count() === 1 && !await asked("giveBack"));
    await page.locator(".k-question").getByRole("button").last().click();
    await wait(150);
    check("... then gives it back", await asked("giveBack"));
  },
  async "booking date and duration changes"() {
    await at("book");
    await page.getByRole("radio", { name: "Choose date" }).click();
    const date = page.locator(".f-booking-calendar input");
    const tomorrow = await date.evaluate(input => {
      const day = new Date(input.min);
      day.setUTCDate(day.getUTCDate() + 1);
      return day.toISOString().slice(0, 10);
    });
    await date.fill(tomorrow);
    await wait();
    check("calendar selects the requested day", await date.inputValue() === tomorrow && await asked('"seeDay"'));
    const times = page.locator(".f-booking-time-row select");
    await times.first().selectOption({ label: "17:00" });
    await times.last().selectOption("120");
    const confirm = page.locator(".f-booking-foot button").last();
    check("duration cannot extend beyond closing", await confirm.getAttribute("aria-disabled") === "true");
    await page.locator(".f-booking-next").click();
    await wait();
    check("next available time restores a valid booking", await confirm.getAttribute("aria-disabled") !== "true" && !await asked('"book"'));
    const topic = page.locator(".f-booking-plan input[placeholder]");
    await topic.fill("A");
    check("a single character cannot be submitted", await confirm.getAttribute("aria-disabled") === "true");
    await topic.fill("");
    check("clearing an optional topic restores the default", await confirm.getAttribute("aria-disabled") !== "true");
  },
  async "a time that I chose myself and that is taken"() {
    await at("book");
    const chosenTime = page.locator(".f-booking-time-row select").first();
    check("time and subject can be chosen without turning a page", await chosenTime.count() === 1 && await page.locator(".f-booking-plan input").count() === 1 && !await page.locator(".k-panel .k-page-turner").count());
    await chosenTime.selectOption({ label: "11:30" });
    check("the booking starts at my chosen time", (await words(".k-panel > footer")).includes("11:30"));
    await change(`(state) => ({ booking: { ...state.booking, rooms: { state: "ready", items: state.booking.rooms.items.map((room, at) => at === 0 ? { ...room, taken: [...room.taken, { fromMs: state.booking.dayMs + 11.5 * ${HOUR_MS}, toMs: state.booking.dayMs + 12.5 * ${HOUR_MS} }] } : room) } } })`);
    await wait();
    await page.locator(".k-panel > footer").getByRole("button", { name: "Reserve room" }).click({ force: true });
    check("cannot be booked", !await asked('"book"'), String(await wishes()));
  },
  async "a server conflict keeps the draft and offers free starts"() {
    await at("book-taken");
    const subject = page.locator(".f-booking-plan input"), book = button("Reserve room", ".k-panel > footer");
    await page.locator(".f-booking-picker select").selectOption("two");
    const start = page.locator(".f-booking-time-row select").first();
    await start.selectOption({ label: "11:30" });
    await subject.fill("Keep my title");
    await wait();
    await book.click();
    await wait();
    const free = await start.locator("option:enabled").allTextContents();
    check("the rejected time disappears from the offers and no invitation is made", !free.includes("11:30") && free.includes("15:00") &&
      await book.getAttribute("aria-disabled") === "true" && !await page.locator(".f-booked").count() && await subject.inputValue() === "Keep my title", String(free));
    await start.selectOption({ label: "15:00" });
    await wait();
    await book.press("Enter");
    await wait();
    await button("Copy invitation", ".k-panel > footer").press("Enter");
    const [sent] = await invitations();
    check("the invitation follows the accepted room and time while I stand in room one", sent?.includes("Keep my title") && sent.includes("15:00 to 16:00") && sent.includes("Meeting room 2") && sent.includes("?room=two") && !sent.includes("?room=one"), sent);
  },
  async "booking and clipboard recovery on desktop and phone"() {
    try {
      for (const size of [desktop, phone]) for (const lang of ["th", "en"]) for (const text of [100, 150]) {
        await page.setViewportSize(size);
        const where = `${size.width} ${lang} ${text}%`;
        await at("book", { lang, text });
        const controls = page.locator(".f-booking-plan"), before = await media();
        check(where + " has day, room, start, length and title in the first panel", await controls.getByRole("radiogroup").count() === 1 &&
          await controls.locator("select").count() === 3 && await controls.locator("input").count() === 1 && !await page.locator(".k-panel .k-page-turner").count());
        const footFits = () => page.locator(".k-panel > footer").evaluate(foot => {
          const box = foot.getBoundingClientRect(), button = foot.querySelector("button:last-child").getBoundingClientRect();
          return box.bottom <= window.innerHeight + 1 && button.left >= box.left && button.right <= box.right + 1 &&
            button.width >= 48 && button.height >= 48 && foot.scrollWidth <= foot.clientWidth + 1 && foot.contains(document.elementFromPoint(button.left + button.width/2, button.top + button.height/2));
        });
        check(where + " keeps the booking action above the bar", await footFits());
        await at("book-refused", { lang, text });
        const copy = button(lang === "en" ? "Copy invitation" : "คัดลอกคำเชิญ", ".k-panel > footer");
        await copy.press("Enter");
        const field = page.locator(".f-invitation textarea");
        const value = await field.inputValue(), lines = value.split("\n"), url = new URL(lines[3]);
        check(where + " refusal selects the entire invitation in the scroll body", await field.evaluate(node => node.readOnly && document.activeElement === node && node.selectionStart === 0 && node.selectionEnd === node.value.length) &&
          lines[0] === (lang === "en" ? "Planning" : "วางแผนงาน") && lines[1].includes("13:00") && lines[1].includes("15:00") && lines[2].endsWith(" 2") &&
          url.search === "?room=two" && !url.hash && lines[4] === (lang === "en" ? "Only office members can use this link." : "ลิงก์นี้ใช้ได้เฉพาะสมาชิกของออฟฟิศ"), value);
        check(where + " keeps Copy reachable and the media bar fixed", await footFits() && before === await media());
        await copy.click();
        check(where + " one retry copies exactly that text", (await invitations())[0] === value && await field.count() === 0);
        await page.keyboard.press("Escape");
        check(where + " Escape closes the booking", await panels() === 0);
      }
    } finally { await page.setViewportSize(desktop); }
  },
  async "furnishing"() {
    await at("furnish");
    await change("(state) => ({ furnish: { ...state.furnish, changed: true } })");
    const close = page.locator(".k-panel > header").getByRole("button", { name: "Close" });
    const question = page.getByRole("dialog", { name: "Keep the room like this?" });
    for (let press = 1; press <= 2; press++) {
      await close.click();
      await question.waitFor();
      const stops = (await wishes()).filter(wish => wish === '["furnish","stop"]').length;
      check(`Close ${press} asks the owner's guard to stop furnishing`, stops === press && await page.locator(".k-question").count() === 0 && await panels() === 1, String(await wishes()));
      if (press === 1) await question.getByRole("button", { name: "Close" }).click();
      else await page.keyboard.press("Escape");
      await question.waitFor({ state: "hidden" });
      check(`dismissing question ${press} keeps unsaved work`, !await asked('["furnish","save"]') && !await asked('["open",null]') &&
        await panels() === 1 && await page.evaluate(() => window.frameStore.get().furnish?.changed === true), String(await wishes()));
    }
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
