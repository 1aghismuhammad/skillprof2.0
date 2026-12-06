import test from 'node:test';
import assert from 'node:assert/strict';
import { extractJsonObject } from '../lib/ai/extract-json.js';

test('extractJsonObject: objek mentah', () => {
  const obj = extractJsonObject('{"summary":"Ada","feedback":"Ok","skills":[]}');
  assert.equal(obj.summary, 'Ada');
  assert.equal(obj.feedback, 'Ok');
  assert.deepEqual(obj.skills, []);
});

test('extractJsonObject: pagar json dengan kalimat sebelum dan sesudah', () => {
  const raw = `Berikut hasilnya:
\`\`\`json
{"summary":"Ada","feedback":"Ok","skills":[]}
\`\`\`
Terima kasih.`;
  const obj = extractJsonObject(raw);
  assert.equal(obj.summary, 'Ada');
});

test('extractJsonObject: pagar tanpa kata json', () => {
  const raw = `\`\`\`
{"summary":"Ada","feedback":"Ok","skills":[]}
\`\`\``;
  const obj = extractJsonObject(raw);
  assert.equal(obj.summary, 'Ada');
});

test('extractJsonObject: objek bersarang', () => {
  const obj = extractJsonObject(
    '{"summary":"Ada","feedback":"Ok","skills":[{"name":"JS","score":80}]}'
  );
  assert.equal(obj.skills[0].name, 'JS');
  assert.equal(obj.skills[0].score, 80);
});

test('extractJsonObject: kurung tutup di dalam string tidak memotong terlalu cepat', () => {
  const obj = extractJsonObject('{"summary":"tutup } di sini","feedback":"Ok","skills":[]}');
  assert.equal(obj.summary, 'tutup } di sini');
});

test('extractJsonObject: array di depan diabaikan, objek di belakang dipakai', () => {
  const obj = extractJsonObject('[1,2]{"summary":"Ada","feedback":"Ok","skills":[]}');
  assert.equal(obj.summary, 'Ada');
});

test('extractJsonObject: array saja melempar AI_JSON_PARSE', () => {
  assert.throws(
    () => extractJsonObject('[1,2]'),
    (err) => err.code === 'AI_JSON_PARSE'
  );
});

test('extractJsonObject: objek kosong dikembalikan', () => {
  const obj = extractJsonObject('{}');
  assert.deepEqual(obj, {});
});

test('extractJsonObject: teks tanpa kurung melempar AI_JSON_PARSE', () => {
  assert.throws(
    () => extractJsonObject('bukan json sama sekali'),
    (err) =>
      err.code === 'AI_JSON_PARSE' &&
      err.message === 'Respons provider AI bukan format JSON yang valid.'
  );
});

test('extractJsonObject: non-string dan string kosong melempar AI_JSON_PARSE', () => {
  assert.throws(() => extractJsonObject(null), (err) => err.code === 'AI_JSON_PARSE');
  assert.throws(() => extractJsonObject('   '), (err) => err.code === 'AI_JSON_PARSE');
});

const analysisPredicate = (obj) =>
  typeof obj?.summary === 'string' &&
  obj.summary.trim() !== '' &&
  Array.isArray(obj?.skills);

test('extractJsonObject: predicate melewati draft tanpa summary', () => {
  const raw =
    '{"note":"draft"}\n{"summary":"Baru","feedback":"Ok","skills":[]}';
  const obj = extractJsonObject(raw, analysisPredicate);
  assert.equal(obj.summary, 'Baru');
});

test('extractJsonObject: predicate — dua objek lengkap, yang pertama menang', () => {
  const raw =
    '{"summary":"Pertama","feedback":"a","skills":[]}\n{"summary":"Kedua","feedback":"b","skills":[]}';
  const obj = extractJsonObject(raw, analysisPredicate);
  assert.equal(obj.summary, 'Pertama');
});

test('extractJsonObject: cap 64 parse dengan predicate menolak {}', () => {
  const decoys = Array.from({ length: 65 }, () => '{}').join('');
  const raw = `${decoys}{"summary":"Ada","feedback":"Ok","skills":[]}`;
  assert.throws(
    () => extractJsonObject(raw, analysisPredicate),
    (err) => err.code === 'AI_JSON_PARSE'
  );
});
