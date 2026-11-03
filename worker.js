export default {
  async fetch(request, env, ctx) {
    // 1. АВТО-ПРИВЯЗКА ВЕБХУКА (чтобы не мучить Termux)
    if (request.url.includes("/setwebhook")) {
      const url = new URL(request.url);
      const hookUrl = url.searchParams.get("url");
      if (!hookUrl) return new Response("Need ?url=...", { status: 400 });
      
      const tgRes = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/setWebhook?url=${hookUrl}&secret_token=${env.WEBHOOK_SECRET}`);
      return new Response(await tgRes.text());
    }

    // 2. Проверка секрета Telegram
    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (secret !== env.WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });

    const update = await request.json();
    const msg = update.message || {};
    
    // 3. Оплата Stars
    if (msg.successful_payment) {
      await this.onPaid(env, msg.chat.id);
      return new Response("OK");
    }

    // 4. Pre-checkout (обязательно)
    if (update.pre_checkout_query) {
      await tgCall(env, "answerPreCheckoutQuery", { pre_checkout_query_id: update.pre_checkout_query.id, ok: true });
      return new Response("OK");
    }

    // 5. Текстовые команды
    const text = (msg.text || "").trim();
    if (text) await this.handleText(env, msg.chat.id, text);

    return new Response("OK");
  },

  async handleText(env, chatId, text) {
    if (text.startsWith("/start")) {
      await say(env, chatId, "Привет! Я слежу за ценами на Wildberries.\n\nПришли ссылку на товар, например:\nhttps://www.wildberries.ru/catalog/14671602/detail.aspx 1500\n(1500 — целевая цена)\n\nБесплатно: 3 товара.\nБезлимит — /buy\nСписок: /list");
      return;
    }

    if (text.startsWith("/list")) {
      const { results } = await env.DB.prepare("SELECT nm, target, last_price FROM tracks WHERE user_id = ?").bind(chatId).all();
      if (!results || results.length === 0) {
        await say(env, chatId, "Пока ничего не отслеживается.");
        return;
      }
      let out = "";
      results.forEach((r, i) => {
        const price = r.last_price ? `${r.last_price} ₽` : "—";
        out += `${i + 1}. ${price} (цель: ${r.target || 'любое падение'})\nhttps://www.wildberries.ru/catalog/${r.nm}/detail.aspx\n\n`;
      });
      await say(env, chatId, out);
      return;
    }

    if (text.startsWith("/del")) {
      const parts = text.split(" ");
      if (parts.length < 2) {
        await say(env, chatId, "Формат: /del <nm из ссылки>");
        return;
      }
      await env.DB.prepare("DELETE FROM tracks WHERE user_id = ? AND nm = ?").bind(chatId, parseInt(parts[1])).run();
      await say(env, chatId, "Удалил.");
      return;
    }

    if (text.startsWith("/buy")) {
      await tgCall(env, "sendInvoice", {
        chat_id: chatId,
        title: "Безлимит WB-Детектор, 30 дней",
        description: "Неограниченные отслеживания.",
        payload: "unlimited_30d",
        currency: "XTR",
        prices: [{ amount: 300, label: "30 дней" }]
      });
      return;
    }

    // Добавление ссылки
    const match = text.match(/catalog\/(\d+)\/detail/);
    if (match) {
      await this.addTrack(env, chatId, parseInt(match[1]), text);
    } else {
      await say(env, chatId, "Пришли ссылку на товар Wildberries.");
    }
  },

  async addTrack(env, chatId, nm, text) {
    // Проверка лимита
    const user = await env.DB.prepare("SELECT paid_until FROM users WHERE id = ?").bind(chatId).first();
    const paidUntil = user ? user.paid_until : 0;
    const now = Math.floor(Date.now() / 1000);

    if (now >= paidUntil) {
      const count = await env.DB.prepare("SELECT COUNT(*) as c FROM tracks WHERE user_id = ?").bind(chatId).first();
      if (count.c >= 3) {
        await say(env, chatId, "Бесплатный лимит 3 товара исчерпан.\nБезлимит — /buy");
        return;
      }
    }

    // Парсинг целевой цены
    let target = 0;
    const tm = text.match(/\s(\d{3,7})\s*$/);
    if (tm) target = parseInt(tm[1]);

    // Запрос цены у WB
    const prices = await wbPrices([nm]);
    const price = prices[nm] || null;

    await env.DB.prepare("INSERT OR REPLACE INTO tracks (user_id, nm, target, last_price) VALUES (?, ?, ?, ?)").bind(chatId, nm, target, price).run();
    await env.DB.prepare("INSERT OR IGNORE INTO users (id) VALUES (?)").bind(chatId).run();

    if (price === null) {
      await say(env, chatId, "Добавил, но товара сейчас нет в наличии.");
    } else {
      await say(env, chatId, `Слежу. Цена: ${price} ₽\n` + (target ? `Алерт при <= ${target} ₽` : "Алерт при падении на 5%+"));
    }
  },

  async onPaid(env, chatId) {
    const now = Math.floor(Date.now() / 1000);
    await env.DB.prepare("INSERT OR REPLACE INTO users (id, paid_until) VALUES (?, ?)").bind(chatId, now + 30 * 86400).run();
    await say(env, chatId, "Безлимит активирован на 30 дней!");
  },

  async scheduled(event, env, ctx) {
    const { results } = await env.DB.prepare("SELECT user_id, nm, target, last_price FROM tracks").all();
    if (!results || results.length === 0) return;

    const byNm = {};
    results.forEach(r => {
      if (!byNm[r.nm]) byNm[r.nm] = [];
      byNm[r.nm].push(r);
    });

    const nms = Object.keys(byNm).map(Number);
    for (let i = 0; i < nms.length; i += 50) {
      const chunk = nms.slice(i, i + 50);
      const prices = await wbPrices(chunk);
      
      for (const nm of chunk) {
        if (!prices[nm]) continue;
        const price = prices[nm];
        
        for (const w of byNm[nm]) {
          const old = w.last_price;
          const target = w.target;
          
          if (old && price < old) {
            const hit = target ? (price <= target) : ((old - price) >= old * 0.05);
            if (hit) {
              await say(env, w.user_id, `📉 Цена упала: ${old} ₽ → ${price} ₽\nhttps://www.wildberries.ru/catalog/${nm}/detail.aspx`);
            }
          }
          if (price !== old) {
            await env.DB.prepare("UPDATE tracks SET last_price = ? WHERE user_id = ? AND nm = ?").bind(price, w.user_id, nm).run();
          }
        }
      }
    }
  }
}

async function wbPrices(nms) {
  const url = `https://card.wb.ru/cards/v4/detail?appType=1&curr=rub&dest=-1257786&spp=30&nm=${nms.join(";")}`;
  const res = await fetch(url);
  const data = await res.json();
  const out = {};
  (data.products || []).forEach(p => {
    for (const s of p.sizes || []) {
      if (s.price && s.price.product) {
        out[p.id] = Math.floor(s.price.product / 100);
        break;
      }
    }
  });
  return out;
}

async function tgCall(env, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  return res.json();
}

async function say(env, chatId, text) {
  return tgCall(env, "sendMessage", { chat_id: chatId, text: text });
  }
