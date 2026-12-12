// content/*.csv → supabase/seed.sql
// Claude가 찾은 콘텐츠(CSV)를 DB에 넣는 SQL로 바꾼다. (docs/slices.md S1, decisions.md 결정 8)
//
//   node scripts/import-content.mjs          # seed.sql 만들기
//   npx supabase db push --include-seed      # DB에 적용
//
// 같은 내용으로 여러 번 돌려도 겹치지 않는다(upsert).
// 운영자가 대시보드에서 끈 콘텐츠(active = false)는 다시 돌려도 꺼진 채로 둔다.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const EMOTIONS = ["좌절", "분노", "체념", "무기력", "불안", "막막함", "자책", "외로움", "초조함"];
const SITUATIONS = ["일·직장", "시험·취업", "관계", "건강", "돈·미래", "이별·상실", "잠 못 드는 밤", "그냥"];
const PLATFORMS = ["youtube_shorts", "youtube_longform", "instagram_reels"];

// 따옴표·줄바꿈이 들어간 칸도 읽는 작은 CSV 파서
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v !== "")) rows.push(row);
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

function read(name) {
  return parseCsv(readFileSync(join(root, "content", `${name}.csv`), "utf8").replace(/^﻿/, ""));
}

const list = (v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);

const errors = [];
function check(file, i, ok, msg) {
  if (!ok) errors.push(`${file}.csv ${i + 2}줄: ${msg}`);
}
function checkTags(file, i, r) {
  const e = list(r.emotions);
  const s = list(r.situations);
  check(file, i, e.length > 0, "기분 태그가 없어요");
  for (const x of e) check(file, i, EMOTIONS.includes(x), `모르는 기분 "${x}"`);
  for (const x of s) check(file, i, SITUATIONS.includes(x), `모르는 상황 "${x}"`);
  check(file, i, ["true", "false"].includes(r.active), `active는 true/false여야 해요 ("${r.active}")`);
}

// SQL 값
const q = (v) => (v === "" || v == null ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const arr = (v) => `array[${list(v).map(q).join(",")}]::text[]`;
const int = (v) => (v === "" ? "null" : String(Number.parseInt(v, 10)));
const bool = (v) => (v === "true" ? "true" : "false");

function upsert(table, columns, rows, conflict) {
  const updates = columns
    .filter((c) => !conflict.includes(c) && c !== "active")
    .map((c) => `${c} = excluded.${c}`)
    .concat([`active = ${table}.active and excluded.active`]);
  return [
    `insert into public.${table} as ${table} (${columns.join(", ")}) values`,
    rows.map((r) => `  (${r.join(", ")})`).join(",\n"),
    `on conflict (${conflict.join(", ")}) do update set`,
    "  " + updates.join(",\n  ") + ";",
  ].join("\n");
}

// 1. 경전
const sutras = read("sutras");
sutras.forEach((r, i) => {
  checkTags("sutras", i, r);
  for (const k of ["sentence", "plain", "source", "original_ref", "author", "translator", "license"])
    check("sutras", i, r[k], `${k}가 비어 있어요`);
});
const sutraCols = ["sentence", "plain", "source", "original_ref", "author", "translator", "license", "emotions", "situations", "active"];
const sutraRows = sutras.map((r) => [
  q(r.sentence), q(r.plain), q(r.source), q(r.original_ref), q(r.author), q(r.translator), q(r.license),
  arr(r.emotions), arr(r.situations), bool(r.active),
]);

// 2. 영상
const videos = read("videos");
videos.forEach((r, i) => {
  checkTags("videos", i, r);
  check("videos", i, PLATFORMS.includes(r.platform), `모르는 platform "${r.platform}"`);
  for (const k of ["url", "video_id", "channel", "title"]) check("videos", i, r[k], `${k}가 비어 있어요`);
});
const videoCols = ["platform", "url", "video_id", "channel", "title", "speaker", "start_sec", "end_sec", "emotions", "situations", "topics", "verified", "note", "active"];
const videoRows = videos.map((r) => [
  q(r.platform), q(r.url), q(r.video_id), q(r.channel), q(r.title), q(r.speaker), int(r.start_sec), int(r.end_sec),
  arr(r.emotions), arr(r.situations), arr(r.topics), q(r.verified), q(r.note), bool(r.active),
]);

// 3. 사자성어
const idioms = read("idioms");
idioms.forEach((r, i) => {
  checkTags("idioms", i, r);
  for (const k of ["idiom", "hanja", "meaning", "meaning_by"]) check("idioms", i, r[k], `${k}가 비어 있어요`);
});
const idiomCols = ["idiom", "hanja", "meaning", "meaning_by", "topic", "emotions", "situations", "active"];
const idiomRows = idioms.map((r) => [
  q(r.idiom), q(r.hanja), q(r.meaning), q(r.meaning_by), q(r.topic), arr(r.emotions), arr(r.situations), bool(r.active),
]);

if (errors.length) {
  console.error("CSV에 고칠 곳이 있어요:\n" + errors.join("\n"));
  process.exit(1);
}

const sql = [
  "-- 이 파일은 scripts/import-content.mjs가 content/*.csv에서 만든다. 직접 고치지 말고 CSV를 고친 뒤 다시 만든다.",
  `-- 경전 ${sutras.length} · 영상 ${videos.length} · 사자성어 ${idioms.length}`,
  "",
  upsert("sutras", sutraCols, sutraRows, ["original_ref"]),
  "",
  upsert("videos", videoCols, videoRows, ["platform", "video_id"]),
  "",
  upsert("idioms", idiomCols, idiomRows, ["idiom"]),
  "",
].join("\n");

writeFileSync(join(root, "supabase", "seed.sql"), sql);
console.log(`supabase/seed.sql 만듦: 경전 ${sutras.length} · 영상 ${videos.length} · 사자성어 ${idioms.length}`);
