import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
export const accessFunction = `${url}/functions/v1/tripsplit-access`;
export async function accessAction(payload: Record<string, string>) {
  const response = await fetch(accessFunction, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key, ...(payload.token ? { Authorization: `Bearer ${payload.token}` } : {}) },
    body: JSON.stringify(Object.fromEntries(Object.entries(payload).filter(([k]) => k !== "token")) )
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}