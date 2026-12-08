export const TELEGRAM_BOTFATHER_USERNAME = '@BotFather';
export const TELEGRAM_NEWBOT_COMMAND = '/newbot';

// Opened as a normal tab: Telegram sends no CORS headers, so a script cannot read it.
export function buildTelegramGetUpdatesUrl(botToken: string): string {
  return `https://api.telegram.org/bot${botToken}/getUpdates`;
}
