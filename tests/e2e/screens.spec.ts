import { expect, test } from "@playwright/test";

test("главная открывает форму входа", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByRole("heading", { name: "Вход в сервис" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Войти", exact: true })).toBeVisible();
});

test("демо открывает карточку предстоящей аренды", async ({ page }) => {
  await page.goto("/deal?state=success");
  const card = page.getByRole("article", { name: "Предстоящая аренда" });
  await expect(card).toContainText("Однокомнатная квартира");
  await expect(card).toContainText("Необходим договор");
});

test("сообщения приходят по очереди, а лента прижата к низу", async ({ page }) => {
  await page.goto("/chat?state=success");
  const thanks = page.getByText("Спасибо, Игорь! Квартиру снимаю.");
  const bot = page.getByRole("heading", { level: 2, name: "Вы договорились об аренде!" });

  await expect(thanks).toHaveCount(0);
  await expect(thanks).toBeVisible({ timeout: 4_000 });
  await expect(bot).toHaveCount(0);
  await expect(bot).toBeVisible({ timeout: 10_000 });

  await expect.poll(() => page.getByRole("main", { name: "Переписка" }).evaluate(
    (el) => el.scrollHeight - el.scrollTop - el.clientHeight,
  )).toBeLessThan(80);
});

test("«Подключить Авито Контекст» открывает экран подключения, назад возвращает в чат", async ({
  page,
}) => {
  await page.goto("/chat?state=success");
  await page.getByRole("link", { name: "Подключить Авито Контекст" }).click({ timeout: 10_000 });
  await expect(page).toHaveURL(/\/connect\?state=empty/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Авито Контекст" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Назад в чат" }).click();
  await expect(page).toHaveURL(/\/chat\?state=success&role=tenant&seen=1/);
  // При возврате переписка уже целиком на месте, без повторной анимации.
  await expect(page.getByRole("link", { name: "Подключить Авито Контекст" })).toBeVisible();

  await page.goto("/connect?state=empty");
  await page.getByRole("link", { name: "Назад в чат" }).click();
  await expect(page).toHaveURL(/\/chat\?state=success/);
});

test("«Спасибо, не надо» кликабельна и не меняет адрес", async ({ page }) => {
  await page.goto("/chat?state=success&seen=1");
  const url = page.url();

  await page.getByRole("button", { name: "Спасибо, не надо" }).click();

  await expect(page).toHaveURL(url);
});

test("вид переписки зависит от роли", async ({ page }) => {
  await page.goto("/chat?state=success");
  const bubble = page.getByText("Спасибо, Игорь! Квартиру снимаю.");
  await expect(bubble).toBeVisible();

  // Арендатор: его сообщение голубое и справа, собеседник — собственник.
  await expect(page.getByRole("heading", { level: 1, name: "Игорь Петров" })).toBeVisible();
  await expect(bubble.locator("..")).toHaveClass(/bg-secondary-action/);

  await page.goto("/chat?state=success&role=landlord&seen=1");
  await expect(page).toHaveURL(/role=landlord/);
  await expect(bubble).toBeVisible();

  // Арендодатель: то же сообщение стало входящим (серым), собеседник — арендатор.
  await expect(page.getByRole("heading", { level: 1, name: "Анна Смирнова" })).toBeVisible();
  await expect(bubble.locator("..")).toHaveClass(/bg-surface/);
});

test("область телефона 402 × 874 и время сообщений сбоку", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/chat?state=success&seen=1");

  const phone = await page.getByRole("main", { name: "Переписка" }).evaluate((el) => {
    const box = el.parentElement!.getBoundingClientRect();
    return { width: box.width, height: box.height };
  });
  expect(phone).toEqual({ width: 402, height: 874 });

  const bubble = page.getByText("Договорились. Жду вас 20 ноября").locator("..");
  const time = page.getByText("14:20", { exact: true });
  const bubbleBox = (await bubble.boundingBox())!;
  const timeBox = (await time.boundingBox())!;
  expect(timeBox.x).toBeGreaterThanOrEqual(bubbleBox.x + bubbleBox.width);
});

test("в поле сообщения можно вводить текст, он не отправляется", async ({ page }) => {
  await page.goto("/chat?state=success&seen=1");
  const input = page.getByRole("textbox", { name: "Написать сообщение" });
  await input.fill("Добрый день!");
  await input.press("Enter");

  await expect(input).toHaveValue("Добрый день!");
  await expect(page.getByText("Добрый день!")).toHaveCount(0);
});

test("список аренд показывает следующий шаг", async ({ page }) => {
  await page.goto("/deal?state=success");
  await expect(
    page.getByRole("heading", { level: 1, name: "Предстоящие аренды" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Подготовьте договор вместе" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Оформить договор" })).toBeVisible();
});

for (const width of [375, 768, 1440]) {
  test(`чат: все состояния без горизонтальной прокрутки на ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });

    for (const state of ["loading", "empty", "error", "success"]) {
      await page.goto(`/chat?state=${state}`);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `state=${state}`).toBe(false);
    }
  });
}

test("подключение показывает итоговую карточку или сообщение об ошибке", async ({ page }) => {
  await page.goto("/connect?state=empty");
  await page.getByRole("link", { name: "Подключить сервис" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Предстоящие аренды" }),
  ).toBeVisible();

  await expect(page.getByRole("article", { name: "Предстоящая аренда" })).toContainText("Необходим договор");

  await page.goto("/connect?state=error");
  await expect(
    page.getByText("Не получилось подключить сервис. Попробуйте еще раз."),
  ).toBeVisible();
});
