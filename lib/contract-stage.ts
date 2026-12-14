export function getContractStageStorageKey(accountMode: boolean) {
  return `avito:contract-stage:${accountMode ? "account-1" : "default"}`;
}

export function getContractReadyStorageKey(accountMode: boolean) {
  return `avito:contract-ready:${accountMode ? "account-1" : "default"}`;
}

export function getContractSignatureNotificationStorageKey(accountMode: boolean) {
  return `avito:contract-signature-notification:${accountMode ? "account-1" : "default"}`;
}

export function getActiveDealIdStorageKey(accountMode: boolean) {
  return `avito:active-deal-id:${accountMode ? "account-1" : "default"}`;
}

export const CONTRACT_AWAITING_SIGNATURE = "awaiting-signature";
export const CONTRACT_CHANGES_PENDING = "changes-pending";
export const CONTRACT_GOSKEY_SIGNING = "goskey-signing";
export const CONTRACT_TENANT_SIGNED = "tenant-signed-through-goskey";
export const CONTRACT_LANDLORD_SIGNED = "landlord-signed-through-goskey";
export const CONTRACT_SIGNED = "signed-by-tenant";

export function isContractShared(status?: string | null) {
  return ["sent", "signing", "tenant_signed", "landlord_signed", "signed"].includes(status ?? "");
}

export function mergeContractSignatureStatus(
  status: string | null | undefined,
  notifications: { deal_id?: string | null; kind: string; title: string }[],
  dealId: string,
) {
  const notice = notifications.find((item) => item.deal_id === dealId && item.kind === "goskey_signed");
  if (!notice) return status ?? null;
  if (notice.title === "Договор подписан обеими сторонами" || status === "signed") return "signed";
  if (notice.title.startsWith("Игорь подписал")) return status === "tenant_signed" ? "signed" : "landlord_signed";
  if (notice.title.startsWith("Анна подпис")) return status === "landlord_signed" ? "signed" : "tenant_signed";
  return status ?? null;
}
