import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Unread contact messages for the notification indicator. Shared per request. */
export const getUnreadMessageCount = cache(async (): Promise<number | null> => {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("contact_messages")
    .select("id", { count: "exact", head: true })
    .eq("is_read", false);
  return error ? null : count ?? 0;
});
