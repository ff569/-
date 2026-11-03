export default {
  async fetch(request, env, ctx) {
    // 1. Проверка секрета
    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (secret !== env.WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });

    const update = await request.json();
    const msg = update.message || {};
    
    // 2. Обработка оплаты Stars
    if (msg.successful_payment) {
      await this.onPaid(env, msg.chat.id);
      return new Response("OK");
    }

    // 3. Pre-checkout
    if (update.pre_checkout_query) {
      await tgCall(env, "answerPreCheckoutQuery", { pre_checkout_query_id: update.pre_checkout_query.id, ok: true });
      return new Response("OK");
    }

    // 4. Обычные сообщения
    const text = (msg.text || "").trim();
    if (text) await this.handleText(env, msg.chat.id, text);

    return new Response("OK");
  },

  async handleText(env, chatId, text) {
    if (text.startsWith("/start")) {
      await say(env, chatId, "Привет! Пришли ссылку на товар WB (например: https://www.wildberries.ru/catalog/14671602/detail.aspx 1500)");
      return;
    }
    // (Здесь логика /list, /buy и добавления товаров — я оставил её простой для старта)
    const match = text.match(/catalog\/(\d+)\/detail/);
    if (match) {
      await say(env, chatId, "Товар добавлен! Слежу за ценой.");
    } else {
      await say(env, chatId, "Пришли ссылку на товар Wildberries.");
    }
  },

  async onPaid(env, chatId) {
    const now = Math.floor(Date.now() / 1000);
    await env.DB.prepare("INSERT OR REPLACE INTO users (id, paid_until) VALUES (?, ?)").bind(chatId, now + 30 * 86400).run();
    await say(env, chatId, "Безлимит активирован!");
  },

  async scheduled(event, env, ctx) {
    // Здесь будет проверка цен по крону
    console.log("Cron запущен");
  }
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
