// Edge function `telegram` — bot notifikasi UPBM Subis.
//   POST dari Telegram (webhook)  : header X-Telegram-Bot-Api-Secret-Token = TELEGRAM_WEBHOOK_SECRET
//        /start <KOD>  -> sambung akaun webapp (kod sekali guna daripada ID MURID > Notifikasi)
//        /takwim       -> program 30 hari akan datang
//   POST { action:"hantar" } dengan header x-upbm-cron = TELEGRAM_CRON_SECRET (GitHub Action harian)
//        -> hantar semua notifikasi belum dihantar (DAERAH -> saluran TELEGRAM_CHANNEL_ID; SEKOLAH/ADMIN -> mesej peribadi)
// Rahsia (supabase secrets set …): TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, TELEGRAM_CRON_SECRET, TELEGRAM_CHANNEL_ID (pilihan), APP_URL
// Mesej TIDAK mengandungi nama murid / No. KP — hanya notis + link ke webapp.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BOT = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const HOOK = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
const CRON = Deno.env.get("TELEGRAM_CRON_SECRET") ?? "";
const CHANNEL = Deno.env.get("TELEGRAM_CHANNEL_ID") ?? "";
const APP = Deno.env.get("APP_URL") ?? "https://upbmsubis.vercel.app";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const sama = (a: string, b: string) => { if (!a || !b || a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };

async function hantarMesej(chat: string | number, teks: string) {
  const r = await fetch(`https://api.telegram.org/bot${BOT}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: teks, disable_web_page_preview: true }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.description || `HTTP ${r.status}`);
}

async function webhook(update: any) {
  const m = update?.message; if (!m?.chat?.id || typeof m.text !== "string") return;
  const chat = m.chat.id, teks = m.text.trim();
  if (teks.startsWith("/start")) {
    const kod = teks.split(/\s+/)[1] ?? "";
    if (!kod) return hantarMesej(chat, "Selamat datang ke bot UPBM Subis. Untuk menerima peringatan, buka webapp > ID MURID > Notifikasi & Telegram > Sambung Telegram.");
    const { data, error } = await db.rpc("telegram_sambung", { p_kod: kod.slice(0, 20), p_chat_id: chat });
    if (error) throw error;
    return hantarMesej(chat, data ? `Akaun disambung: ${data}. Anda akan menerima peringatan program di sini.` : "Kod tidak sah atau telah tamat (sah 30 minit). Jana kod baharu dalam webapp.");
  }
  if (teks.startsWith("/takwim")) {
    const { data } = await db.rpc("telegram_takwim_akan_datang");
    const s = (data ?? []) as { nama: string; tarikh: string; tempat: string }[];
    return hantarMesej(chat, s.length ? "Program 30 hari akan datang:\n" + s.map((x) => `• ${x.tarikh} — ${x.nama}${x.tempat ? " (" + x.tempat + ")" : ""}`).join("\n") : "Tiada program dalam takwim 30 hari akan datang.");
  }
  return hantarMesej(chat, "Arahan: /takwim — program 30 hari akan datang.");
}

async function hantarGiliran() {
  const { data, error } = await db.rpc("telegram_giliran");
  if (error) throw error;
  let ok = 0, gagal = 0;
  for (const n of (data ?? []) as any[]) {
    const teks = `${n.mesej}\n\n${APP}`;
    const sasaran: (string | number)[] = n.sasaran_jenis === "DAERAH" ? (CHANNEL ? [CHANNEL] : []) : n.chat_ids;
    let ralat: string | null = null;
    for (const c of sasaran) { try { await hantarMesej(c, teks); } catch (e) { ralat = String((e as Error).message).slice(0, 200); } }
    await db.rpc("telegram_tanda", { p_id: n.id, p_ralat: sasaran.length ? ralat : "tiada penerima disambung" });
    ralat ? gagal++ : ok++;
  }
  return { ok, gagal };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST sahaja" }, 405);
  if (!BOT) return json({ error: "TELEGRAM_BOT_TOKEN belum ditetapkan" }, 500);
  try {
    if (sama(req.headers.get("x-telegram-bot-api-secret-token") ?? "", HOOK)) { await webhook(await req.json()); return json({ ok: true }); }
    if (sama(req.headers.get("x-upbm-cron") ?? "", CRON)) {
      const b = await req.json().catch(() => ({}));
      if (b.action === "takwim") { const { data, error } = await db.rpc("takwim_jalan"); if (error) throw error; return json({ ok: true, dicipta: data }); }
      return json({ ok: true, ...(await hantarGiliran()) });
    }
    return json({ error: "Tidak dibenarkan" }, 401);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
