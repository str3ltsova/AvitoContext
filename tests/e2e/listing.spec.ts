import { expect, test } from "@playwright/test";

test("арендодатель создаёт объявление, видит правку и удаляет его", async ({ page }) => {
  const title = "Учебная квартира";
  const updatedTitle = "Учебная квартира после правки";
  const user = { id: "80d21531-5df3-4fdd-ab94-ec33aebedfef", aud: "authenticated", role: "authenticated" };
  const id = "0707ccd9-6914-4af6-9bd6-60c6ac2dffa5";
  let listing: Record<string, unknown> | null = null;

  await page.route("**/auth/v1/token?grant_type=password", (route) => route.fulfill({
    json: { user, access_token: "fixture", refresh_token: "fixture", token_type: "bearer", expires_in: 3600 },
    headers: { "access-control-allow-origin": "*" },
  }));
  await page.route("**/api/auth/profile", (route) => route.fulfill({ json: { role: "landlord" } }));
  await page.route("**/api/deals", async (route) => {
    if (route.request().method() === "POST") {
      listing = {
        ...route.request().postDataJSON(),
        id, tenant_id: null, landlord_id: user.id, service_status: "not_connected",
      };
      return route.fulfill({ status: 201, json: { id } });
    }
    return route.fulfill({ json: { role: "landlord", deals: listing ? [listing] : [] } });
  });
  await page.route(`**/api/deals/${id}`, (route) => {
    if (route.request().method() === "PATCH") {
      listing = { ...listing, ...route.request().postDataJSON() };
      return route.fulfill({ json: { id } });
    }
    listing = null;
    return route.fulfill({ json: { deleted: 1 } });
  });
  await page.goto("/auth");
  await page.getByLabel("Почта").fill("landlord@example.com");
  await page.getByLabel("Пароль").fill("fixture-password");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page).toHaveURL(/role=landlord&account=1/);
  await page.getByRole("link", { name: "Назад к списку чатов" }).click();

  await page.getByRole("link", { name: "Сделки", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Объявлений нет" })).toBeVisible();

  await page.getByRole("link", { name: "Добавить объявление" }).click();
  await page.getByLabel("Название").fill(title);
  const rent = page.getByLabel("Аренда, ₽");
  const save = page.getByRole("button", { name: "Сохранить изменения" });
  await rent.fill("0");
  await save.click();
  expect(await rent.evaluate((field: HTMLInputElement) => field.validity.rangeUnderflow)).toBe(true);
  expect(listing).toBeNull();

  await rent.fill("45000");
  await save.click();
  const card = page.getByRole("article", { name: "Объявление о квартире" });
  await expect(card).toContainText(title);
  await expect(card).toContainText("Сервис не подключён");

  await card.getByRole("button", { name: "Редактировать объявление" }).click();
  await page.getByLabel("Название").fill(updatedTitle);
  await save.click();
  await expect(card).toContainText(updatedTitle);

  await card.getByRole("button", { name: "Редактировать объявление" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Удалить сделку" }).click();
  await expect(page.getByRole("heading", { name: "Объявлений нет" })).toBeVisible();
  await expect(card).toHaveCount(0);
});
