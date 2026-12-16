import { expect, test } from "@playwright/test";

for (const state of ["loading", "error", "timeout"] as const) {
  test(`помощник по аренде показывает состояние ${state} и возвращает к договору`, async ({ page }) => {
    await page.goto(`/contract?role=tenant&step=terms&llm=${state}`);

    await expect(page).toHaveURL(/#assistant$/);
    await expect(page.getByRole("heading", { name: "Помощник по аренде" })).toBeVisible();

    if (state === "loading") {
      await expect(page.getByRole("status")).toContainText("Готовлю ответ");
    } else if (state === "error") {
      await expect(page.locator('p[role="alert"]')).toContainText("Не удалось получить ответ");
    } else {
      await expect(page.locator('p[role="alert"]')).toContainText("Помощник не успел ответить");
    }

    await page.getByRole("button", { name: "Назад" }).click();
    await expect(page).toHaveURL(/\/contract\?role=tenant&step=terms$/);
    await expect(page.getByRole("heading", { name: "Проверьте условия" })).toBeVisible();
  });
}
