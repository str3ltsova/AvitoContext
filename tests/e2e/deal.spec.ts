import { expect, test } from "@playwright/test";

test("сделка: главная ведёт на /deal и показывает четыре функции", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/deal$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Сделка" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(4);
  await expect(page.getByText("2-комнатная квартира, 54 м²")).toBeVisible();
  await expect(page.getByText("20 ноября, 18:00")).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Четыре функции" })
      .getByText("Следующий шаг"),
  ).toBeVisible();
});

for (const width of [375, 768, 1440]) {
  test(`сделка: нет горизонтальной прокрутки на ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/deal");
    await expect(
      page.getByRole("heading", { level: 1, name: "Сделка" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(4);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
}
