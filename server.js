import http from 'node:http';
const { PORT = 3000, AI_API_KEY } = process.env; const TELEGRAM_TOKEN = ((process.env.TELEGRAM_TOKEN || '').replace(/\s/g,'').match(/\d{6,}:[A-Za-z0-9_-]+/) || [''])[0];


async function aiReply(text) {
  if (!AI_API_KEY) return 'سلام! پیام رسید.';
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${AI_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: 'Reply in the same language as the user (Persian or English). Short and clear. If unsure, say so.' }] }, contents: [{ parts: [{ text }] }] }) });
    const j = await r.json();
    return j.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'متأسفم، نتوانستم جواب بدهم.';
  } catch { return 'متأسفم، کمی بعد دوباره پیام بده.'; }
}
async function sendTG(chat, text) { await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }) }); }
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/') { res.end('Rustam Bot is running'); return; }
  if (url.pathname === '/privacy') { res.end('Privacy Policy: Rustam Bot only uses messages to reply to you.'); return; }
  if (url.pathname === '/telegram' && req.method === 'POST') {
    let raw = ''; req.on('data', c => raw += c);
    req.on('end', async () => { res.end('OK'); try { const m = JSON.parse(raw)?.message; if (!m?.text) return; const reply = m.text === '/start' ? 'سلام! من ربات رستم هستم. سؤالت را بپرس.' : await aiReply(m.text); await sendTG(m.chat.id, reply); } catch (e) { console.error(e); } });
    return;
  }
  res.writeHead(404); res.end();
});
server.listen(PORT, () => console.log(`listening on ${PORT}`));
fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/setWebhook?url=https://rustam-bot.onrender.com/telegram`).then(r=>r.text()).then(t=>console.log('webhook',t));
