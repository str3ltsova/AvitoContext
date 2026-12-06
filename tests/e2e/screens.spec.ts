import { expect, test } from "@playwright/test";

test("главная открывает переписку с приглашением Авито Бота", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/chat\?state=success/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Игорь Петров" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "Вы договорились об аренде!" }),
  ).toBeVisible();
});

test("кнопки чата кликабельны и не меняют адрес", async ({ page }) => {
  await page.goto("/chat?state=success");
  const url = page.url();

  await page.getByRole("button", { name: "Подключить Авито Контекст" }).click();
  await page.getByRole("button", { name: "Спасибо, не надо" }).click();

  await expect(page).toHaveURL(url);
});

test("список аренд показывает четыре функции", async ({ page }) => {
  await page.goto("/deal?state=success");
  await expect(
    page.getByRole("heading", { level: 1, name: "Предстоящие аренды" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(4);
  await expect(page.getByText("Договор и документы")).toBeVisible();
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

test("экран подключения открывает успех и ошибку", async ({ page }) => {
  await page.goto("/connect?state=success");
  await expect(
    page.getByRole("heading", { level: 1, name: "Авито Контекст подключён" }),
  ).toBeVisible();

  await page.goto("/connect?state=error");
  await expect(
    page.getByText("Не получилось подключить сервис. Попробуйте ещё раз."),
  ).toBeVisible();
});
