#р
import json
import re

from workers import WorkerEntrypoint, Response
from pyodide.ffi import to_js
from js import Object, fetch, Date

WB_CARD_URL = (
    "https://card.wb.ru/cards/v4/detail"
    "?appType=1&curr=rub&dest=-1257786&spp=30&nm={nms}"
)
FREE_TRACKS = 3
STARS_MONTH = 300
DROP_ALERT_PCT = 5
BATCH = 50

async def tg_call(env, method, payload):
    opts = to_js(
        {
            "method": "POST",
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(payload),
        },
        dict_converter=Object.fromEntries,
    )
    url = f"https://api.telegram.org/bot{env.BOT_TOKEN}/{method}"
    resp = await fetch(url, opts)
    if not resp.ok:
        print(f"TG ERROR: {await resp.text()}")
    return json.loads(await resp.text())

async def say(env, chat_id, text, **extra):
    payload = {"chat_id": chat_id, "text": text}
    payload.update(extra)
    return await tg_call(env, "sendMessage", payload)

async def wb_prices(nms):
    url = WB_CARD_URL.format(nms=";".join(str(n) for n in nms))
    resp = await fetch(url)
    data = json.loads(await resp.text())
    out = {}
    for p in data.get("products", []):
        for size in p.get("sizes", []):
            product = (size.get("price") or {}).get("product")
            if product:
                out[p["id"]] = product / 100
                break
    return out

async def db_all(env, sql, params=()):
    stmt = env.DB.prepare(sql)
    if params:
        stmt = stmt.bind(*params)
    res = await stmt.all()
    if hasattr(res, "to_py"):
        return res.to_py()["results"]
    return res["results"]

async def db_run(env, sql, params=()):
    stmt = env.DB.prepare(sql)
    if params:
        stmt = stmt.bind(*params)
    await stmt.run()

