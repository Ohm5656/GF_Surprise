import { test, expect } from "@playwright/test";
import { enterPuzzle, solve, assertNoOverflow, dragPiece } from "./helpers";
import { observeAudio, soundEvents } from "./audio-observer";
test.use({ video: "on" });

test("opening, outside pieces, assembled photo, all 16 memories, letter and replay", async ({ page, context }, testInfo) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => { if (response.status() >= 400 && new URL(response.url()).origin === "http://127.0.0.1:3100") errors.push(`${response.status()} ${response.url()}`); });
  const name = testInfo.project.name;
  await observeAudio(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'To CakeCake', exact: true })).toBeVisible();
  await expect(page.locator('#intro-heading')).toHaveCSS('font-family', /Sacramento/);
  const introButton = page.getByRole('button', {name:'เปิดเซอร์ไพรส์',exact:true});
  const introBox = await introButton.boundingBox();
  expect(introBox!.width).toBeGreaterThanOrEqual(220);
  expect(introBox!.height).toBeGreaterThanOrEqual(56);
  expect(introBox!.width).toBeLessThan(page.viewportSize()!.width * .9);
  expect(await page.locator('#intro-heading').evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(38);
  await page.screenshot({path:`test-results/${name}-intro-v4.png`, animations:'disabled'});
  await page.mouse.click(5, 5);
  await expect(page.locator('.experience')).toHaveAttribute('data-scene','intro');
  await enterPuzzle(page, name);
  await expect(page.getByRole('heading', {name:'ลองประกอบดูสิ', exact:true})).toBeVisible();
  expect(await page.locator('#puzzle-heading').evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(30);
  await assertNoOverflow(page);
  await expect(page.locator(".puzzle-images image")).toHaveCount(0);
  await expect(page.locator(".piece-tray [data-piece-id]")).toHaveCount(9);
  if (name !== "mobile") {
    const geometry = await page.evaluate(() => {
      const board = document.querySelector(".puzzle-board")!.getBoundingClientRect();
      return [...document.querySelectorAll(".tray-piece")].map(piece => {
        const p = piece.getBoundingClientRect();
        return { outside: p.right <= board.left || p.left >= board.right || p.bottom <= board.top || p.top >= board.bottom, visible: p.left >= 0 && p.right <= innerWidth && p.top >= 0 && p.bottom <= innerHeight };
      });
    });
    expect(geometry.every(piece => piece.outside && piece.visible)).toBe(true);
  }
  await page.screenshot({ path: `test-results/${name}-puzzle.png`, animations: "disabled" });
  if (name !== "mobile") {
    await dragPiece(page, 0, 1);
    await expect(page.locator('[data-slot="1"]')).toHaveAttribute("data-placed", "false");
    await dragPiece(page, 0, 0);
    await expect(page.locator('[data-slot="0"]')).toHaveAttribute("data-placed", "true");
  }
  await page.getByRole("button", { name: "เริ่มใหม่", exact: true }).click();
  await expect(page.locator('[data-slot="0"]')).toHaveAttribute("data-placed", "false");
  await page.getByRole("button", { name: "ดูภาพใบ้" }).click();
  await expect(page.getByAltText("ภาพต้นฉบับสำหรับช่วยต่อ")).toBeVisible();
  await expect(page.getByAltText("ภาพต้นฉบับสำหรับช่วยต่อ")).not.toBeVisible();
  await page.evaluate(() => {
    const history: { scene: string; time: number }[] = [];
    (window as unknown as { sceneHistory: typeof history }).sceneHistory = history;
    new MutationObserver(() => { const scene = document.querySelector('.experience')!.getAttribute('data-scene')!; if (history.at(-1)?.scene !== scene) history.push({ scene, time: performance.now() }); }).observe(document.querySelector('.experience')!, { attributes: true, attributeFilter: ['data-scene'] });
  });
  await solve(page, name === "mobile" ? "tap" : "mouse");
  await expect(page.getByAltText("ภาพคู่ที่ประกอบครบแล้ว")).toBeVisible();
  await page.screenshot({ path: `test-results/${name}-assembled.png`, animations: "disabled" });
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "puzzle-complete");
  await expect(page.locator('.experience')).toHaveAttribute('data-scene', 'memory-entrance');
  await expect(page.locator(".motion-photo")).toHaveCount(16);
  await expect.poll(() => page.locator(".motion-photo img").evaluateAll(images => images.every(img => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const months = await page.locator(".motion-photo").evaluateAll(cards => cards.map(card => Number(card.getAttribute("data-month"))));
  expect(months).toEqual([1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12]);
  expect(await page.locator(".motion-photo img").evaluateAll(images => new Set(images.map(img => (img as HTMLImageElement).src)).size)).toBe(16);
  await expect(page.locator('.experience')).toHaveAttribute('data-scene', 'memory-float');
  await page.screenshot({ path: `test-results/${name}-collage.png` });
  await page.evaluate(() => {
    const seen = new Set<string>();
    const samples: { elapsed: number; x: number }[] = [];
    const results = { seen: [] as string[], samples };
    (window as unknown as { railReview: typeof results }).railReview = results;
    const sample = () => {
      const root = document.querySelector('.experience')!;
      const scene = root.getAttribute('data-scene');
      const elapsed = Number(root.getAttribute('data-elapsed'));
      if (scene === 'memory-cta' || (scene === 'memory-rail' && elapsed >= 650)) {
        const viewport = document.querySelector('.motion-viewport')!.getBoundingClientRect();
        const cards = [...document.querySelectorAll('.motion-photo')];
        cards.forEach(card => {
          const r = card.getBoundingClientRect();
          if (r.left >= viewport.left && r.right <= viewport.right) seen.add(card.getAttribute('data-memory-id')!);
        });
        results.seen = [...seen];
        if (scene === 'memory-rail' && (!samples.length || elapsed - samples.at(-1)!.elapsed >= 1000)) samples.push({ elapsed, x: cards[0].getBoundingClientRect().left });
      }
      if (scene !== 'memory-cta') requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await expect(page.locator('.experience')).toHaveAttribute('data-scene', 'memory-rail');
  await page.waitForTimeout(900);
  await page.getByRole('button', {name:'หยุดแอนิเมชัน'}).click();
  const before = await page.locator('.motion-photo').first().boundingBox();
  const pausedTime = await page.locator('.experience').getAttribute('data-elapsed');
  await page.waitForTimeout(700);
  expect(await page.locator('.experience').getAttribute('data-elapsed')).toBe(pausedTime);
  expect(await page.locator('.motion-photo').first().boundingBox()).toEqual(before);
  await expect(page.getByRole('button', {name:'กดเพื่อไปต่อ'})).toHaveCount(0);
  await page.screenshot({ path: `test-results/${name}-rail.png` });
  await page.getByRole('button', {name:'เล่นแอนิเมชัน'}).click();
  await expect(page.getByRole('button', {name:'กดเพื่อไปต่อ'})).toBeVisible({timeout:15000});
  await expect(page.locator('.experience')).toHaveAttribute('data-scene', 'memory-cta');
  const timings = await page.evaluate(() => (window as unknown as { sceneHistory: {scene:string;time:number}[] }).sceneHistory);
  const at = (scene:string) => timings.find(t=>t.scene===scene)!.time;
  expect(at('memory-entrance')-at('puzzle-complete')).toBeGreaterThanOrEqual(2600);
  expect(at('memory-float')-at('memory-entrance')).toBeGreaterThanOrEqual(2600);
  expect(at('memory-rail')-at('memory-float')).toBeGreaterThanOrEqual(1950);
  expect(at('memory-cta')-at('memory-rail')).toBeGreaterThanOrEqual(13300);
  const review = await page.evaluate(() => (window as unknown as { railReview: {seen:string[];samples:{elapsed:number;x:number}[]} }).railReview);
  expect(review.seen).toHaveLength(16);
  const speeds = review.samples.slice(1).map((sample, index) => (review.samples[index].x - sample.x) / (sample.elapsed - review.samples[index].elapsed));
  expect(speeds.length).toBeGreaterThanOrEqual(5);
  expect(Math.max(...speeds) / Math.min(...speeds)).toBeLessThan(1.05);
  await assertNoOverflow(page);
  const browser = page.getByRole('region', {name:'เลื่อนดูภาพความทรงจำ'});
  const scrollBefore = await browser.evaluate(node => node.scrollLeft);
  const size = page.viewportSize()!;
  const x = size.width * .25, y = size.height * .52;
  if (name === 'mobile') {
    const session = await context.newCDPSession(page);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for (let i=1;i<=15;i++) await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+size.width*.5*i/15,y}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } else {
    await page.mouse.move(x,y); await page.mouse.down();
    await page.mouse.move(x+size.width*.5,y,{steps:15}); await page.mouse.up();
  }
  await expect.poll(() => browser.evaluate(node=>node.scrollLeft)).toBeLessThan(scrollBefore-60);
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await browser.focus(); await page.keyboard.press('Home');
  await expect.poll(() => browser.evaluate(node=>node.scrollLeft)).toBe(0);
  await expect(page.getByRole('button',{name:'เปิดภาพความทรงจำ 1',exact:true})).toBeInViewport({ratio:.95});
  await page.keyboard.press('End');
  await expect(page.getByRole('button',{name:'เปิดภาพความทรงจำ 16',exact:true})).toBeInViewport({ratio:.95});
  await page.screenshot({path:`test-results/${name}-browsable-rail.png`});
  await page.getByRole("button", { name: "เปิดภาพความทรงจำ 16", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByAltText("ภาพความทรงจำ 16 ขนาดใหญ่")).toBeVisible();
  await page.getByRole("button", { name: "ภาพถัดไป", exact: true }).click();
  await expect(page.getByAltText("ภาพความทรงจำ 1 ขนาดใหญ่")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "memory-cta");
  await page.getByRole("button", { name: "กดเพื่อไปต่อ", exact: true }).click();
  await expect(page.getByRole("heading", { name: /จดหมายปีใหม่/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "ดูเซอร์ไพรส์อีกครั้ง" })).toHaveCount(0);
  await expect(page.locator('.memory-finale')).toHaveCSS('animation-name', 'letter-arrive');
  await expect(page.getByTestId("letter-body")).toHaveAttribute("data-finished", "false");
  await expect(page.getByTestId("letter-body").locator(".sr-only")).toContainText("เค้กเค้ก");
  await assertNoOverflow(page);
  await expect(page.locator('.experience')).toHaveAttribute('data-scene','book-complete-hold');
  expect((await soundEvents(page)).some(event => event.kind === "typing" && event.scene === "letter")).toBe(true);
  await page.getByRole('button',{name:'หยุดแอนิเมชัน'}).click();
  const holdElapsed = await page.locator('.experience').getAttribute('data-elapsed');
  await page.waitForTimeout(700);
  await expect(page.locator('.experience')).toHaveAttribute('data-elapsed',holdElapsed!);
  await page.screenshot({path:`test-results/${name}-book-hold.png`});
  await page.getByRole('button',{name:'เล่นแอนิเมชัน'}).click();
  await expect(page.locator('.experience')).toHaveAttribute('data-scene','monthly-memory');
  await expect(page.locator('.monthly-board-border')).toHaveCount(0);
  const afterLetter = await page.evaluate(() => (window as unknown as {sceneHistory:{scene:string;time:number}[]}).sceneHistory);
  expect(afterLetter.find(item=>item.scene==='monthly-memory')!.time-afterLetter.find(item=>item.scene==='book-complete-hold')!.time).toBeGreaterThanOrEqual(2650);
  const monthlyIds = new Set<string>();
  for (let month=1;month<=12;month++) {
    const group = page.locator(`.monthly-group[data-current="true"][data-month="${month}"]`);
    await expect(group).toHaveCount(1);
    await expect.poll(() => group.evaluate(node => Number(getComputedStyle(node).opacity))).toBeGreaterThanOrEqual(.99);
    const ids = await group.locator('[data-photo-id]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-photo-id')!));
    ids.forEach(id=>monthlyIds.add(id));
    expect(ids).toHaveLength(1);
    await expect(group.locator('figcaption')).toContainText(['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'][month-1]);
    await expect(page.locator('.monthly-group[data-state="pinned"]')).toHaveCount(month-1);
    await expect.poll(() => group.locator('img').evaluateAll(images=>images.every(image=>(image as HTMLImageElement).naturalWidth>0))).toBe(true);
    if ([1,2,12].includes(month)) await page.screenshot({path:`test-results/${name}-month-${month}.png`});
    if (month===6) {
      await page.getByRole('button',{name:'หยุดแอนิเมชัน'}).click();
      const position = await group.getAttribute('style');
      await page.waitForTimeout(500);
      await expect(group).toHaveAttribute('style',position!);
      await page.getByRole('button',{name:'เล่นแอนิเมชัน'}).click();
    }
  }
  expect(monthlyIds.size).toBe(12);
  await expect(page.locator('.monthly-group[data-state="pinned"]')).toHaveCount(12);
  await assertNoOverflow(page);
  await page.screenshot({path:`test-results/${name}-monthly-board.png`});
  await expect(page.locator('.experience')).toHaveAttribute('data-scene','finale-darken');
  await expect(page.locator('.finale-heart-art')).toHaveCount(0);
  await page.screenshot({path:`test-results/${name}-darken.png`});
  await expect(page.locator('.experience')).toHaveAttribute('data-scene','finale-heart');
  const finalWriting = page.locator('.heart-message .handwritten-text');
  await expect(finalWriting).toHaveAttribute('data-write-progress','0.000');
  await expect.poll(async () => Number(await finalWriting.getAttribute('data-write-progress'))).toBeGreaterThan(.1);
  await expect(page.locator('.finale-heart-art')).toHaveAttribute('data-draw-progress','1.000');
  await page.getByRole('button',{name:'หยุดแอนิเมชัน'}).click();
  const writtenAtPause = await finalWriting.getAttribute('data-write-progress');
  await page.waitForTimeout(500);
  await expect(finalWriting).toHaveAttribute('data-write-progress',writtenAtPause!);
  await page.getByRole('button',{name:'เล่นแอนิเมชัน'}).click();
  await expect(page.locator('.experience')).toHaveAttribute('data-scene','finale-hold');
  expect((await soundEvents(page)).some(event => event.kind === "typing" && event.scene === "finale-heart")).toBe(true);
  await expect(page.getByRole('heading',{name:'ขอบคุณที่อยู่ด้วยกันนะ',exact:true})).toBeVisible();
  await expect(page.locator('.finale-heart-art')).toHaveAttribute('data-draw-progress','1.000');
  await expect(page.locator('.romance-darkness')).toHaveCSS('background-color','rgb(8, 9, 22)');
  await page.waitForTimeout(1200);
  await expect(page.locator('.experience')).toHaveAttribute('data-scene','finale-hold');
  await page.screenshot({path:`test-results/${name}-finale.png`});
  await page.getByRole("button", { name: "ดูเซอร์ไพรส์อีกครั้ง" }).click();
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "intro");
  await expect(page.locator(".fireworks canvas")).toHaveAttribute("data-phase", "waiting");
  expect(errors).toEqual([]);
});
