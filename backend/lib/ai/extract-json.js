/**
 * Ekstraksi objek JSON seimbang dari teks respons AI (pagar markdown / kalimat pengantar diabaikan).
 * @param {string} rawText
 * @param {(obj: object) => boolean} [predicate=null] - bila fungsi, objek pertama yang lolos predicate menang
 */
export function extractJsonObject(rawText, predicate = null) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    const err = new Error('Respons provider AI bukan format JSON yang valid.');
    err.code = 'AI_JSON_PARSE';
    throw err;
  }

  let searchFrom = 0;
  let parseAttempts = 0;

  while (searchFrom < rawText.length) {
    const start = rawText.indexOf('{', searchFrom);
    if (start === -1) {
      break;
    }

    let depth = 0;
    let inString = false;
    let escape = false;
    let end = -1;

    for (let i = start; i < rawText.length; i++) {
      const ch = rawText[i];

      if (inString) {
        if (escape) {
          escape = false;
        } else if (ch === '\\') {
          escape = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }

      if (ch === '"') {
        inString = true;
        continue;
      }

      if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }

    if (end === -1) {
      searchFrom = start + 1;
      continue;
    }

    const slice = rawText.slice(start, end + 1);
    parseAttempts += 1;
    if (parseAttempts > 64) {
      const err = new Error('Respons provider AI bukan format JSON yang valid.');
      err.code = 'AI_JSON_PARSE';
      throw err;
    }

    try {
      const parsed = JSON.parse(slice);
      if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
        if (typeof predicate !== 'function' || predicate(parsed) === true) {
          return parsed;
        }
      }
    } catch (err) {
      if (err && err.code === 'AI_JSON_PARSE') {
        throw err;
      }
      // lanjut ke '{' berikutnya
    }

    searchFrom = start + 1;
  }

  const err = new Error('Respons provider AI bukan format JSON yang valid.');
  err.code = 'AI_JSON_PARSE';
  throw err;
}
