import { readFileSync } from "node:fs";
import { parse } from "dotenv";

export default function () {
  const config = parse(readFileSync(new URL("../.config/production.env", import.meta.url)));
  if (!config.SUPABASE_URL || !config.SUPABASE_ANON_KEY) {
    throw new Error("Status page requires SUPABASE_URL and SUPABASE_ANON_KEY in production.env");
  }
  return {
    healthUrl: `${config.SUPABASE_URL.replace(/\/$/, "")}/functions/v1/${config.SUPABASE_FUNCTION_NAME || "api"}`,
    healthKey: config.SUPABASE_ANON_KEY,
  };
}
