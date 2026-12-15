// Plain fetch to the Telegram Bot API (no framework dependency).
type Markup = { inline_keyboard: { text: string; callback_data: string }[][] };

export async function tgCall(method: string, body: Record<string, unknown>): Promise<unknown> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Telegram ${method} failed with HTTP ${res.status}`);
  return res.json();
}

export function sendTelegram(chatId: number, text: string, markup?: Markup) {
  return tgCall("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(markup ? { reply_markup: markup } : {}),
  });
}

export function answerCallback(id: string, text: string) {
  return tgCall("answerCallbackQuery", { callback_query_id: id, text });
}
