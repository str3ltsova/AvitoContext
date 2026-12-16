import { test, expect } from "@playwright/test";

for (const source of ["contract", "deal"]) {
  test("Возврат из поддержки — " + source, async ({ page }) => {
    const contract = source === "contract";
    await page.goto(contract ? "/contract?role=tenant&step=terms" : "/deal?state=success&role=tenant");
    const trigger = page.getByRole("button", { name: contract ? "Спросить о договоре" : /Профиль/ });
    await expect(trigger).toBeVisible();
    const origin = page.url();
    const main = page.locator("main").first();
    await trigger.scrollIntoViewIfNeeded();
    const offset = await main.evaluate(el => el.scrollTop);
    await trigger.click();
    if (!contract) await page.getByRole("menuitem", { name: "Поддержка" }).click();
    await expect(page.getByRole("heading", { name: "Помощник по аренде" })).toBeVisible();
    await page.getByRole("button", { name: "Назад", exact: true }).click();
    await expect(page).toHaveURL(origin);
    await expect(trigger).toBeVisible();
    expect(await main.evaluate(el => el.scrollTop)).toBe(offset);
    await page.goForward();
    await expect(page.getByLabel("Вопрос об аренде")).toBeVisible();
    await page.goBack();
    await expect(trigger).toBeVisible();
  });
}

test("Поле вопроса растёт и снова сжимается", async ({ page }) => {
  await page.goto("/contract?role=tenant&step=terms#assistant");
  const input = page.getByLabel("Вопрос об аренде");
  await expect(input).toHaveCSS("height", "44px");
  await input.fill("Как вернуть залог? ".repeat(20));
  await expect(input).toHaveCSS("height", "124px");
  await input.clear();
  await expect(input).toHaveCSS("height", "44px");
  await expect(page.getByText("Как договориться о возврате залога?")).toBeVisible();
});
