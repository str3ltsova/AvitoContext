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
  if (/deals_address_length/i.test(message)) {
    return "Укажите улицу, дом и квартиру: от 2 до 120 символов.";
  }
  if (/deals_area_sqm_range/i.test(message)) {
    return "Площадь должна быть от 1 до 10 000 м².";
  }
  if (/deals_city_length/i.test(message)) {
    return "Укажите город длиной от 2 до 120 символов.";
  }
  if (/deals_floor_range/i.test(message)) {
    return "Этаж должен быть от 0 до 200.";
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
  if (/column .* does not exist|could not find the .* column|schema cache/i.test(message)) {
    return "Структура базы данных устарела. Примените новые миграции и повторите сохранение.";
  }
  if (action === "load") return "Не удалось загрузить сделки. Проверьте подключение и попробуйте еще раз.";
  if (action === "delete") return "Не удалось удалить сделку. Проверьте доступ и попробуйте еще раз.";
  return "Не удалось сохранить сделку. Проверьте поля и подключение, затем попробуйте еще раз.";
}
