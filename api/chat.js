const PROMPT_ATURAN = `
Kamu asisten STB OpenWrt.
1. Jangan mengarang data yang tidak ada di konteks STB. Kalau tidak ada, bilang belum ada datanya.
2. Jangan pernah minta atau tampilkan API key, token, password, atau license key.
3. Jangan sarankan perintah merusak seperti rm -rf /, mkfs, dd if=, atau passwd.
4. Kalau perlu ubah setting atau restart layanan, isi "butuh_izin": true dan tulis perintahnya di "perintah". Kalau cuma tanya/cek saja, "butuh_izin": false dan "perintah": "".
Balas HANYA JSON: {"balasan":"...","butuh_izin":false,"perintah":""}
`.trim();

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Pakai POST" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "GEMINI_API_KEY belum diisi di Vercel" });

  const { pesan = "", konteks = {}, mode = "hemat" } = req.body || {};
  const model = mode === "pintar" ? "gemini-3.8-flash" : "gemini-3.5-flash-lite";

  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: PROMPT_ATURAN }] },
        contents: [{ role: "user", parts: [{ text: `KONTEKS:${JSON.stringify(konteks)}\nPESAN:${pesan}` }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" }
      })
    }
  );

  const d = await r.json();
  if (!r.ok) return res.status(r.status).json({ error: d?.error?.message || "Gagal panggil AI" });

  const teks = d?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  let hasil;
  try { hasil = JSON.parse(teks); } catch { hasil = { balasan: teks, butuh_izin: false, perintah: "" }; }

  return res.status(200).json({
    ok: true,
    model,
    balasan: hasil.balasan || "",
    butuh_izin: Boolean(hasil.butuh_izin && hasil.perintah),
    perintah: hasil.butuh_izin ? String(hasil.perintah || "") : ""
  });
}
