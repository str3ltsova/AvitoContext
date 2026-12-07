export function databaseErrorMessage(message: string, action: "load" | "save" | "delete" = "save") {
  if (/deals_rent_amount_range|rent_amount/i.test(message)) {
    return "Укажите сумму аренды больше нуля.";
  }
  if (/deals_apartment_length/i.test(message)) {
    return "Название объекта должно содержать от 3 до 120 символов.";
  }
  if (/deals_district_length/i.test(message)) {
    return "Укажите район длиной от 2 до 120 символов.";
  }
  if (/профиль арендатора и профиль арендодателя/i.test(message)) {
    return "Проверьте, что выбраны профили с нужными ролями.";
  }
  if (/стороны сделки нельзя менять/i.test(message)) {
    return "Стороны сделки нельзя изменить после создания.";
  }
  if (/permission denied|row-level security|not authorized/i.test(message)) {
    return "У вас нет доступа к этой сделке. Проверьте, что вошли в нужный аккаунт.";
  }
  if (/foreign key|profiles_pkey|profile.*not found/i.test(message)) {
    return "Профиль арендатора или арендодателя не найден. Проверьте выбранные данные.";
  }
  if (action === "load") return "Не удалось загрузить сделки. Проверьте подключение и попробуйте ещё раз.";
  if (action === "delete") return "Не удалось удалить сделку. Проверьте доступ и попробуйте ещё раз.";
  return "Не удалось сохранить сделку. Проверьте поля и подключение, затем попробуйте ещё раз.";
}
