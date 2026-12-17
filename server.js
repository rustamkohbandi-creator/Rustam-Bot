import http from 'node:http';
import crypto from 'node:crypto';
const { PORT = 3000, VERIFY_TOKEN, WHATSAPP_TOKEN, PHONE_NUMBER_ID, APP_SECRET, AI_API_KEY } = process.env;
const seen = new Set();
async function aiReply(text) {
  const system = 'You are a helpful assistant on WhatsApp. Reply in the same language as the user (Persian or English). Keep answers short and clear.';
  if (!AI_API_KEY) return 'سلام! پیام شما رسید.';
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${AI_API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ parts: [{ text }] }] })
    });
    const j = await r.json();
    return j.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'متأسفم، نتوانستم جواب بدهم.';
  } catch { return 'متأسفم، الآن نمی‌توانم جواب بدهم.'; }
}
async function sendWhatsApp(to, body) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${WHATSAPP_TOKEN}` },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body } })
  });
  if (!r.ok) console.error('send failed', r.status, await r.text());
}
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/') { res.end('Rustam Bot is running'); return; }if (url.pathname === '/privacy') { res.end('Privacy Policy: Rustam Bot only uses WhatsApp messages to reply to you. Messages are not sold or shared.'); return; }

  if (url.pathname !== '/webhook') { res.writeHead(404); res.end(); return; }
  if (req.method === 'GET') {
    if (url.searchParams.get('hub.mode') === 'subscribe' && url.searchParams.get('hub.verify_token') === VERIFY_TOKEN) res.end(url.searchParams.get('hub.challenge'));
    else { res.writeHead(403); res.end(); }
    return;
  }
  let raw = '';
  req.on('data', c => raw += c);
  req.on('end', async () => {
    res.end('OK');
    if (APP_SECRET) {
      const expected = 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(raw).digest('hex');
      if (req.headers['x-hub-signature-256'] !== expected) return;
    }
    try {
      const msg = JSON.parse(raw)?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
      if (!msg || seen.has(msg.id)) return;
      seen.add(msg.id);
      if (msg.type !== 'text') { await sendWhatsApp(msg.from, 'فعلاً فقط پیام متنی را جواب می‌دهم.'); return; }
      await sendWhatsApp(msg.from, await aiReply(msg.text.body));
    } catch (e) { console.error(e); }
  });
}).listen(PORT, () => console.log('listening on ' + PORT));
