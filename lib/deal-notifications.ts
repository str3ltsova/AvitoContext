import type { SupabaseClient } from "@supabase/supabase-js";

export type NotificationDeal = { id: string; tenant_id: string | null; landlord_id: string | null };

export async function notifyOtherParticipant(
  client: SupabaseClient,
  deal: NotificationDeal,
  actorId: string,
  notification: { kind: string; title: string; body: string; href: string },
): Promise<{ error: string | null }> {
  const recipientId = deal.tenant_id === actorId ? deal.landlord_id : deal.landlord_id === actorId ? deal.tenant_id : null;
  if (!recipientId) return { error: "У сделки нет другого подключенного участника." };
  const { error } = await client.from("deal_notifications").insert({
    deal_id: deal.id,
    recipient_id: recipientId,
    actor_id: actorId,
    ...notification,
  });
  return { error: error?.message ?? null };
}
