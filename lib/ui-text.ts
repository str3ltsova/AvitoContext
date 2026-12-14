export function normalizeRussianUiText(text: string): string {
  return text.replaceAll("ё", "е").replaceAll("Ё", "Е");
}
