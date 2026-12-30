import { test, expect } from "@playwright/test";
import { observeAudio, soundEvents } from "./audio-observer";

test.use({ launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } });

test("partial typing failure stays audible and a slow UI retry is heard exactly once", async ({ page }) => {
  let keyRequests = 0, uiRequests = 0;
  await page.route("**/sounds/typing-a.wav", route => ++keyRequests === 1 ? route.fulfill({ status: 503, body: "temporary" }) : route.continue());
  await page.route("**/sounds/ui-open.wav", async route => {
    if (++uiRequests === 1) await route.fulfill({ status: 503, body: "temporary" });
    else { await new Promise(resolve => setTimeout(resolve, 500)); await route.continue(); }
  });
  await observeAudio(page); await page.goto("/");
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "intro").length).toBe(10);
  await expect(page.locator("#intro-heading .handwritten-text")).toHaveAttribute("data-write-progress", "1.000");
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "ui").length).toBe(1);
  expect(keyRequests).toBe(2); expect(uiRequests).toBe(2);
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "spark");
});

test("slow typing downloads finish before the one-click intro continues", async ({ page }) => {
  let requests = 0;
  await page.route("**/sounds/typing-*.wav", async route => {
    requests++; await new Promise(resolve => setTimeout(resolve, 2100)); await route.continue();
  });
  await observeAudio(page); await page.goto("/");
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  await page.waitForTimeout(1600);
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "intro");
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "intro").length).toBe(10);
  await expect(page.locator(".experience")).toHaveAttribute("data-scene", "spark");
  expect(requests).toBe(3);
});

test("a failed music download retries on the next normal button without duplicates", async ({ page }) => {
  let musicRequests = 0;
  await page.route("**/sounds/memory-music.mp3", route => ++musicRequests <= 2 ? route.fulfill({ status: 503, body: "temporary" }) : route.continue());
  await observeAudio(page); await page.goto("/");
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "typing" && event.scene === "intro").length).toBe(10);
  await page.getByRole("button", { name: "เปิดเซอร์ไพรส์", exact: true }).click();
  const next = page.getByRole("button", { name: "เปิดภาพที่ซ่อนอยู่", exact: true });
  await expect(next).toBeEnabled({ timeout: 18000 });
  await expect.poll(() => musicRequests).toBe(2);
  expect((await soundEvents(page)).filter(event => event.kind === "music")).toHaveLength(0);
  await next.click();
  await expect.poll(async () => (await soundEvents(page)).filter(event => event.kind === "music").length).toBe(2);
  expect(musicRequests).toBe(3);
  await expect(page.getByTestId("puzzle-board")).toBeVisible();
});
