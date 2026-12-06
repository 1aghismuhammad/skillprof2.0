const ALLOWED_TAGS = new Set(['untrusted_user_project', 'untrusted_user_text']);

/**
 * Membungkus nilai pengguna dengan tag aman dan menetralkan delimiter injeksi.
 */
export function wrapUntrusted(tag, value) {
  if (!ALLOWED_TAGS.has(tag)) {
    throw new Error(`Tag untrusted tidak dikenali: ${tag}`);
  }

  let text = value === null || value === undefined ? '' : String(value);

  const delimiterPattern = new RegExp(`<\\s*\\/?\\s*${tag}\\s*>`, 'gi');
  text = text.replace(delimiterPattern, (match) => `< ${match.slice(1)}`);

  return `<${tag}>\n${text}\n</${tag}>`;
}