class Default(WorkerEntrypoint):
    async def fetch(self, request):
        env = self.env
        secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token")
        if secret != env.WEBHOOK_SECRET:
            return Response("forbidden", status=403)

        update = json.loads(await request.text())
        msg = update.get("message") or {}
        
        if msg.get("successful_payment"):
            await self.on_paid(msg["chat"]["id"])
            return Response("OK")

        pcq = update.get("pre_checkout_query")
        if pcq:
            await tg_call(env, "answerPreCheckoutQuery", {"pre_checkout_query_id": pcq["id"], "ok": True})
            return Response("OK")

        text = (msg.get("text") or "").strip()
        if text:
            await self.handle_text(msg["chat"]["id"], text)

        return Response("OK")

    async def handle_text(self, chat_id, text):
        env = self.env
        if text.startswith("/start"):
            await say(env, chat_id, (
                "Привет! Я слежу за ценами на Wildberries.\n\n"
                "Просто пришли ссылку на товар, например:\n"
                "https://www.wildberries.ru/catalog/14671602/detail.aspx 1500\n"
                f"Бесплатно: {FREE_TRACKS} товара, проверка раз в час.\n"
                "Безлимит на 30 дней — /buy\n"
                "Список: /list, удалить: /del <номер товара>"
            ))
            return

        if text.startswith("/list"):
            rows = await db_all(env, "SELECT nm, target, last_price FROM tracks WHERE user_id = ?", (chat_id,))
            if not rows:
                await say(env, chat_id, "Пока ничего не отслеживается.")
                return
            lines = []
            for i, r in enumerate(rows, 1):
                price = f"{r['last_price']:,.0f} ₽" if r["last_price"] else "—"
                lines.append(f"{i}. {price} (цель: {r['target'] or 'любое падение'})\nhttps://www.wildberries.ru/catalog/{r['nm']}/detail.aspx")
            await say(env, chat_id, "\n\n".join(lines))
            return

        if text.startswith("/del"):
            parts = text.split()
            if len(parts) < 2:
                await say(env, chat_id, "Формат: /del <nm из ссылки>")
                return
            await db_run(env, "DELETE FROM tracks WHERE user_id = ? AND nm = ?", (chat_id, int(parts[1])))
            await say(env, chat_id, "Удалил.")
            return

        if text.startswith("/buy"):
            await tg_call(env, "sendInvoice", {
                "chat_id": chat_id,
                "title": "Безлимит WB-Детектор, 30 дней",
                "description": "Неограниченные отслеживания и приоритетные проверки.",
                "payload": "unlimited_30d",
                "currency": "XTR",
                "prices": [{"amount": STARS_MONTH, "label": "30 дней"}],
            })
            return

        m = re.search(r"catalog/(\d+)/detail", text) or re.search(r"^(\d{5,15})\b", text)
        if m:
            await self.add_track(chat_id, int(m.group(1)), text)
        else:
            await say(env, chat_id, "Пришли ссылку на товар Wildberries.")

    async def add_track(self, chat_id, nm, text):
        env = self.env
        user = await db_all(env, "SELECT paid_until FROM users WHERE id = ?", (chat_id,))
        paid_until = user[0]["paid_until"] if user else 0
        now = Date.now() / 1000
        if now >= paid_until:
            count = (await db_all(env, "SELECT COUNT(*) AS c FROM tracks WHERE user_id = ?", (chat_id,)))[0]["c"]
            if count >= FREE_TRACKS:
                await say(env, chat_id, f"Бесплатный лимит {FREE_TRACKS} товара исчерпан.\nБезлимит на 30 дней — /buy")
                return

        target = 0
        m = re.search(r"\s(\d{3,7})\s*$", text)
        if m:
            target = int(m.group(1))

        prices = await wb_prices([nm])
        price = prices.get(nm)
        
        await db_run(
            env,
            "INSERT OR REPLACE INTO tracks (user_id, nm, target, last_price) VALUES (?, ?, ?, ?)",
            (chat_id, nm, target, price),
        )
        await db_run(env, "INSERT OR IGNORE INTO users (id) VALUES (?)", (chat_id,))

        if price is None:
            await say(env, chat_id, "Добавил, но товар сейчас не в наличии.")
        else:
            await say(env, chat_id, f"Слежу. Текущая цена: {price:,.0f} ₽\n" + (f"Алерт, когда станет <= {target} ₽." if target else f"Алерт при падении на {DROP_ALERT_PCT}%+."))

    async def on_paid(self, chat_id):
        env = self.env
        now = Date.now() / 1000
        await db_run(env, "INSERT OR REPLACE INTO users (id, paid_until) VALUES (?, ?)", (chat_id, int(now + 30 * 86400)))
        await say(env, chat_id, "Безлимит активирован на 30 дней. Спасибо!")

    async def scheduled(self, event, env, ctx):
        rows = await db_all(env, "SELECT user_id, nm, target, last_price FROM tracks")
        by_nm = {}
        for r in rows:
            by_nm.setdefault(r["nm"], []).append(r)

        nms = list(by_nm)
        for i in range(0, len(nms), BATCH):
            prices = await wb_prices(nms[i:i + BATCH])
            for nm, watchers in by_nm.items():
                if nm not in prices:
                    continue
                price = prices[nm]
                for w in watchers:
                    old = w["last_price"]
                    target = w["target"]
                    hit = (
                        price is not None
                        and old is not None
                        and price < old
                        and (
                            (target and price <= target)
                            or (not target and old - price >= old * DROP_ALERT_PCT / 100)
                        )
                    )
                    if hit:
                        url = f"https://www.wildberries.ru/catalog/{nm}/detail.aspx"
                        await say(env, w["user_id"], f"📉 Цена упала: {old:,.0f} ₽ → {price:,.0f} ₽\n{url}")
                    if price != old:
                        await db_run(env, "UPDATE tracks SET last_price = ? WHERE user_id = ? AND nm = ?", (price, w["user_id"], nm))
