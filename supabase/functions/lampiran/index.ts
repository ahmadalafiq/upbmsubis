// supabase/functions/lampiran/index.ts
//
// Lampiran program (Fasa 2 Penjana Laporan): HEBAHAN, KEPUTUSAN rasmi, GAMBAR aktiviti, OPR, LAIN.
// Fail disimpan dalam bucket PERIBADI `lampiran-program`; pelayar tidak pernah memegang kunci storage.
//
//  - Sesi aplikasi (noKP + token) disahkan melalui RPC lampiran_akses (service role sahaja).
//  - TULIS (muat naik / padam): Admin, atau PKK sekolah pengelola program. BACA: semua pengguna aktif.
//  - Senarai memulangkan URL bertandatangan (sah 1 jam), tiada laluan storage terus.
//  - Had: 10 MB setiap fail, 40 lampiran setiap program, jenis MIME senarai putih.
//
// Tindakan (POST):
//   multipart/form-data  action=muatnaik, noKP, token, programId, jenis, catatan?, fail
//   application/json     {action:'senarai', noKP, token, programId}
//   application/json     {action:'padam',   noKP, token, id}
// SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY disuntik automatik oleh Supabase.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "https://pztuvriqjgfwczkuguky.supabase.co";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BUCKET = "lampiran-program";
const MAKS_SAIZ = 10 * 1024 * 1024;
const MAKS_FAIL = 40;
const JENIS = ["HEBAHAN", "KEPUTUSAN", "GAMBAR", "OPR", "LAIN"];
const MIME: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const H = { "apikey": SERVICE_KEY, "Authorization": `Bearer ${SERVICE_KEY}` };

async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SUPABASE_URL}${path}`, { ...init, headers: { ...H, ...(init.headers || {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`${path.split("?")[0]} ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}
const rpc = (n: string, a: unknown) =>
  rest(`/rest/v1/rpc/${n}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(a) });

function sahId(s: unknown, re: RegExp): s is string { return typeof s === "string" && re.test(s); }
const RE_KP = /^[0-9A-Za-z-]{6,20}$/, RE_TOKEN = /^[0-9a-f]{20,100}$/i, RE_PROG = /^[0-9A-Za-z-]{1,64}$/, RE_UUID = /^[0-9a-f-]{36}$/i;

async function akses(noKP: unknown, token: unknown, programId: string) {
  if (!sahId(noKP, RE_KP) || !sahId(token, RE_TOKEN)) return null;
  const a = await rpc("lampiran_akses", { p_no_kp: noKP, p_token: token, p_program_id: programId });
  return a && a.akses ? a as { akses: string; role: string; nama: string } : null;
}
function namaSelamat(n: string) {
  return n.normalize("NFKD").replace(/[^\w.\- ()]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 120) || "fail";
}

async function senarai(programId: string) {
  const rows = await rest(`/rest/v1/program_lampiran?program_id=eq.${encodeURIComponent(programId)}&select=id,jenis,nama_fail,path,mime,saiz,catatan,dimuat_oleh,dibuat&order=jenis.asc,dibuat.asc`);
  if (!rows.length) return [];
  const sign = await rest(`/storage/v1/object/sign/${BUCKET}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: 3600, paths: rows.map((r: { path: string }) => r.path) }),
  });
  const url: Record<string, string> = {};
  (sign || []).forEach((s: { path: string; signedURL: string }) => { if (s.signedURL) url[s.path] = `${SUPABASE_URL}/storage/v1${s.signedURL}`; });
  return rows.map((r: Record<string, unknown>) => {
    const { path, ...rest } = r;
    return { ...rest, url: url[path as string] || null };
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Kaedah tidak dibenarkan" }, 405);
  try {
    const ct = req.headers.get("content-type") || "";
    if (ct.startsWith("multipart/form-data")) {
      const f = await req.formData();
      const programId = String(f.get("programId") || "");
      const jenis = String(f.get("jenis") || "").toUpperCase();
      const fail = f.get("fail");
      if (!sahId(programId, RE_PROG) || !JENIS.includes(jenis)) return json({ error: "Permintaan tidak sah" }, 400);
      if (!(fail instanceof File)) return json({ error: "Tiada fail" }, 400);
      const a = await akses(f.get("noKP"), f.get("token"), programId);
      if (!a) return json({ error: "Sesi tidak sah, sila log masuk semula.", code: "SESI" }, 401);
      if (a.akses !== "TULIS") return json({ error: "Hanya PKK sekolah pengelola atau Admin boleh memuat naik." }, 403);
      const ext = MIME[fail.type];
      if (!ext) return json({ error: "Jenis fail tidak dibenarkan (JPG, PNG, WEBP, PDF, DOCX, PPTX sahaja)." }, 400);
      if (fail.size > MAKS_SAIZ) return json({ error: "Fail melebihi 10 MB." }, 400);
      const ada = await rest(`/rest/v1/program_lampiran?program_id=eq.${encodeURIComponent(programId)}&select=id`);
      if (ada.length >= MAKS_FAIL) return json({ error: `Had ${MAKS_FAIL} lampiran setiap program telah dicapai.` }, 400);
      const path = `${programId}/${jenis.toLowerCase()}/${crypto.randomUUID()}.${ext}`;
      const up = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`, {
        method: "POST", headers: { ...H, "Content-Type": fail.type, "x-upsert": "false" }, body: fail.stream(),
      });
      if (!up.ok) throw new Error(`Muat naik gagal ${up.status}: ${(await up.text()).slice(0, 200)}`);
      const row = await rest(`/rest/v1/program_lampiran`, {
        method: "POST", headers: { "Content-Type": "application/json", "Prefer": "return=representation" },
        body: JSON.stringify({
          program_id: programId, jenis, nama_fail: namaSelamat(fail.name), path, mime: fail.type, saiz: fail.size,
          catatan: String(f.get("catatan") || "").slice(0, 300) || null, dimuat_oleh: a.nama, dimuat_kp: f.get("noKP"),
        }),
      });
      return json({ ok: true, id: row && row[0] && row[0].id });
    }

    const b = await req.json().catch(() => ({}));
    if (b.action === "senarai") {
      if (!sahId(b.programId, RE_PROG)) return json({ error: "Permintaan tidak sah" }, 400);
      const a = await akses(b.noKP, b.token, b.programId);
      if (!a) return json({ error: "Sesi tidak sah, sila log masuk semula.", code: "SESI" }, 401);
      return json({ ok: true, boleh_tulis: a.akses === "TULIS", data: await senarai(b.programId) });
    }
    if (b.action === "padam") {
      if (!sahId(b.id, RE_UUID)) return json({ error: "Permintaan tidak sah" }, 400);
      const rows = await rest(`/rest/v1/program_lampiran?id=eq.${b.id}&select=id,program_id,path`);
      if (!rows.length) return json({ error: "Lampiran tidak ditemui" }, 404);
      const a = await akses(b.noKP, b.token, rows[0].program_id);
      if (!a) return json({ error: "Sesi tidak sah, sila log masuk semula.", code: "SESI" }, 401);
      if (a.akses !== "TULIS") return json({ error: "Hanya PKK sekolah pengelola atau Admin boleh memadam." }, 403);
      await rest(`/storage/v1/object/${BUCKET}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: [rows[0].path] }) });
      await rest(`/rest/v1/program_lampiran?id=eq.${b.id}`, { method: "DELETE" });
      return json({ ok: true });
    }
    return json({ error: "Tindakan tidak dikenali" }, 400);
  } catch (e) {
    console.error("lampiran:", e);
    return json({ error: "Ralat pelayan. Sila cuba lagi." }, 500);
  }
});
