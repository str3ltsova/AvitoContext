import type { SupabaseClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { mergeContractSignatureStatus } from "@/lib/contract-stage";
import { notifyOtherParticipant } from "@/lib/deal-notifications";

const deal = { id: "a", tenant_id: "tenant", landlord_id: "landlord" };
const notice = { kind: "goskey_signed", title: "Игорь подписал договор", body: "Подпись", href: "/contract" };

it.each([
  ["tenant_signed", notice.title, "a", "signed"],
  ["landlord_signed", "Анна подписала договор", "a", "signed"],
  ["landlord_signed", notice.title, "a", "landlord_signed"],
  ["tenant_signed", notice.title, "b", "tenant_signed"],
  ["signed", notice.title, "a", "signed"],
])("подписи: %s, %s по сделке %s → %s", (status, title, id, expected) => {
  expect(mergeContractSignatureStatus(status, [{ ...notice, title, deal_id: id }], deal.id)).toBe(expected);
});

function database() {
  const insert = vi.fn().mockResolvedValue({ error: null });
  const from = vi.fn(() => ({ insert }));
  return { client: { from } as unknown as SupabaseClient, from, insert };
}

it.each([["tenant", "landlord"], ["landlord", "tenant"]])("уведомление от %s получает %s", async (actor, recipient) => {
  const { client, from, insert } = database();
  expect(await notifyOtherParticipant(client, deal, actor, notice)).toEqual({ error: null });
  expect(from).toHaveBeenCalledWith("deal_notifications");
  expect(insert.mock.calls).toEqual([[{ ...notice, deal_id: deal.id, actor_id: actor, recipient_id: recipient }]]);
});

it.each([
  { actor: "other", record: deal },
  { actor: "tenant", record: { ...deal, landlord_id: null } },
])("нет адресата для $actor — запись не выполняется", async ({ actor, record }) => {
  const { client, from } = database();
  const result = await notifyOtherParticipant(client, record, actor, notice);
  expect(result.error).toBeTruthy();
  expect(from).not.toHaveBeenCalled();
});
