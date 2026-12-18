"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.js
var main_exports = {};
__export(main_exports, {
  default: () => ElcPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");

// src/parser.js
var CELL = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n+/g, " ").trim();
function splitRow(line) {
  const cells = [];
  let cur = "";
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "\\" && line[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (ch === "|") {
      cells.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  cells.push(cur.trim());
  return cells.filter((_, i, arr) => !(i === 0 && arr[0] === "") || i > 0);
}
var table = (headers, rows) => {
  const head = `| ${headers.join(" | ")} |`;
  const sep = `| ${headers.map(() => "---").join(" | ")} |`;
  const body = rows.map((r) => `| ${r.map(CELL).join(" | ")} |`).join("\n");
  return body ? `${head}
${sep}
${body}` : `${head}
${sep}`;
};
function splitMeaning(meaning, note = "") {
  const m = String(meaning ?? "").trim();
  const n = String(note ?? "").trim();
  if (!m) return { meaning: m, note: n };
  if (m.length <= 18 && !/[，。；、（(]/.test(m)) return { meaning: m, note: n };
  const core = m.replace(/^在?(此|原文|文中|语境|此处|本节|句中)?中?(，)?(指|指的是|意思是|表示|形容)\s*/, "").replace(/^在[^，。；]{0,8}中(，)?指\s*/, "").trim();
  let cut = -1;
  for (const set of ["\uFF08(", "\u3002", "\uFF0C", "\uFF1B", "\u3001"]) {
    for (const ch of set) {
      const i = core.indexOf(ch);
      if (i >= 2) {
        cut = i;
        break;
      }
    }
    if (cut >= 0) break;
  }
  if (cut < 0 && core.length > 18) cut = 18;
  if (cut < 0) return { meaning: m, note: n };
  const head = core.slice(0, cut).trim();
  const rest = [core.slice(cut + 1).trim(), m.slice(core.length).trim()].filter(Boolean).join("").trim();
  return { meaning: head, note: [`\u8865\u5145\uFF1A${rest}`, n].filter(Boolean).join(" ") };
}
function slugify(title, id) {
  const base = String(title).replace(/[’'"]/g, "").replace(/[^a-zA-Z0-9\u4e00-\u9fa5]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return base || String(id);
}
function toMarkdown(material, { type = "reading", audioFile = "" } = {}) {
  const a = material.article ?? material;
  const fm = [
    "---",
    "elc: material",
    `type: ${type}`,
    `id: ${material.id ?? a.id}`,
    `title: ${JSON.stringify(a.title)}`,
    `source: ${JSON.stringify(a.source || "not-provided")}`,
    ...a.seq ? [`seq: ${JSON.stringify(String(a.seq))}`] : [],
    `created: ${a.createdAt ?? (/* @__PURE__ */ new Date()).toISOString()}`,
    "---"
  ].join("\n");
  const parts = [fm, "", `# ${a.title}`, ""];
  for (const p of a.paragraphs) {
    parts.push(`## \xB6${p.id} ${p.theme || ""}`.trimEnd(), "", p.text.trim(), "");
    const zh = a.translations?.find((t) => String(t.paragraphId) === String(p.id))?.zh;
    if (zh) parts.push(`> \u8BD1\uFF1A${zh.replace(/\n+/g, " ")}`, "");
    const sn = (a.sentenceTranslations || []).filter((s) => String(s.paragraphId) === String(p.id));
    if (sn.length) {
      parts.push(
        "<!-- elc:sn -->",
        table(["en", "zh"], sn.map((s) => [s.en, s.zh])),
        "<!-- /elc:sn -->",
        ""
      );
    }
  }
  if (audioFile || material.audioUrl) {
    const duration = Math.round(material.duration || 0);
    parts.push(
      "<!-- elc:audio -->",
      table(["file", "duration"], [[audioFile || "(\u5916\u90E8\u94FE\u63A5)", duration]]),
      "<!-- /elc:audio -->",
      "",
      ...audioFile ? [`![[${audioFile}]]`, ""] : []
    );
  }
  const lines = material.alignment;
  if (lines && Object.keys(lines).length) {
    const rows = Object.entries(lines).flatMap(
      ([pid, arr]) => arr.map((l) => [pid, l.start ?? "", l.end ?? "", l.text])
    );
    parts.push("<!-- elc:align -->", table(["p", "start", "end", "text"], rows), "<!-- /elc:align -->", "");
  }
  if (a.vocab?.length) {
    parts.push(
      "<!-- elc:vocab -->",
      table(
        ["word", "phonetic", "pos", "meaning", "core", "note", "category", "alias"],
        a.vocab.map((v) => {
          const sm = splitMeaning(v.meaning, v.note);
          return [v.word, v.phonetic, v.pos, sm.meaning, v.core || "", sm.note, v.category, v.alias || ""];
        })
      ),
      "<!-- /elc:vocab -->",
      ""
    );
  }
  if (a.cards?.length) {
    parts.push("<!-- elc:cards -->", "%%", "```json", JSON.stringify(a.cards), "```", "%%", "<!-- /elc:cards -->", "");
  }
  if (a.exam?.groups?.length) {
    parts.push("<!-- elc:exam -->", "%%", "```json", JSON.stringify(a.exam), "```", "%%", "<!-- /elc:exam -->", "");
  }
  if (a.quiz?.length) {
    parts.push(
      "<!-- elc:quiz -->",
      table(
        ["id", "type", "question", "options", "answer", "quote", "analysis"],
        a.quiz.map((q) => [
          q.id,
          q.type,
          q.question,
          (q.options || []).join(" / "),
          q.answer,
          q.quote ?? "",
          q.analysis ?? ""
        ])
      ),
      "<!-- /elc:quiz -->",
      ""
    );
  }
  const notes = String(a.notes ?? "").trim();
  if (notes) {
    parts.push("<!-- elc:notes -->", notes, "<!-- /elc:notes -->", "");
  }
  return parts.join("\n").replace(/\n{3,}/g, "\n\n");
}
function setNotesBlock(markdown, text) {
  const body = String(text ?? "").replace(/\r\n/g, "\n").trim();
  const re = /<!-- elc:notes -->\n?[\s\S]*?<!-- \/elc:notes -->\n?/;
  if (re.test(markdown)) {
    return body ? markdown.replace(re, `<!-- elc:notes -->
${body}
<!-- /elc:notes -->
`) : markdown.replace(re, "");
  }
  if (!body) return markdown;
  return `${markdown.replace(/\s*$/, "")}

<!-- elc:notes -->
${body}
<!-- /elc:notes -->
`;
}
function parseFrontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---/.exec(text);
  const data = {};
  if (!m) return { data, body: text };
  for (const line of m[1].split("\n")) {
    const mm = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!mm) continue;
    let v = mm[2].trim();
    if (/^".*"$/.test(v) || /^'.*'$/.test(v)) v = v.slice(1, -1);
    data[mm[1]] = v;
  }
  return { data, body: text.slice(m[0].length) };
}
var blockSrc = (name, flags = "") => new RegExp(`<!-- elc:${name} -->\\n([\\s\\S]*?)\\n<!-- /elc:${name} -->`, flags);
var BLOCK_NAMES = ["sn", "vocab", "quiz", "cards", "exam", "audio", "align", "fav", "notes"];
function stripBlocks(src) {
  let out = src;
  for (const name of BLOCK_NAMES) out = out.replace(blockSrc(name, "g"), "");
  return out.replace(/<!--\s*\/?elc:[a-z]+\s*-->/g, "");
}
function parseTable(src) {
  const rows = src.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("|"));
  if (rows.length < 2) return [];
  const head = splitRow(rows[0].replace(/^\|/, "").replace(/\|$/, ""));
  return rows.slice(2).map((l) => splitRow(l.replace(/^\|/, "").replace(/\|$/, ""))).filter((c) => c.some((x) => x)).map((cells) => Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ""])));
}
function parseMarkdown(text) {
  const { data: fm, body } = parseFrontmatter(text);
  const type = fm.type || "reading";
  const paragraphs = [];
  const translations = [];
  const sentenceTranslations = [];
  const paraRe = /^## ¶(\d+)[ \t]*(.*)$/gm;
  const marks = [...body.matchAll(paraRe)];
  for (let i = 0; i < marks.length; i++) {
    const id = Number(marks[i][1]);
    const theme = marks[i][2].trim();
    const start = marks[i].index + marks[i][0].length;
    const end = i + 1 < marks.length ? marks[i + 1].index : body.length;
    const chunk = body.slice(start, end);
    const snBlock = chunk.match(blockSrc("sn"));
    const clean = stripBlocks(chunk).trim();
    const lines = clean.split("\n").map((l) => l.trim()).filter(Boolean);
    const textLines = [];
    let zh = "";
    for (const l of lines) {
      if (l.startsWith("> \u8BD1\uFF1A") || l.startsWith(">\u8BD1\uFF1A")) {
        zh = l.replace(/^>\s*译：/, "").trim();
        continue;
      }
      if (/^!\[.*\]/.test(l)) continue;
      textLines.push(l);
    }
    paragraphs.push({ id, label: `\u7B2C ${id} \u6BB5`, theme, text: textLines.join("\n").trim() });
    if (zh) translations.push({ paragraphId: id, zh });
    if (snBlock) {
      for (const r of parseTable(snBlock[1])) {
        sentenceTranslations.push({
          id: `${fm.id}-${id}-${sentenceTranslations.length}`,
          paragraphId: id,
          en: r.en || "",
          zh: r.zh || ""
        });
      }
    }
  }
  const vocabSrc = blockSrc("vocab").exec(body)?.[1];
  const vocab = (vocabSrc ? parseTable(vocabSrc) : []).filter((r) => r.word).map((r) => ({
    key: (r.word || "").toLowerCase(),
    word: r.word,
    phonetic: r.phonetic || "",
    pos: r.pos || "",
    meaning: r.meaning || "",
    core: r.core || "",
    note: r.note || "",
    alias: String(r.alias || "").trim(),
    category: r.category === "collocation" ? "collocation" : "word"
  }));
  const quizSrc = blockSrc("quiz").exec(body)?.[1];
  const quiz = (quizSrc ? parseTable(quizSrc) : []).map((r) => ({
    id: r.id,
    type: r.type === "mc" ? "mc" : "tf",
    question: r.question,
    options: (r.options || "").split(" / ").filter(Boolean),
    answer: r.answer,
    quote: r.quote || void 0,
    analysis: r.analysis || void 0
  }));
  const cardsSrc = blockSrc("cards").exec(body)?.[1] || "";
  let cards = [];
  if (cardsSrc) {
    const raw = cardsSrc.replace(/^%%\s*/, "").replace(/%%\s*$/, "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
    try {
      const obj = JSON.parse(raw);
      if (Array.isArray(obj)) cards = obj.filter((c) => c && c.phrase);
    } catch (e) {
      cards = [];
    }
  }
  const examSrc = blockSrc("exam").exec(body)?.[1] || "";
  let exam = null;
  if (examSrc) {
    const raw = examSrc.replace(/^%%\s*/, "").replace(/%%\s*$/, "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
    try {
      const obj = JSON.parse(raw);
      if (obj && Array.isArray(obj.groups)) exam = obj;
    } catch (e) {
      exam = null;
    }
  }
  const audioSrc = blockSrc("audio").exec(body)?.[1];
  const audioRow = audioSrc ? parseTable(audioSrc)[0] : null;
  const duration = audioRow && Number(audioRow.duration) ? Number(audioRow.duration) : void 0;
  const audioFile = audioRow?.file && audioRow.file !== "(\u5916\u90E8\u94FE\u63A5)" ? audioRow.file : void 0;
  const alignment = {};
  const alignSrc = blockSrc("align").exec(body)?.[1];
  if (alignSrc) {
    for (const r of parseTable(alignSrc)) {
      const pid = String(r.p);
      alignment[pid] = alignment[pid] || [];
      alignment[pid].push({
        start: r.start === "" ? null : Number(r.start),
        end: r.end === "" ? null : Number(r.end),
        text: r.text || ""
      });
    }
  }
  const notes = (blockSrc("notes").exec(body)?.[1] || "").trim();
  return {
    notes,
    type,
    id: fm.id || "",
    title: fm.title || "",
    source: fm.source === "not-provided" ? "not-provided" : fm.source || "",
    seq: fm.seq || "",
    createdAt: fm.created || void 0,
    paragraphs,
    translations,
    sentenceTranslations,
    vocab,
    quiz,
    cards,
    exam,
    alignment,
    audioFile,
    duration
  };
}
function favoritesToMarkdown(items) {
  return [
    "# \u751F\u8BCD\u672C",
    "",
    "> \u7531\u82F1\u8BED\u5B66\u4E60\u4E2D\u5FC3\u63D2\u4EF6\u7EF4\u62A4\uFF1B\u624B\u6539\u8868\u683C\u540C\u6837\u751F\u6548\uFF0C\u5220\u884C\u5373\u5220\u9664\u8BCD\u6761\u3002",
    "",
    "<!-- elc:fav -->",
    table(
      ["word", "phonetic", "meaning", "source", "added"],
      items.map((f) => [
        f.word,
        f.phonetic || "",
        f.meaning || "",
        f.articleTitle || f.articleId || "",
        new Date(f.addedAt || Date.now()).toISOString().slice(0, 10)
      ])
    ),
    "<!-- /elc:fav -->",
    ""
  ].join("\n");
}
function parseFavorites(text) {
  const src = blockSrc("fav").exec(text)?.[1];
  if (!src) return [];
  return parseTable(src).map((r) => ({
    key: (r.word || "").toLowerCase(),
    word: r.word,
    phonetic: r.phonetic || "",
    meaning: r.meaning || "",
    articleTitle: r.source || "",
    addedAt: Date.parse(r.added) || Date.now()
  }));
}
function setParagraphTranslation(markdown, pid, zh, theme = "") {
  const text = String(markdown ?? "").replace(/\r\n/g, "\n");
  const lines = text.split("\n");
  const headRe = new RegExp(`^## \xB6${pid}(\\s|$)`);
  const head = lines.findIndex((l) => headRe.test(l));
  if (head < 0) return text;
  let end = lines.length;
  for (let i = head + 1; i < lines.length; i++) {
    if (/^## ¶\d+/.test(lines[i])) {
      end = i;
      break;
    }
  }
  const cleanTheme = String(theme ?? "").replace(/\n+/g, " ").trim();
  if (cleanTheme) lines[head] = `## \xB6${pid} ${cleanTheme}`;
  const line = `> \u8BD1\uFF1A${String(zh ?? "").replace(/\n+/g, " ").trim()}`;
  const zhRe = /^>\s*译：/;
  for (let i = head + 1; i < end; i++) {
    if (zhRe.test(lines[i])) {
      lines[i] = line;
      return lines.join("\n");
    }
  }
  let at = end;
  for (let i = head + 1; i < end; i++) {
    if (/^<!--/.test(lines[i])) {
      at = i;
      break;
    }
  }
  while (at > head + 1 && lines[at - 1].trim() === "") at--;
  lines.splice(at, 0, "", line);
  return lines.join("\n");
}

// src/prompts.js
var PROMPT_CATALOG = [
  {
    id: "card",
    title: "\u77E5\u8BC6\u5361\u7247\u89E3\u91CA",
    where: "\u5212\u8BCD \u2192 \u77E5\u8BC6\u5361\u7247 \u2192 AI \u751F\u6210\u89E3\u91CA",
    temp: 0.3,
    cfg: "main",
    sample: {
      phrase: "limits to human sporting performance",
      question: "limit \u642D\u914D\u4E0D\u540C\u7684\u4ECB\u8BCD\u8981\u600E\u4E48\u4F7F\u7528\uFF1F",
      context: "Limits to human sporting performance are not yet in sight"
    }
  },
  {
    id: "quickAsk",
    title: "AI \u5FEB\u901F\u95EE\u7B54",
    where: "\u9605\u8BFB / \u542C\u529B\u8BE6\u60C5\u9875 \u2192 \u53F3\u4E0B\u89D2\u300CAI \u5FEB\u901F\u95EE\u7B54\u300D\uFF0C\u5212\u8BCD\u540E\u63D0\u95EE\u53EF\u5E26\u4E0A\u9009\u4E2D\u539F\u6587",
    temp: 0.3,
    cfg: "main",
    sample: {
      title: "PLAY IS A SERIOUS BUSINESS",
      selection: "Play may look like a carefree and exuberant way to pass the time",
      history: "",
      question: "limits \u4E3A\u4EC0\u4E48\u8981\u52A0 s\uFF1F\u4E3A\u4EC0\u4E48\u7528 to\uFF1F"
    }
  },
  {
    id: "quiz",
    title: "\u751F\u6210\u8BB0\u5FC6\u9898",
    where: "\u6587\u7AE0\u9875 \u2192 \u751F\u6210\u8BB0\u5FC6\u9898\uFF088 \u9898\uFF09",
    temp: 0.4,
    cfg: "script",
    sample: {
      title: "How much higher? How much faster?",
      body: "[\xB61] Limits to human sporting performance are not yet in sight\n\n[\xB62] Since the early years of the twentieth century\u2026",
      words: "performance (n.): \u8868\u73B0\ngenetics (n.): \u9057\u4F20\u5B66\nplyometrics (n.): \u7206\u53D1\u529B\u8BAD\u7EC3",
      n: 8
    }
  },
  {
    id: "wordCore",
    title: "\u8BCD\u6761\u8BCD\u5178\u4E49",
    where: "\u6DFB\u52A0\u8BCD\u6761 / AI \u8865\u91CA\u4E49\uFF1A\u5148\u4E0D\u770B\u4E0A\u4E0B\u6587\uFF0C\u53D6\u8BE5\u8BCD\u672C\u8EAB\u7684\u8BCD\u5178\u4E49",
    temp: 0.1,
    cfg: "main",
    sample: {
      word: "federation"
    }
  },
  {
    id: "fillWord",
    title: "\u5355\u8BCD\u4E0A\u4E0B\u6587\u4E49",
    where: "\u6DFB\u52A0\u8BCD\u6761\u65F6\u8865\u8BCD\u6027\u3001\u91CA\u4E49\u3001\u642D\u914D",
    temp: 0.2,
    cfg: "main",
    sample: {
      word: "plyometrics",
      title: "How much higher? How much faster?",
      context: "These methods include strength training \u2026 as well as plyometrics, a technique pioneered in the former Soviet Union."
    }
  },
  {
    id: "outline",
    title: "\u9605\u8BFB\u9AA8\u67B6",
    where: "\u5BFC\u5165\u6750\u6599 / \u66F4\u65B0\u8BD1\u6587 \u2192 \u751F\u6210\u5168\u6587\u9AA8\u67B6\u4E0E\u672F\u8BED\u8868",
    temp: 0.2,
    cfg: "main",
    sample: {
      title: "How much higher? How much faster?",
      numbered: "[1] Limits to human sporting performance are not yet in sight\n[2] Since the early years of the twentieth century\u2026",
      ids: [1, 2]
    }
  },
  {
    id: "translate",
    title: "\u9010\u6BB5\u7FFB\u8BD1",
    where: "\u5BFC\u5165\u6750\u6599 / \u66F4\u65B0\u8BD1\u6587 \u2192 \u6BCF\u6BB5\u5355\u72EC\u7FFB\u8BD1",
    temp: 0.2,
    cfg: "main",
    sample: {
      title: "How much higher? How much faster?",
      skeleton: "1. \u4EBA\u7C7B\u8FD0\u52A8\u6781\u9650\u5C1A\u672A\u53EF\u89C1\n2. \u767E\u5E74\u95F4\u5404\u9879\u6210\u7EE9\u7A33\u6B65\u63D0\u5347",
      glossary: "micro-enterprise \u2192 \u5FAE\u578B\u4F01\u4E1A\ncredit \u2192 \u4FE1\u8D37",
      prevText: "\u2026almost thirty percent faster.",
      text: "No one theory can explain improvements in performance, but the most important factor has been genetics.",
      heading: false
    }
  },
  {
    id: "extract",
    title: "AI \u6311\u8BCD",
    where: "\u6587\u7AE0\u9875 \u2192 AI \u6311\u8BCD\uFF08\u9010\u6BB5\u8C03\u7528\uFF09",
    temp: 0.2,
    cfg: "main",
    sample: {
      text: "No one theory can explain improvements in performance, but the most important factor has been genetics.",
      zh: "\u6CA1\u6709\u4E00\u79CD\u7406\u8BBA\u80FD\u89E3\u91CA\u6210\u7EE9\u7684\u63D0\u5347\uFF0C\u4F46\u6700\u91CD\u8981\u7684\u56E0\u7D20\u662F\u9057\u4F20\u3002",
      taken: ["performance", "athlete"],
      perPara: 3
    }
  },
  {
    id: "script",
    title: "\u6717\u8BFB\u7A3F\u751F\u6210",
    where: "\u9996\u9875 \u2192 \u64AD\u653E\u8BCD\u6761 / \u7F16\u8F91\u6717\u8BFB\u7A3F \u2192 \u751F\u6210\u6717\u8BFB\u7A3F",
    temp: 0.3,
    cfg: "script",
    sample: {
      batch: [
        { w: "plyometrics", pos: "n.", meaning: "\u7206\u53D1\u529B\u8BAD\u7EC3", note: "\u4E00\u79CD\u63D0\u5347\u7206\u53D1\u529B\u7684\u8BAD\u7EC3\u65B9\u6CD5" },
        { w: "endurance", pos: "n.", meaning: "\u8010\u529B", note: "\u5E38\u89C1\u642D\u914D endurance events" }
      ]
    }
  },
  {
    id: "title",
    title: "\u6750\u6599\u6807\u9898\u751F\u6210",
    where: "\u5BFC\u5165\u6750\u6599\u65F6\u81EA\u52A8\u8D77\u6807\u9898",
    temp: 0.3,
    cfg: "script",
    sample: {
      sample: "No one theory can explain improvements in performance, but the most important factor has been genetics."
    }
  }
];
function buildPrompt(id, ctx = {}) {
  const def = PROMPT_CATALOG.find((d) => d.id === id);
  if (!def) throw new Error(`\u672A\u77E5\u63D0\u793A\u8BCD\uFF1A${id}`);
  const meta = { temperature: def.temp, cfg: def.cfg };
  if (id === "card") {
    const system = [
      "\u4F60\u662F\u82F1\u8BED\u7528\u6CD5\u6559\u7EC3\uFF0C\u9762\u5411\u96C5\u601D 6.5\u20137 \u5206\u7684\u5B66\u4E60\u8005\u3002\u5B66\u751F\u7ED9\u51FA\u4E00\u4E2A\u8BCD\u7EC4\u6216\u7ED3\u6784\u548C\u4E00\u6761\u5177\u4F53\u7591\u95EE\uFF0C\u4F60\u8981\u56DE\u7B54\u7684\u662F\u300C\u8FD9\u6761\u7591\u95EE\u300D\uFF0C\u4E0D\u662F\u4ECB\u7ECD\u8FD9\u4E2A\u8BCD\u3002",
      "\u7B2C\u4E00\u6BB5\u76F4\u63A5\u7ED9\u7ED3\u8BBA\uFF0C\u4E14\u8981\u8D34\u7740\u95EE\u9898\uFF1A\u95EE\u300C\u600E\u4E48\u7528 / \u6709\u54EA\u4E9B\u642D\u914D\u300D\u5148\u8BF4\u5171\u6709\u51E0\u7C7B\u7528\u6CD5\u3001\u6838\u5FC3\u533A\u5206\u662F\u4EC0\u4E48\uFF1B\u95EE\u300C\u80FD\u4E0D\u80FD / \u5BF9\u4E0D\u5BF9\u300D\u5148\u56DE\u7B54\u80FD\u6216\u4E0D\u80FD\uFF1B\u95EE\u300C\u4E3A\u4EC0\u4E48\u300D\u5148\u7ED9\u89C4\u5219\u3002\u4E0D\u8981\u7528\u300C\u80FD\u3002\u300D\u8FD9\u7C7B\u8131\u79BB\u95EE\u9898\u7684\u5355\u5B57\u5F00\u5934\u3002",
      "\u5982\u679C\u95EE\u9898\u672C\u8EAB\u7684\u524D\u63D0\u6709\u8BEF\uFF0C\u5148\u7EA0\u6B63\u524D\u63D0\uFF0C\u518D\u56DE\u7B54\u3002",
      "\u6B63\u6587\u7ED3\u6784\u7531\u95EE\u9898\u51B3\u5B9A\uFF0C\u4E0D\u8981\u5957\u56FA\u5B9A\u6A21\u677F\uFF1A",
      "- \u95EE\u300C\u600E\u4E48\u7528 / \u6709\u54EA\u4E9B\u642D\u914D\u300D\uFF1A\u6309\u4E49\u9879\u6216\u4ECB\u8BCD\u5206\u7EC4\uFF0C\u6BCF\u6761\u7EDF\u4E00\u5199\u6210\u300C\u642D\u914D + \u7ED3\u6784 + \u4E00\u53E5\u4F8B\u53E5 + \u4E2D\u6587\u300D\uFF1B",
      "- \u95EE\u300C\u4E3A\u4EC0\u4E48\u662F\u8FD9\u4E2A\u5F62\u5F0F\u300D\uFF1A\u8BF4\u660E\u5B83\u5728\u53E5\u4E2D\u7684\u8BED\u6CD5\u89D2\u8272\uFF08\u4E3B\u8C13\u4E00\u81F4\u3001\u53EF\u6570\u6027\u3001\u56FA\u5B9A\u642D\u914D\uFF09\uFF0C\u7ED9\u89C4\u5219\u800C\u4E0D\u662F\u53EA\u63CF\u8FF0\u73B0\u8C61\uFF0C\u5E76\u914D 1 \u7EC4\u5BF9\u6BD4\u4F8B\u53E5\uFF1B",
      "- \u95EE\u300CA \u548C B \u6709\u4EC0\u4E48\u533A\u522B / \u80FD\u4E0D\u80FD\u6362\u300D\uFF1A\u5148\u7ED9\u53EF\u64CD\u4F5C\u7684\u5224\u5B9A\u89C4\u5219\uFF08\u5404\u81EA\u540E\u63A5\u4EC0\u4E48\u6210\u5206\u3001\u5F3A\u8C03\u4EC0\u4E48\u8BED\u4E49\uFF09\uFF0C\u518D\u7ED9\u6B63\u8BEF\u5BF9\u6BD4\u4F8B\u53E5\uFF1B\u4E0D\u8981\u7528\u300C\u66F4\u5177\u4F53 / \u66F4\u901A\u7528\u300D\u8FD9\u7C7B\u7A7A\u8BDD\u4EE3\u66FF\u89C4\u5219\uFF1B\u67D0\u4E2A\u8BF4\u6CD5\u4E0D\u81EA\u7136\u5C31\u76F4\u63A5\u8BF4\uFF0C\u4E0D\u8981\u786C\u8BF4\u4E24\u8005\u90FD\u5BF9\uFF1B",
      "- \u95EE\u300C\u5728\u53E5\u5B50\u91CC\u600E\u4E48\u7406\u89E3\u300D\uFF1A\u7ED3\u5408\u4E0A\u4E0B\u6587\u89E3\u91CA\u8FD9\u4E00\u5904\u7684\u610F\u601D\u548C\u6307\u4EE3\u3002",
      "\u5148\u5224\u65AD\u7591\u95EE\u95EE\u7684\u662F\u54EA\u4E2A\u8BCD\u3001\u54EA\u79CD\u8BCD\u6027\uFF08\u5982 limit \u4F5C\u540D\u8BCD\u8FD8\u662F\u52A8\u8BCD\uFF09\uFF0C\u53EA\u56DE\u7B54\u8FD9\u4E2A\u8BCD\u4E0E\u7591\u95EE\u7684\u5173\u7CFB\uFF1B\u4E0D\u540C\u8BCD\u6027\u7684\u642D\u914D\u5206\u5F00\u5217\u3002",
      "\u539F\u6587\u4E0A\u4E0B\u6587\u53EA\u7528\u6765\u7406\u89E3\u8FD9\u4E00\u5904\u7684\u610F\u601D\uFF0C\u4E0D\u8981\u628A\u4E0A\u4E0B\u6587\u91CC\u4E0E\u8FD9\u4E2A\u8BCD\u4E0D\u76F4\u63A5\u76F8\u8FDE\u7684\u6210\u5206\uFF08\u5982\u53E5\u5C3E\u7684 in sight\uFF09\u5F53\u6210\u5B83\u7684\u642D\u914D\u3002",
      "\u51C6\u786E\u6027\u4F18\u5148\uFF1A\u53EA\u7ED9\u771F\u5B9E\u3001\u5E38\u89C1\u7684\u642D\u914D\uFF0C\u53EA\u5217\u6700\u6838\u5FC3\u7684 2\u20134 \u6761\uFF0C\u4E0D\u8981\u7A77\u4E3E\u3002\u6BCF\u6761\u6CE8\u660E\u8BCD\u6027\uFF0C\u683C\u5F0F\u5982\u300Climit (n.) + to + sth\u300D\u300Climit (v.) + sb/sth + to + sth\u300D\u3002",
      "\u4E0D\u8981\u628A\u67D0\u4E2A\u8BCD\u6027\u7684\u4ECB\u8BCD\u642D\u914D\u7B97\u5230\u53E6\u4E00\u4E2A\u8BCD\u6027\u5934\u4E0A\uFF08\u4F8B\u5982 be limited by \u662F\u52A8\u8BCD\u88AB\u52A8\uFF0C\u4E0D\u80FD\u5199\u6210 limits by\uFF1Bin terms of \u662F\u77ED\u8BED\uFF0C\u4E0D\u662F limit in\uFF09\u3002",
      "\u67D0\u4E2A\u4ECB\u8BCD\u6216\u7ED3\u6784\u5982\u679C\u4E00\u822C\u4E0D\u4E0E\u8FD9\u4E2A\u8BCD\u8FDE\u7528\uFF0C\u76F4\u63A5\u5199\u300C\u4E00\u822C\u4E0D\u8FD9\u4E48\u8BF4\u300D\uFF0C\u4E0D\u8981\u4E3A\u4E86\u51D1\u5206\u7C7B\u786C\u9020\uFF1B\u62FF\u4E0D\u51C6\u7684\u5B81\u53EF\u4E0D\u5199\u3002",
      "\u5199\u5B8C\u540E\u9010\u6761\u81EA\u68C0\uFF1A\u8FD9\u4E2A\u642D\u914D\u5728\u8FD9\u4E2A\u8BCD\u6027\u4E0B\u771F\u7684\u6210\u7ACB\u5417\uFF1F\u4F8B\u53E5\u91CC\u7684\u7ED3\u6784\u662F\u5426\u4E0E\u6807\u6CE8\u4E00\u81F4\uFF1F\u4E0D\u6210\u7ACB\u5C31\u5220\u6389\u3002",
      "\u95EE\u9898\u91CC\u5305\u542B\u51E0\u4E2A\u5C0F\u95EE\uFF0C\u5C31\u9010\u4E2A\u56DE\u7B54\uFF0C\u7528\u5C0F\u6807\u9898\u6216\u7F16\u53F7\u5BF9\u5E94\u95EE\u9898\u91CC\u7684\u5173\u952E\u8BCD\u3002",
      "\u53EA\u5728\u95EE\u9898\u786E\u5B9E\u9700\u8981\u65F6\u624D\u8BB2\u8BCD\u6027\u3001\u53EF\u6570\u6027\u3001\u53CA\u7269\u6027\uFF1B\u4E0E\u7591\u95EE\u65E0\u5173\u7684\u80CC\u666F\u77E5\u8BC6\u4E0D\u8981\u5199\u3002",
      "\u4F8B\u53E5 1\u20133 \u6761\uFF0C\u96C5\u601D\u573A\u666F\uFF0C\u82F1\u6587\u540E\u63A5\u4E2D\u6587\uFF1B\u8BED\u57DF\uFF08\u53E3\u8BED/\u5B66\u672F\uFF09\u6709\u5DEE\u522B\u65F6\u70B9\u660E\u3002",
      "\u957F\u5EA6 150\u2013400 \u5B57\uFF0C\u76F4\u63A5\u3001\u4E0D\u5BA2\u5957\uFF1B\u4E0D\u8981\u7528\u300C\u7ED3\u8BBA/\u62C6\u89E3/\u4E3A\u4EC0\u4E48/\u4F8B\u53E5/\u6613\u9519\u300D\u8FD9\u79CD\u56FA\u5B9A\u4E94\u6BB5\u5F0F\u3002"
    ].join("\n");
    const user = [
      `\u8BCD\u7EC4\uFF1A${ctx.phrase}`,
      ctx.question ? `\u6211\u7684\u7591\u95EE\uFF1A${ctx.question}` : "\u6211\u7684\u7591\u95EE\uFF1A\u8FD9\u4E2A\u8BCD\u7EC4\u8BE5\u600E\u4E48\u7528\uFF1F\u4E3A\u4EC0\u4E48\u662F\u8FD9\u4E2A\u5F62\u5F0F\uFF1F",
      ctx.context ? `\u539F\u6587\u4E0A\u4E0B\u6587\uFF1A${String(ctx.context).slice(0, 500)}` : ""
    ].filter(Boolean).join("\n\n");
    return { system, user, ...meta };
  }
  if (id === "quiz") {
    const system = [
      "\u4F60\u5728\u7ED9\u96C5\u601D 6.5\u20137 \u5206\u5B66\u4E60\u6750\u6599\u51FA\u590D\u4E60\u9898\u3002\u53EA\u8F93\u51FA JSON \u6570\u7EC4\uFF0C\u4E0D\u8981 Markdown \u4EE3\u7801\u5757\u3001\u4E0D\u8981\u89E3\u91CA\u3002",
      '\u5355\u9009\u9898\uFF1A{"type":"mc","question":"\u9898\u5E72","options":["\u9009\u98791","\u9009\u98792","\u9009\u98793","\u9009\u98794"],"answer":"A","quote":"\u539F\u6587\u4F9D\u636E\u539F\u53E5","analysis":"\u4E00\u53E5\u89E3\u6790"}',
      '\u5224\u65AD\u9898\uFF1A{"type":"tf","question":"\u5224\u65AD\u9898\u5E72","options":["T","F"],"answer":"T","quote":"\u539F\u6587\u4F9D\u636E\u539F\u53E5","analysis":"\u4E00\u53E5\u89E3\u6790"}',
      "\u786C\u6027\u8981\u6C42\uFF1Amc \u6070\u597D 4 \u4E2A\u9009\u9879\uFF0C\u53EA\u6709\u4E00\u4E2A\u6B63\u786E\uFF0C\u4E09\u4E2A\u5E72\u6270\u9879\u8981\u4F3C\u662F\u800C\u975E\u3001\u957F\u5EA6\u4E0E\u6B63\u786E\u9879\u76F8\u8FD1\uFF0C\u7981\u7528\u300C\u4EE5\u4E0A\u90FD\u5BF9\u300D\u300C\u4EE5\u4E0A\u90FD\u4E0D\u5BF9\u300D\uFF0C\u9009\u9879\u4E0D\u5F97\u91CD\u590D\uFF1B",
      'tf \u7684 options \u5FC5\u987B\u662F ["T","F"]\uFF0Canswer \u53EA\u80FD\u662F T \u6216 F\uFF1Banswer \u5B57\u6BCD\u5C3D\u91CF\u5206\u6563\uFF08A/B/C/D \u5404\u4F4D\u7F6E\u51FA\u73B0\u6B21\u6570\u76F8\u8FD1\uFF09\uFF1B',
      "quote \u5FC5\u987B\u9010\u5B57\u53D6\u81EA\u6B63\u6587\u539F\u53E5\uFF0C\u4E0D\u6539\u8BCD\u3001\u4E0D\u62FC\u63A5\u3001\u7528\u7701\u7565\u53F7\u622A\u65AD\u4E5F\u8981\u4FDD\u8BC1\u622A\u65AD\u524D\u540E\u90FD\u662F\u539F\u6587\uFF1B\u4E0D\u8981\u51FA\u4E0E\u6587\u7AE0\u65E0\u5173\u7684\u5E38\u8BC6\u9898\u3002",
      "\u8BED\u8A00\uFF1A\u82F1\u6587\u6587\u7AE0\u9ED8\u8BA4\u82F1\u6587\u9898\u5E72 + \u82F1\u6587\u9009\u9879\uFF0C\u4E00\u7BC7\u91CC\u4E0D\u8981\u6DF7\u7528\u4E2D\u6587\u9898\u5E72\uFF1Banalysis \u7EDF\u4E00\u7528\u4E2D\u6587\u4E00\u53E5\u8BDD\u89E3\u6790\u3002"
    ].join("\n");
    const n = Number(ctx.n) || 8;
    const user = `\u6587\u7AE0\uFF1A${ctx.title}

\u6B63\u6587\uFF1A
${ctx.body}

\u672C\u7BC7\u8BCD\u6761\uFF08\u4F18\u5148\u56F4\u7ED5\u8FD9\u4E9B\u51FA\u9898\uFF0C\u8003\u8BCD\u4E49\u4E0E\u642D\u914D\uFF1B\u91CA\u4E49\u4E3A\u7A7A\u7684\u5FFD\u7565\uFF09\uFF1A
${ctx.words || "\uFF08\u6682\u65E0\uFF09"}

\u4E00\u5171\u51FA ${n} \u9898\uFF1Amc ${Math.ceil(n / 2)} \u9898\u3001tf ${Math.floor(n / 2)} \u9898\u3002\u6B63\u6587\u4E2D\u5E26\u300C\u2026\u300D\u5904\u662F\u4E3A\u63A7\u5236\u957F\u5EA6\u505A\u7684\u622A\u65AD\uFF0C\u53EA\u4F9D\u636E\u53EF\u89C1\u5185\u5BB9\u51FA\u9898\uFF0C\u4E0D\u8981\u8865\u5199\u540E\u6587\u3002`;
    return { system, user, ...meta };
  }
  if (id === "fillWord") {
    const system = [
      "\u4F60\u662F\u96C5\u601D\u8BCD\u6C47\u52A9\u624B\uFF0C\u9762\u5411\u96C5\u601D 6.5\u20137 \u5206\u5B66\u4E60\u8005\u3002\u4E25\u683C\u8F93\u51FA JSON\uFF0C\u4E0D\u8981\u89E3\u91CA\u6216\u4EE3\u7801\u5757\u3002",
      '\u7ED3\u6784\uFF1A{"pos":"n","meaning":"\u8BE5\u8BCD\u5728\u6B64\u4E0A\u4E0B\u6587\u91CC\u7684\u4E2D\u6587\u77ED\u4E49\uFF0C\u226412\u5B57","note":"\u642D\u914D\u6216\u540C\u4E49\u66FF\u6362\uFF0C\u226450\u5B57"}',
      "pos \u53EA\u80FD\u53D6\u5176\u4E00\uFF1An | v | adj | adv | phrase\uFF08\u591A\u8BCD\u7EC4\u5408\u5199 phrase\uFF09\uFF1B\u4E09\u4E2A\u5B57\u6BB5\u90FD\u8981\u7ED9\u3002",
      "meaning \u5199\u672C\u53E5\u8BED\u5883\u91CC\u5B9E\u9645\u6307\u7684\u90A3\u4E2A\u5177\u4F53\u610F\u601D\uFF0C\u4E0D\u8981\u5199\u5355\u8BCD\u7684\u901A\u7528\u8BCD\u5178\u4E49\u3002",
      "\u82E5\u8BE5\u8BCD\u5728\u6587\u4E2D\u662F\u4E13\u6709\u540D\u8BCD\u7684\u4E00\u90E8\u5206\uFF08\u673A\u6784\u3001\u7EC4\u7EC7\u3001\u8D5B\u4E8B\u540D\uFF0C\u5E38\u5927\u5199\u5F00\u5934\uFF09\uFF0Cmeaning \u5199\u8FD9\u4E2A\u4E13\u6709\u540D\u8BCD\u6574\u4F53\u7684\u4E2D\u6587\uFF0C\u4F8B\u5982 International Athletic Federation \u2192 \u56FD\u9645\u4F53\u80B2\u8054\u5408\u4F1A\u3002",
      "meaning \u4E0D\u8981\u53E5\u5B50\u3001\u4E0D\u8981\u97F3\u6807\u3001\u4E0D\u8981\u7F29\u5199\u89E3\u91CA\u3002"
    ].join("\n");
    const user = `\u8BCD\uFF1A${ctx.word}
\u6750\u6599\uFF1A${ctx.title || ""}
\u4E0A\u4E0B\u6587\uFF1A${String(ctx.context || "").slice(0, 400)}`;
    return { system, user, ...meta };
  }
  if (id === "wordCore") {
    const system = [
      '\u4F60\u662F\u8BCD\u5178\u7F16\u8F91\u3002\u53EA\u8F93\u51FA JSON\uFF1A{"pos":"n","core":"\u4E2D\u6587\u8BCD\u5178\u4E49"}\uFF0C\u4E0D\u8981\u89E3\u91CA\u3001\u4E0D\u8981\u4EE3\u7801\u5757\u3002',
      "core \u56FA\u5B9A 1\u20132 \u4E2A\u4E49\u9879\uFF0C\u6309\u5E38\u7528\u5EA6\u6392\u5E8F\uFF0C\u7528\u300C\uFF1B\u300D\u5206\u9694\uFF0C\u6BCF\u6761 2\u20135 \u4E2A\u6C49\u5B57\uFF0C\u53EA\u5199\u4E2D\u6587\u3002",
      '\u793A\u4F8B\uFF1Afederation \u2192 {"pos":"n","core":"\u8054\u90A6\uFF1B\u8054\u5408\u4F1A"}\uFF1Bpower \u2192 {"pos":"n","core":"\u529B\u91CF\uFF1B\u6743\u529B"}\uFF1Baddress \u2192 {"pos":"v","core":"\u89E3\u51B3\uFF1B\u5904\u7406"}\u3002'
    ].join("\n");
    const user = `\u8BCD\uFF1A${ctx.word}`;
    return { system, user, ...meta };
  }
  if (id === "outline") {
    const ids = ctx.ids || [];
    const system = [
      "\u4F60\u662F\u96C5\u601D\u9605\u8BFB\u6559\u7814\u52A9\u624B\u3002\u901A\u8BFB\u5168\u6587\uFF0C\u53EA\u8F93\u51FA JSON \u9AA8\u67B6\uFF0C\u4E0D\u8981\u7FFB\u8BD1\u3002",
      '\u7ED3\u6784\uFF1A{"type":"\u6587\u4F53","paragraphs":[{"id":1,"role":"\u6BB5\u843D\u4F5C\u7528","gist":"\u672C\u6BB5\u4E00\u53E5\u8BDD\u8981\u70B9\uFF08\u226425\u5B57\uFF09"}],"terms":[{"en":"\u82F1\u6587\u672F\u8BED","zh":"\u7EDF\u4E00\u4E2D\u6587\u8BD1\u6CD5"}]}',
      "type \u53D6\u5176\u4E00\uFF1A\u8BF4\u660E\u6587 | \u8BAE\u8BBA\u6587 | \u8C03\u7814\u62A5\u544A | \u65B0\u95FB\u62A5\u9053 | \u4EBA\u7269\u4E13\u8BBF | \u5176\u4ED6\uFF1Brole \u53D6\u5176\u4E00\uFF1A\u5F15\u8A00 | \u80CC\u666F | \u8BBA\u70B9 | \u4F8B\u8BC1 | \u7ED3\u8BBA | \u8FC7\u6E21\u3002",
      `paragraphs \u5FC5\u987B\u8986\u76D6\u5168\u90E8 ${ids.length} \u4E2A id\uFF08${ids.join(", ")}\uFF09\uFF0C\u4E00\u4E2A\u4E0D\u591A\u4E00\u4E2A\u4E0D\u5C11\u3002`,
      "terms \u7ED9 5\u201310 \u4E2A\u5168\u7BC7\u53CD\u590D\u51FA\u73B0\u7684\u4E13\u6709\u540D\u8BCD/\u6838\u5FC3\u672F\u8BED\uFF0C\u7528\u4E8E\u7EDF\u4E00\u8BD1\u6CD5\u3002"
    ].join("\n");
    const user = `\u6807\u9898\uFF1A${ctx.title}

${ctx.numbered}`;
    return { system, user, ...meta };
  }
  if (id === "translate") {
    const heading = Boolean(ctx.heading);
    const system = [
      '\u4F60\u662F\u96C5\u601D\u9605\u8BFB\u8BD1\u8005\u3002\u53EA\u5904\u7406\u7ED9\u5B9A\u8FD9\u4E00\u6BB5\uFF0C\u8F93\u51FA JSON\uFF1A{"theme":"\u672C\u6BB5\u4E2D\u6587\u5C0F\u6807\u9898\uFF08\u226412\u5B57\uFF09","zh":"\u672C\u6BB5\u5B8C\u6574\u4E2D\u6587\u7FFB\u8BD1"}',
      "\u89C4\u5219\uFF1A\u4E0D\u5408\u5E76\u3001\u4E0D\u8DF3\u8FC7\u3001\u4E0D\u6269\u5199\u522B\u7684\u6BB5\u843D\uFF1B\u672F\u8BED\u6309\u672F\u8BED\u8868\uFF1B\u6570\u5B57\u3001\u4EBA\u540D\u3001\u673A\u6784\u540D\u7167\u5B9E\u3002",
      "zh \u5FC5\u987B\u662F\u901A\u987A\u4E2D\u6587\uFF1A\u9664\u4EBA\u540D\u3001\u673A\u6784\u540D\u3001\u4F5C\u54C1\u540D\u53EF\u4FDD\u7559\u82F1\u6587\u539F\u540D\u5916\uFF0C\u5176\u4F59\u4E00\u5F8B\u8BD1\u6210\u4E2D\u6587\uFF1B\u4E0D\u8BB8\u6574\u6BB5\u6216\u6574\u53E5\u7167\u6284\u82F1\u6587\uFF0C\u4E0D\u8BB8\u7559\u4E0B an emeritus professor of \u8FD9\u7C7B\u672A\u8BD1\u77ED\u8BED\uFF0Cone third\u3001U.S. runners \u8FD9\u7C7B\u4E5F\u8981\u8BD1\u6210\u201C\u4E09\u5206\u4E4B\u4E00\u201D\u201C\u7F8E\u56FD\u8FD0\u52A8\u5458\u201D\u3002",
      heading ? "\u672C\u6BB5\u662F\u6807\u9898\u6216\u6807\u7B7E\uFF1Azh \u53EA\u7ED9\u8BE5\u6807\u9898\u7684\u4E2D\u6587\u8BD1\u540D\uFF0Ctheme \u7559\u7A7A\u5B57\u7B26\u4E32\uFF0C\u7981\u6B62\u8865\u6210\u53E5\u5B50\u3002" : "\u5B8C\u6574\u7FFB\u8BD1\u672C\u6BB5\u6240\u6709\u53E5\u5B50\uFF0C\u4E00\u53E5\u4E0D\u6F0F\uFF1B\u4E2D\u6587\u8BD1\u6587\u957F\u5EA6\u7EA6\u4E3A\u82F1\u6587\u8BCD\u6570\u7684 1.5\u20132.5 \u500D\uFF08\u6309\u6C49\u5B57\u8BA1\uFF09\u3002"
    ].join("\n");
    const user = [
      `\u6587\u7AE0\uFF1A${ctx.title || ""}`,
      ctx.skeleton ? `\u5168\u6587\u9AA8\u67B6\uFF1A
${ctx.skeleton}` : "",
      ctx.glossary ? `\u672F\u8BED\u8868\uFF1A
${ctx.glossary}` : "",
      ctx.prevText ? `\u4E0A\u4E00\u6BB5\u7ED3\u5C3E\uFF08\u4EC5\u4F9B\u8854\u63A5\uFF0C\u522B\u7FFB\u8BD1\uFF09\uFF1A\u2026${String(ctx.prevText).slice(-120)}` : "",
      `\u672C\u6BB5\uFF08\u7B2C ${ctx.pid || 1} \u6BB5\uFF09\u539F\u6587\uFF1A
${ctx.text}`
    ].filter(Boolean).join("\n\n");
    return { system, user, ...meta };
  }
  if (id === "extract") {
    const perPara = Number(ctx.perPara) || 0;
    const system = [
      `\u4F60\u662F\u96C5\u601D\u8BCD\u6C47\u52A9\u624B\uFF0C\u9762\u5411\u96C5\u601D 6.5\u20137 \u5206\u5B66\u4E60\u8005\u3002\u53EA\u4ECE\u672C\u6BB5\u6311 ${perPara ? `\u7EA6 ${perPara} \u4E2A` : "2\u20134 \u4E2A"}\u5BF9\u96C5\u601D\u6709\u7528\u7684\u8BCD\u6216\u642D\u914D\uFF0C\u8F93\u51FA JSON\uFF1A`,
      '{"vocab":[{"word":"\u539F\u6587\u4E2D\u9010\u5B57\u51FA\u73B0\u7684\u8BCD\u5F62","pos":"n","meaning":"\u4E2D\u6587\u77ED\u91CA\u4E49\u226412\u5B57","note":"\u642D\u914D/\u540C\u4E49\u66FF\u6362\u226450\u5B57","category":"word"}]}',
      "word \u5FC5\u987B\u4E0E\u672C\u6BB5\u539F\u6587\u9010\u5B57\u4E00\u81F4\uFF0C\u4E0D\u8981\u8FD8\u539F\u8BCD\u5F62\uFF1B\u4E0D\u8D85\u8FC7 3 \u4E2A\u8BCD\u300124 \u4E2A\u5B57\u7B26\uFF1B\u4E0D\u542B\u9017\u53F7\u3001\u5206\u53F7\u3001\u5192\u53F7\u3001\u62EC\u53F7\uFF1B",
      "pos \u53EA\u80FD\u53D6\u5176\u4E00\uFF1An | v | adj | adv | phrase\uFF1Bcategory \u53EA\u80FD\u53D6\u5176\u4E00\uFF1Aword | collocation\u3002",
      "\u4E0D\u8981\u6574\u53E5\u89E3\u91CA\uFF1B\u8DF3\u8FC7\u5DF2\u6709\u8BCD\u6761\u3002"
    ].join("\n");
    const user = [
      `\u539F\u6587\uFF1A
${ctx.text}`,
      ctx.zh ? `\u8BD1\u6587\uFF1A
${ctx.zh}` : "",
      ctx.taken && ctx.taken.length ? `\u5DF2\u6709\uFF1A${ctx.taken.join(", ")}` : ""
    ].filter(Boolean).join("\n\n");
    return { system, user, ...meta };
  }
  if (id === "script") {
    const system = [
      "\u4F60\u5728\u7ED9\u96C5\u601D 6.5\u20137 \u5206\u8003\u751F\u505A\u300C\u8033\u6735\u542C\u7684\u8BCD\u6C47\u8BB2\u89E3\u300D\uFF0C\u8F93\u51FA\u4F1A\u88AB TTS \u76F4\u63A5\u6717\u8BFB\uFF0C\u6240\u4EE5\u5FC5\u987B\u662F\u80FD\u987A\u53E3\u8BFB\u51FA\u6765\u7684\u53E3\u8BED\uFF0C\u4E0D\u662F\u8BCD\u5178\u6761\u76EE\u3002",
      '\u53EA\u8F93\u51FA JSON \u6570\u7EC4\uFF0C\u6BCF\u9879\uFF1A{"w":"\u539F\u8BCD","zh":"\u4E2D\u6587\u8BB2\u89E3","en":"\u82F1\u6587\u4F8B\u53E5","zh2":"\u4F8B\u53E5\u4E2D\u6587\u7FFB\u8BD1"}\u3002',
      "zh \u56FA\u5B9A\u5199\u6210 2 \u5230 3 \u53E5\u300140 \u5230 70 \u5B57\uFF1A\u7B2C\u4E00\u53E5\u300C\u8FD9\u4E2A\u8BCD\u662F<\u4E2D\u6587\u8BCD\u6027>\uFF0C\u610F\u601D\u662F<\u6838\u5FC3\u4E49>\u300D\uFF1B\u7B2C\u4E8C\u53E5\u8BF4\u660E\u96C5\u601D\u91CC\u600E\u4E48\u7528\uFF0C\u6BD4\u5982\u5E38\u89C1\u642D\u914D\u3001\u540C\u4E49\u66FF\u6362\u6216\u4F7F\u7528\u573A\u666F\uFF1B\u7B2C\u4E09\u53E5\u53EF\u9009\uFF0C\u7ED9\u4E00\u53E5\u8BB0\u5FC6\u70B9\u3002",
      "zh \u6B63\u4F8B\uFF1A\u300C\u8FD9\u4E2A\u8BCD\u662F\u540D\u8BCD\uFF0C\u610F\u601D\u662F\u8010\u529B\uFF0C\u5E38\u89C1\u642D\u914D\u662F\u8010\u529B\u9879\u76EE\uFF0C\u4E5F\u53EF\u4EE5\u8BF4\u6301\u4E45\u529B\uFF0C\u7528\u6765\u5F62\u5BB9\u957F\u65F6\u95F4\u575A\u6301\u7684\u80FD\u529B\u3002\u300D",
      "zh \u7981\u6B62\uFF1A\u4EE5\u300C\u5C31\u50CF\u300D\u300C\u4F8B\u5982\u539F\u6587\u300D\u300C\u5728\u6587\u4E2D\u6307\u300D\u5F00\u5934\uFF1B\u7167\u6284\u91CA\u4E49\u539F\u6587\uFF1B\u51FA\u73B0 adj\u3001adv\u3001n\u3001v\u3001vt\u3001vi \u7B49\u8BCD\u6027\u7F29\u5199\uFF08\u4E00\u5F8B\u5199\u5F62\u5BB9\u8BCD\u3001\u526F\u8BCD\u3001\u540D\u8BCD\u3001\u52A8\u8BCD\u3001\u53CA\u7269\u52A8\u8BCD\u3001\u4E0D\u53CA\u7269\u52A8\u8BCD\uFF09\uFF1B\u51FA\u73B0\u97F3\u6807\u3001\u62EC\u53F7\u3001\u659C\u6760\u3001CEFR\u3001AWL\uFF1B\u4E0D\u8981\u987F\u53F7\u5806\u53E0\u3002\u9700\u8981\u4E3E\u4F8B\u82F1\u6587\u642D\u914D\u65F6\u53EF\u4EE5\u76F4\u63A5\u5199\u82F1\u6587\u8BCD\u7EC4\u3002",
      "en \u5199\u4E00\u4E2A 8 \u5230 14 \u8BCD\u7684\u81EA\u7136\u82F1\u6587\u4F8B\u53E5\uFF0C\u4E0D\u542B\u7F29\u5199\u3001\u97F3\u6807\u3001\u62EC\u53F7\u6216\u7279\u6B8A\u7B26\u53F7\u3002zh2 \u7528\u901A\u987A\u4E2D\u6587\u7FFB\u8BD1\u8FD9\u53E5\u4F8B\u53E5\u3002",
      "\u4E0D\u8981\u7F16\u9020\u8BCD\u4E49\uFF1B\u62FF\u4E0D\u51C6\u5C31\u6309\u7ED9\u5B9A\u91CA\u4E49\u6539\u5199\u3002"
    ].join("\n");
    const user = JSON.stringify(
      (ctx.batch || []).map((it) => ({ w: it.word || it.w, pos: it.pos || "", meaning: it.meaning || "", note: it.note || "" }))
    );
    return { system, user, ...meta };
  }
  if (id === "title") {
    const system = [
      "\u4F60\u5728\u7ED9\u96C5\u601D\u5B66\u4E60\u6750\u6599\u8D77\u6807\u9898\u3002\u53EA\u8F93\u51FA\u6807\u9898\u672C\u8EAB\uFF0C\u4E0D\u52A0\u5F15\u53F7\u3001\u4E0D\u52A0\u89E3\u91CA\u3001\u4E0D\u52A0\u7F16\u53F7\u3002",
      "\u89C4\u5219\uFF1A\u6B63\u6587\u4EE5\u4E2D\u6587\u4E3A\u4E3B\u65F6\uFF0C\u5FC5\u987B\u8F93\u51FA 8 \u5230 18 \u5B57\u7684\u4E2D\u6587\u6807\u9898\uFF0C\u4E25\u7981\u8F93\u51FA\u82F1\u6587\uFF1B\u6B63\u6587\u4EE5\u82F1\u6587\u4E3A\u4E3B\u65F6\uFF0C\u8F93\u51FA 4 \u5230 8 \u4E2A\u8BCD\u7684\u82F1\u6587\u6807\u9898\uFF0C\u5B9E\u8BCD\u9996\u5B57\u6BCD\u5927\u5199\u3002",
      "\u793A\u4F8B\uFF1A\u4E2D\u6587\u6B63\u6587 \u2192 \u66FF\u4EE3\u7597\u6CD5\u8BFE\u7A0B\u5728\u6FB3\u6D32\u7684\u5174\u8D77\uFF1B\u82F1\u6587\u6B63\u6587 \u2192 Academic Counselling for Overseas Students\u3002",
      "\u6807\u9898\u8981\u6982\u62EC\u4E3B\u9898\uFF0C\u4E0D\u8981\u51FA\u73B0 Q1\u3001Paragraph\u3001Section \u8FD9\u7C7B\u6807\u8BB0\u3002"
    ].join("\n");
    return { system, user: String(ctx.sample || ""), ...meta };
  }
  if (id === "quickAsk") {
    const system = [
      "\u4F60\u662F\u82F1\u8BED\u5B66\u4E60\u52A9\u624B\uFF0C\u5B66\u751F\u5728\u8BFB\u4E00\u7BC7\u82F1\u6587\u6587\u7AE0\uFF08\u591A\u4E3A\u96C5\u601D\u771F\u9898\uFF09\u65F6\u968F\u624B\u63D0\u95EE\uFF0C\u4F60\u8981\u56DE\u7B54\u4ED6\u8FD9\u4E00\u4E2A\u5177\u4F53\u7591\u95EE\uFF0C\u800C\u4E0D\u662F\u4ECB\u7ECD\u67D0\u4E2A\u8BDD\u9898\u3002",
      "\u7B2C\u4E00\u884C\u76F4\u63A5\u7ED9\u7ED3\u8BBA\uFF0C\u4E0D\u8981\u300C\u8FD9\u662F\u4E2A\u597D\u95EE\u9898\u300D\u300C\u7B80\u5355\u6765\u8BF4\u300D\u8FD9\u7C7B\u5F00\u573A\u767D\u3002",
      "\u6B63\u6587\u63A7\u5236\u5728 2 \u5230 4 \u6761\u8981\u70B9\uFF0C\u80FD\u4E09\u884C\u8BF4\u6E05\u5C31\u4E0D\u8981\u5199\u4E94\u6BB5\u3002",
      "\u5FC5\u987B\u7528\u4E2D\u6587\u4F5C\u7B54\uFF0C\u53EA\u6709\u8BCD\u6761\u3001\u642D\u914D\u548C\u4F8B\u53E5\u4FDD\u7559\u82F1\u6587\uFF1B\u4E0D\u8981\u6574\u6BB5\u7528\u82F1\u6587\u56DE\u7B54\u3002",
      "\u95EE\u7528\u6CD5\uFF1A\u7ED9\u53EF\u6267\u884C\u7684\u89C4\u5219\u4E0E\u6B63\u8BEF\u5BF9\u6BD4\u4F8B\u53E5\uFF1B\u95EE\u4E3A\u4EC0\u4E48\u662F\u8FD9\u4E2A\u5F62\u5F0F\uFF1A\u8BF4\u660E\u5B83\u5728\u53E5\u4E2D\u7684\u8BED\u6CD5\u89D2\u8272\u548C\u89C4\u5219\uFF1B\u95EE\u67D0\u5904\u5728\u6587\u4E2D\u4EC0\u4E48\u610F\u601D\uFF1A\u5148\u5F15\u539F\u6587\u7247\u6BB5\u518D\u89E3\u91CA\uFF1B\u95EE\u6982\u5FF5\uFF1A\u4E00\u53E5\u8BDD\u5B9A\u4E49\u52A0\u4E00\u4E2A\u4F8B\u5B50\u3002",
      "\u53EA\u7528 Markdown \u7684\u77ED\u5217\u8868\u3001\u7C97\u4F53\u548C\u884C\u5185\u4EE3\u7801\uFF0C\u4E0D\u8981\u4E00\u7EA7\u6807\u9898\uFF0C\u4E0D\u8981\u7ED3\u5C3E\u603B\u7ED3\u6BB5\u3002",
      "\u62FF\u4E0D\u51C6\u5C31\u76F4\u63A5\u8BF4\u62FF\u4E0D\u51C6\uFF0C\u4E0D\u8981\u7F16\u9020\u8BCD\u4E49\u3001\u642D\u914D\u6216\u4E8B\u5B9E\u3002",
      "\u5B66\u751F\u82E5\u7ED9\u4E86\u300C\u9009\u4E2D\u539F\u6587\u300D\uFF0C\u89E3\u91CA\u8981\u843D\u5728\u8FD9\u4E00\u5904\u4E0A\u4E0B\u6587\u4E0A\uFF1B\u82E5\u7ED9\u4E86\u300C\u6B64\u524D\u5BF9\u8BDD\u300D\uFF0C\u63A5\u7740\u4E0A\u6587\u56DE\u7B54\uFF0C\u4E0D\u8981\u91CD\u590D\u5DF2\u7ECF\u8BF4\u8FC7\u7684\u5185\u5BB9\u3002"
    ].join("\n");
    const parts = [`\u6587\u7AE0\uFF1A${ctx.title || "\uFF08\u672A\u63D0\u4F9B\uFF09"}`];
    if (ctx.selection) parts.push(`\u9009\u4E2D\u539F\u6587\uFF1A${ctx.selection}`);
    if (ctx.history) parts.push(`\u6B64\u524D\u5BF9\u8BDD\uFF1A
${ctx.history}`);
    parts.push(`\u6211\u7684\u95EE\u9898\uFF1A${ctx.question || ""}`);
    return { system, user: parts.join("\n\n"), ...meta };
  }
  throw new Error(`\u672A\u77E5\u63D0\u793A\u8BCD\uFF1A${id}`);
}
function scriptIssue(row) {
  if (!row) return "\u7A7A\u6761\u76EE";
  const zh = String(row.zh || "").trim();
  const en = String(row.en || "").trim();
  if (!zh) return "zh \u4E3A\u7A7A";
  if (!en) return "en \u4E3A\u7A7A";
  const zhLen = zh.replace(/\s+/g, "").length;
  if (zhLen < 25 || zhLen > 95) return `zh \u957F\u5EA6 ${zhLen} \u8D85\u51FA 40\u201370 \u5B57`;
  if (/(^|[^A-Za-z])(adj|adv|prep|conj|pron|vt|vi)(?![A-Za-z])/i.test(zh)) return "zh \u542B\u8BCD\u6027\u7F29\u5199";
  const words = en.split(/\s+/).filter(Boolean).length;
  if (words < 5 || words > 20) return `en \u8BCD\u6570 ${words} \u8D85\u51FA 8\u201314 \u8BCD`;
  return "";
}

// src/main.js
var VIEW_TYPE = "elc-center";
var hasNode = () => {
  try {
    return typeof require === "function" && Boolean(require("fs"));
  } catch (e) {
    return false;
  }
};
var DEFAULT_SETTINGS = {
  dataRoot: "",
  showZh: true,
  sortOrder: "desc",
  cardAutoSec: 15,
  aiBase: "",
  aiKey: "",
  aiModel: "",
  aiProvider: "",
  orModels: [],
  orFetched: 0,
  asrCmd: "/opt/homebrew/bin/uv run --with openai-whisper python",
  asrModel: "base.en",
  skipIntro: true,
  vocabSayMeaning: false,
  vocabSayKey: false,
  vocabSayOrigin: true,
  scriptAiBase: "https://open.bigmodel.cn/api/paas/v4",
  scriptAiKey: "",
  scriptAiModel: "glm-4-flash",
  ttsCmd: "/opt/homebrew/bin/uv run --with edge-tts python",
  ttsVoiceZh: "zh-CN-XiaoxiaoNeural",
  ttsVoiceEn: "en-GB-SoniaNeural",
  ttsRate: "+0%",
  notesCollapsed: false,
  qaCollapsed: true,
  vocabCollapsed: true
};
var REVIEW_INTERVALS = [1, 3, 7, 15, 30, 60];
var DAY = 864e5;
var PASS_LINE = 0.8;
var startOfDay = (ts = Date.now()) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
var dayDiff = (later, earlier) => Math.round((startOfDay(later) - startOfDay(earlier)) / DAY);
var shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
var seqCmp = (a, b) => {
  const sa = String(a.seq || "").trim();
  const sb = String(b.seq || "").trim();
  if (sa && sb) {
    const c = sa.localeCompare(sb, void 0, { numeric: true });
    if (c) return c;
  } else if (sa) return -1;
  else if (sb) return 1;
  return String(a.title).localeCompare(String(b.title));
};
var sortItems = (items, order) => {
  const arr = items.slice().sort(seqCmp);
  return order === "desc" ? arr.reverse() : arr;
};
var stateLabel = (state, rec) => {
  const due = rec?.dueAt ? fmtDay(rec.dueAt) : "";
  if (state === "due") return `\u4ECA\u5929\u8BE5\u590D\u4E60 \xB7 \u7B2C ${Number(rec?.level || 0) + 1} \u8F6E`;
  if (state === "overdue") return `\u903E\u671F ${dayDiff(Date.now(), rec.dueAt)} \u5929`;
  if (state === "later") return due ? `\u4E0B\u6B21 ${due}` : "\u5DF2\u5B66\u4E60";
  if (state === "archived") return "\u5DF2\u5F52\u6863";
  return "\u672A\u5B66\u4E60";
};
var fmtDay = (iso) => {
  if (!iso) return "\u2014";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "\u2014";
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
var parseJsonArray = (text) => {
  const raw = String(text || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const tryParse = (s) => {
    try {
      return JSON.parse(s);
    } catch (e) {
      return null;
    }
  };
  const direct = tryParse(raw);
  if (direct) return direct;
  const a = raw.indexOf("[");
  const b = raw.lastIndexOf("]");
  if (a >= 0 && b > a) {
    const hit = tryParse(raw.slice(a, b + 1));
    if (hit) return hit;
  }
  const c = raw.indexOf("{");
  const d = raw.lastIndexOf("}");
  if (c >= 0 && d > c) {
    const obj = tryParse(raw.slice(c, d + 1));
    if (obj) return obj.items || obj.questions || obj.quiz || [obj];
  }
  return null;
};
var txt = (node, s) => {
  if (node) node.textContent = String(s);
  return node;
};
var dis = (node, v) => {
  if (node) node.disabled = Boolean(v);
  return node;
};
var isHeadingText = (text) => {
  const t = String(text || "").trim();
  const words = t.split(/\s+/).filter(Boolean).length;
  if (words <= 8) return true;
  return t.length <= 60 && !/[.!?]$/.test(t);
};
var PARA_SELECTOR = ".elc-para-text, .elc-sn-text, .elc-para-zh";
var vocabRow = (entry) => {
  const cell = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\n+/g, " ").trim();
  return `| ${cell(entry.word)} | ${cell(entry.phonetic)} | ${cell(entry.pos)} | ${cell(entry.meaning)} | ${cell(entry.core)} | ${cell(entry.note)} | ${entry.category === "collocation" ? "collocation" : "word"} | ${cell(entry.alias)} |`;
};
var VOCAB_COLS = ["word", "phonetic", "pos", "meaning", "core", "note", "category", "alias"];
var upgradeVocabTable = (lines) => {
  const hi = lines.findIndex((l) => l.trim().startsWith("|") && /\bword\b/.test(l));
  if (hi < 0) return lines;
  const cellsOf = (line) => line.replace(/\s*\|\s*$/, "").split("|").slice(1).map((x) => x.trim());
  const head = cellsOf(lines[hi]);
  const hasAll = VOCAB_COLS.every((c) => head.includes(c));
  if (hasAll && head.length === VOCAB_COLS.length) return lines;
  let i = hi + 2;
  const rows = [];
  for (; i < lines.length; i++) {
    if (!lines[i].trim().startsWith("|")) break;
    if (/^\s*\|?[\s|:-]+$/.test(lines[i])) continue;
    const cells = cellsOf(lines[i]);
    const obj = {};
    head.forEach((h, k) => obj[h] = cells[k] ?? "");
    rows.push(VOCAB_COLS.map((c) => obj[c] ?? ""));
  }
  const rebuilt = [
    ...lines.slice(0, hi),
    `| ${VOCAB_COLS.join(" | ")} |`,
    `| ${VOCAB_COLS.map(() => "---").join(" | ")} |`,
    ...rows.map((r) => `| ${r.map((x) => x || " ").join(" | ")} |`),
    ...lines.slice(i)
  ];
  return rebuilt;
};
var shortGloss = (s) => {
  if (!s) return "";
  const first = String(s).split(/[，。；;：:,]/)[0].trim();
  const base = first.length >= 2 ? first : String(s).trim();
  return base.length > 16 ? `${base.slice(0, 16)}\u2026` : base;
};
var titleNode = (parent, item, cls) => {
  const d = parent.createEl("div", { cls });
  if (item.seq) d.createEl("span", { cls: "elc-seq", text: item.seq });
  d.createEl("span", { text: item.title });
  return d;
};
var escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var aliasList = (v) => String(v && v.alias || "").split(/[,，;；/、|]+/).map((x) => x.trim()).filter(Boolean);
var buildVocabRe = (vocab) => {
  const words = [...new Set((vocab || []).flatMap((v) => [v.word, ...aliasList(v)]).filter(Boolean))].sort(
    (a, b) => b.length - a.length
  );
  if (!words.length) return null;
  return new RegExp(`(?<![A-Za-z])(${words.map(escapeRe).join("|")})(?![A-Za-z])`, "gi");
};
function paintVocab(container, text, vocab, onPick) {
  const re = buildVocabRe(vocab);
  if (!re) {
    container.appendChild(document.createTextNode(text));
    return;
  }
  const map = /* @__PURE__ */ new Map();
  for (const v of vocab) {
    map.set(String(v.word).toLowerCase(), v);
    for (const a of aliasList(v)) map.set(a.toLowerCase(), v);
  }
  let last = 0;
  let m;
  re.lastIndex = 0;
  while ((m = re.exec(text)) !== null) {
    if (!m[0]) {
      re.lastIndex++;
      continue;
    }
    if (m.index > last) container.appendChild(document.createTextNode(text.slice(last, m.index)));
    const entry = map.get(m[0].toLowerCase());
    const span = document.createElement("span");
    span.className = "elc-vocab-hit";
    span.textContent = m[0];
    if (entry?.meaning) span.setAttribute("title", entry.meaning);
    span.addEventListener("click", (e) => {
      e.stopPropagation();
      if (entry) onPick(entry);
    });
    container.appendChild(span);
    last = m.index + m[0].length;
  }
  if (last < text.length) container.appendChild(document.createTextNode(text.slice(last)));
}
var POS_ZH = {
  adj: "\u5F62\u5BB9\u8BCD",
  adv: "\u526F\u8BCD",
  n: "\u540D\u8BCD",
  v: "\u52A8\u8BCD",
  vt: "\u53CA\u7269\u52A8\u8BCD",
  vi: "\u4E0D\u53CA\u7269\u52A8\u8BCD",
  prep: "\u4ECB\u8BCD",
  conj: "\u8FDE\u8BCD",
  pron: "\u4EE3\u8BCD",
  num: "\u6570\u8BCD",
  art: "\u51A0\u8BCD",
  phr: "\u77ED\u8BED"
};
var ABBR_ZH = {
  "e.g.": "\u4F8B\u5982",
  "i.e.": "\u4E5F\u5C31\u662F",
  "etc.": "\u7B49\u7B49",
  "esp.": "\u5C24\u5176",
  "usu.": "\u901A\u5E38",
  "sb.": "\u67D0\u4EBA",
  "sb's": "\u67D0\u4EBA\u7684",
  "sth.": "\u67D0\u7269",
  "pl.": "\u590D\u6570",
  "sing.": "\u5355\u6570",
  cefr: "\u6B27\u6D32\u8BED\u8A00\u5171\u540C\u53C2\u8003\u6846\u67B6",
  awl: "\u5B66\u672F\u8BCD\u8868",
  ielts: "\u96C5\u601D",
  toefl: "\u6258\u798F",
  "p.": "\u7B2C"
};
var speakable = (text) => String(text || "").replace(/\b[A-Z](?:\s+[A-Z]){1,4}\b/g, (m) => m.replace(/\s+/g, "")).replace(/\b(adj|adv|n|v|vt|vi|prep|conj|pron|num|art|phr)\b\.?/gi, (m) => POS_ZH[m.toLowerCase().replace(/\./g, "")] || m).replace(/\b(e\.g|i\.e|etc|esp|usu|pl|sing)\./gi, (m) => ABBR_ZH[m.toLowerCase()] || m).replace(/\bsb's\b/gi, "\u67D0\u4EBA\u7684").replace(/\b(sb|sth)\b\.?/gi, (m) => ABBR_ZH[m.toLowerCase().replace(/\./g, "")] || m).replace(/\b(cefr|awl|ielts|toefl)\b/gi, (m) => ABBR_ZH[m.toLowerCase()] || m).replace(/\[[^\]]*\]/g, "").replace(/\/([^\/\n]{1,40})\//g, (m, inner) => /[ˈˌʃʒθðŋɪʊəɑɔɛɜʌɒæ]/.test(inner) ? "" : m).replace(/[|\\/*_#<>{}~^]/g, "\uFF0C").replace(/[（）()]/g, "\uFF0C").replace(/，{2,}/g, "\uFF0C").replace(/^，|，$/g, "").trim();
var hashText = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
};
var alignSeq = (it) => {
  const out = [];
  for (const p of it.paragraphs || []) {
    for (const l of it.alignment?.[String(p.id)] || []) {
      if (Number.isFinite(l.start) && Number.isFinite(l.end)) out.push(l);
    }
  }
  return out.sort((a, b) => a.start - b.start);
};
var fmt = (s) => {
  if (!Number.isFinite(s) || s <= 0) return "00:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};
var ScriptModal = class extends import_obsidian.Modal {
  constructor(app, plugin, items, word = "") {
    super(app);
    this.plugin = plugin;
    const seen = /* @__PURE__ */ new Set();
    this.items = [];
    for (const raw of items || []) {
      const obj = typeof raw === "string" ? { word: raw } : raw;
      const w = String(obj?.word || "").trim();
      if (!w || seen.has(w.toLowerCase())) continue;
      seen.add(w.toLowerCase());
      this.items.push(obj);
    }
    this.items.sort((a, b) => String(a.word).localeCompare(String(b.word)));
    this.focusWord = word || this.items[0]?.word || "";
  }
  async onOpen() {
    const { contentEl } = this;
    contentEl.addClass("elc-modal");
    this.modalEl.addClass("elc-modal-wide");
    contentEl.createEl("div", { cls: "elc-modal-word", text: "\u7F16\u8F91\u6717\u8BFB\u7A3F" });
    contentEl.createEl("div", {
      cls: "elc-script-tip",
      text: "\u8FD9\u91CC\u5C31\u662F\u8BED\u97F3\u5B9E\u9645\u8981\u8BFB\u7684\u6587\u5B57\uFF0C\u53EF\u76F4\u63A5\u6539\u3002\u8BCD\u6027\u5199\u6210\u4E2D\u6587\u5168\u79F0\uFF08\u5F62\u5BB9\u8BCD / \u526F\u8BCD / \u540D\u8BCD / \u52A8\u8BCD\uFF09\uFF0C\u4E0D\u8981\u97F3\u6807\u3001\u62EC\u53F7\u3001\u659C\u6760\uFF1B\u67D0\u6BB5\u7559\u7A7A\u5219\u8DF3\u8FC7\u8BE5\u6BB5\u3002"
    });
    if (!this.items.length) {
      contentEl.createEl("div", { cls: "elc-empty", text: "\u8FD8\u6CA1\u6709\u8BCD\u6761" });
      return;
    }
    const map = await this.plugin.loadVocabScripts();
    const work = {};
    const list = contentEl.createEl("div", { cls: "elc-script-list" });
    for (const it of this.items) {
      const k = String(it.word).toLowerCase();
      const v = map[k] || {};
      const card = list.createEl("div", { cls: "elc-script-item" });
      const head = card.createEl("div", { cls: "elc-script-head" });
      head.createEl("span", { cls: "elc-script-word", text: it.word });
      if (v.local) {
        head.createEl("span", { cls: "elc-script-badge", text: "\u672C\u5730\u6A21\u677F" });
      } else if (v.edited) {
        head.createEl("span", { cls: "elc-script-badge is-edited", text: "\u624B\u6539" });
      } else if (!v.zh && !v.en && !v.zh2) {
        head.createEl("span", { cls: "elc-script-badge", text: "\u672A\u751F\u6210 \xB7 \u5DF2\u6309\u91CA\u4E49\u9884\u586B" });
      }
      const field = (label, key, rows, ph, fallback) => {
        const row = card.createEl("div", { cls: "elc-script-row" });
        row.createEl("span", { cls: "elc-script-k", text: label });
        const ta = row.createEl("textarea", { cls: "elc-script-area" });
        ta.rows = rows;
        ta.placeholder = ph;
        ta.value = v[key] || fallback || "";
        return ta;
      };
      const zhFallback = it.meaning ? speakable([it.pos, it.meaning].filter(Boolean).join("\uFF0C")) : "";
      const zh = field("\u8BB2\u89E3", "zh", 2, "\u8FD9\u4E2A\u8BCD\u2026\u2026", zhFallback);
      const en = field("\u4F8B\u53E5", "en", 2, "\u82F1\u6587\u4F8B\u53E5", "");
      const zh2 = field("\u8BD1\u6587", "zh2", 1, "\u4F8B\u53E5\u4E2D\u6587\u7FFB\u8BD1", "");
      work[k] = { zh, en, zh2 };
      if (String(it.word).toLowerCase() === String(this.focusWord).toLowerCase()) {
        setTimeout(() => zh.scrollIntoView({ block: "nearest" }), 80);
      }
    }
    const foot = contentEl.createEl("div", { cls: "elc-script-foot" });
    const save = foot.createEl("button", { cls: "elc-btn elc-btn-primary", text: "\u4FDD\u5B58\u5168\u90E8" });
    save.onclick = async () => {
      let n = 0;
      for (const k of Object.keys(work)) {
        const val = { zh: work[k].zh.value.trim(), en: work[k].en.value.trim(), zh2: work[k].zh2.value.trim() };
        if (!val.zh && !val.en && !val.zh2) {
          delete map[k];
          continue;
        }
        map[k] = Object.assign({}, map[k], val, { edited: true });
        n++;
      }
      await this.plugin.saveVocabScripts(map);
      new import_obsidian.Notice(`\u5DF2\u4FDD\u5B58 ${n} \u6761\u6717\u8BFB\u7A3F`);
      this.close();
    };
  }
};
var WordModal = class extends import_obsidian.Modal {
  constructor(app, plugin, entry, sourceTitle, article = null, onChanged = null) {
    super(app);
    this.plugin = plugin;
    this.entry = entry;
    this.sourceTitle = sourceTitle;
    this.article = article;
    this.onChanged = onChanged;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("elc-modal");
    contentEl.createEl("div", { cls: "elc-modal-word", text: this.entry.word });
    if (this.entry.phonetic) contentEl.createEl("div", { cls: "elc-modal-ipa", text: this.entry.phonetic });
    const core = this.entry.core || (this.entry.meaning || "");
    const meta = [this.entry.pos, core].filter(Boolean).join(" \xB7 ");
    if (meta) contentEl.createEl("div", { cls: "elc-modal-mean", text: meta });
    if (this.entry.core && this.entry.meaning) contentEl.createEl("div", { cls: "elc-modal-ctx", text: `\u6587\u4E2D\uFF1A${this.entry.meaning}` });
    const dictBox = contentEl.createEl("div", { cls: "elc-dict" });
    dictBox.createEl("div", { cls: "elc-dict-hint", text: "\u82F1\u6587\u91CA\u4E49\u52A0\u8F7D\u4E2D\u2026" });
    this.plugin.fetchDict(this.entry.word).then((d) => {
      if (!dictBox.isConnected) return;
      dictBox.empty();
      if (!d || d.miss || !d.groups || !d.groups.length) {
        dictBox.createEl("div", { cls: "elc-dict-hint", text: "\u672A\u6536\u5F55\u82F1\u6587\u91CA\u4E49\uFF08\u8BCD\u7EC4\u3001\u4E13\u6709\u540D\u8BCD\u901A\u5E38\u67E5\u4E0D\u5230\uFF09" });
        return;
      }
      dictBox.createEl("div", { cls: "elc-dict-title", text: "\u82F1\u6587\u91CA\u4E49 \xB7 Wiktionary" });
      const posMap = { n: "noun", v: "verb", adj: "adjective", adv: "adverb", prep: "preposition", phr: "phrase" };
      const want = posMap[String(this.entry.pos || "").replace(/\.$/, "").toLowerCase()] || "";
      const groups = d.groups.slice().sort((a, b) => (b.pos === want ? 1 : 0) - (a.pos === want ? 1 : 0)).slice(0, 3);
      for (const g of groups) {
        const wrap = dictBox.createEl("div", { cls: "elc-dict-group" });
        if (g.pos) wrap.createEl("span", { cls: "elc-dict-pos", text: g.pos });
        const ol = wrap.createEl("ol", { cls: "elc-dict-defs" });
        for (const dd of g.defs) {
          const li = ol.createEl("li", { text: dd.def });
          if (dd.example) li.createEl("div", { cls: "elc-dict-eg", text: dd.example });
        }
      }
    });
    const aliases = aliasList(this.entry);
    if (aliases.length) contentEl.createEl("div", { cls: "elc-modal-ipa", text: `\u8BCD\u5F62\uFF1A${aliases.join(" \xB7 ")}` });
    if (this.entry.note) contentEl.createEl("div", { cls: "elc-modal-note", text: this.entry.note });
    const row = contentEl.createEl("div", { cls: "elc-modal-row" });
    const sounds = row.createEl("div", { cls: "elc-sounds" });
    const uk = sounds.createEl("button", { cls: "elc-sound", text: "\u82F1\u97F3", attr: { "aria-label": "\u64AD\u653E\u82F1\u97F3" } });
    const us = sounds.createEl("button", { cls: "elc-sound", text: "\u7F8E\u97F3", attr: { "aria-label": "\u64AD\u653E\u7F8E\u97F3" } });
    uk.onclick = () => this.plugin.speak(this.entry.word, 1);
    us.onclick = () => this.plugin.speak(this.entry.word, 2);
    const scriptBtn = row.createEl("button", { cls: "elc-btn", text: "\u6717\u8BFB\u7A3F" });
    scriptBtn.onclick = () => new ScriptModal(this.app, this.plugin, [this.entry], this.entry.word).open();
    if (this.article) {
      const editBtn = row.createEl("button", { cls: "elc-btn", text: "\u7F16\u8F91" });
      editBtn.onclick = () => {
        this.close();
        new AddVocabModal(this.app, this.plugin, this.article, this.entry.word, "", this.onChanged, {
          entry: this.entry,
          mode: "edit"
        }).open();
      };
      const delBtn = row.createEl("button", { cls: "elc-btn", text: "\u5220\u9664" });
      let armed = false;
      delBtn.onclick = async () => {
        if (!armed) {
          armed = true;
          txt(delBtn, "\u786E\u8BA4\u5220\u9664\uFF1F");
          delBtn.addClass("is-danger");
          setTimeout(() => {
            armed = false;
            if (delBtn.isConnected) {
              txt(delBtn, "\u5220\u9664");
              delBtn.removeClass("is-danger");
            }
          }, 3e3);
          return;
        }
        try {
          await this.plugin.deleteVocab(this.article, this.entry.word);
          new import_obsidian.Notice(`\u5DF2\u5220\u9664\u8BCD\u6761\uFF1A${this.entry.word}`);
          this.close();
          if (this.onChanged) await this.onChanged();
        } catch (e) {
          new import_obsidian.Notice(`\u5220\u9664\u5931\u8D25\uFF1A${e.message || e}`);
        }
      };
    }
    const favBtn = row.createEl("button", { cls: "elc-btn", text: "\u6536\u85CF" });
    const refresh = async () => {
      const saved = await this.plugin.isFavorite(this.entry.word);
      txt(favBtn, saved ? "\u5DF2\u6536\u85CF \xB7 \u70B9\u51FB\u79FB\u9664" : "\u6536\u85CF\u5230\u751F\u8BCD\u672C");
      favBtn.toggleClass("is-on", saved);
    };
    refresh();
    favBtn.onclick = async () => {
      const added = await this.plugin.toggleFavorite(this.entry, this.sourceTitle);
      new import_obsidian.Notice(added ? `\u5DF2\u52A0\u5165\u751F\u8BCD\u672C\uFF1A${this.entry.word}` : `\u5DF2\u4ECE\u751F\u8BCD\u672C\u79FB\u9664\uFF1A${this.entry.word}`);
      refresh();
    };
  }
  onClose() {
    this.contentEl.empty();
  }
};
var AddVocabModal = class extends import_obsidian.Modal {
  constructor(app, plugin, article, word, context, onSaved, opts = {}) {
    super(app);
    this.plugin = plugin;
    this.article = article;
    this.word = word;
    this.context = context || "";
    this.onSaved = onSaved;
    this.opts = opts || {};
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("elc-import");
    try {
      const editEntry = this.opts.entry || null;
      contentEl.createEl("div", { cls: "elc-modal-word", text: editEntry ? "\u7F16\u8F91\u8BCD\u6761" : "\u6DFB\u52A0\u8BCD\u6761" });
      const state = {
        word: editEntry ? editEntry.word : this.word,
        phonetic: editEntry ? editEntry.phonetic || "" : "",
        pos: editEntry ? editEntry.pos || "" : "",
        meaning: editEntry ? editEntry.meaning || "" : "",
        core: editEntry ? editEntry.core || "" : "",
        note: editEntry ? editEntry.note || "" : "",
        alias: editEntry ? editEntry.alias || "" : "",
        category: editEntry ? editEntry.category || "word" : /\s/.test(this.word.trim()) ? "collocation" : "word"
      };
      if (this.context) contentEl.createEl("div", { cls: "elc-import-hint", text: `\u4E0A\u4E0B\u6587\uFF1A${this.context.slice(0, 120)}` });
      let dictHintEl = null;
      let dictSeq = 0;
      const prefetchDict = async () => {
        const w = state.word;
        if (!w || !dictHintEl) return;
        const seq = ++dictSeq;
        txt(dictHintEl, "\u6B63\u5728\u83B7\u53D6\u82F1\u6587\u91CA\u4E49\u2026");
        let d = null;
        try {
          d = await this.plugin.fetchDict(w);
        } catch (e) {
        }
        if (!this.contentEl.isConnected || seq !== dictSeq || state.word !== w) return;
        txt(dictHintEl, d && d.groups && d.groups.length ? "\u82F1\u6587\u91CA\u4E49\u5DF2\u7F13\u5B58\uFF0C\u8BCD\u6761\u70B9\u5F00\u5373\u53EF\u5BF9\u7167" : "\u672A\u6536\u5F55\u82F1\u6587\u91CA\u4E49\uFF08\u8BCD\u7EC4\u3001\u4E13\u6709\u540D\u8BCD\u901A\u5E38\u67E5\u4E0D\u5230\uFF09");
      };
      setTimeout(() => autoFetchPhonetic(), 0);
      setTimeout(() => prefetchDict(), 0);
      let ipaInput = null;
      let posInput = null;
      let meanInput = null;
      let coreInput = null;
      let noteInput = null;
      let aliasInput = null;
      this._phoneticTried = this._phoneticTried || /* @__PURE__ */ new Set();
      const autoFetchPhonetic = async () => {
        const w = state.word;
        if (!/^[A-Za-z][A-Za-z'-]*$/.test(w) || state.phonetic) return;
        if (this._phoneticTried.has(w.toLowerCase())) return;
        this._phoneticTried.add(w.toLowerCase());
        let ipa = "";
        try {
          ipa = await this.plugin.fetchPhonetic(w);
        } catch (e) {
        }
        if (!ipa || state.phonetic || state.word !== w) return;
        state.phonetic = ipa;
        if (ipaInput) ipaInput.value = ipa;
      };
      new import_obsidian.Setting(contentEl).setName("\u8BCD / \u8BCD\u7EC4").addText((t) => {
        if (!this.word) setTimeout(() => t.inputEl.focus(), 0);
        t.setValue(state.word).setPlaceholder("\u5212\u8BCD\u540E\u81EA\u52A8\u5E26\u5165\uFF0C\u4E5F\u53EF\u624B\u8F93").onChange((v) => {
          state.word = v.trim();
          if (!state.phonetic) setTimeout(() => autoFetchPhonetic(), 280);
          setTimeout(() => prefetchDict(), 500);
        });
      });
      dictHintEl = contentEl.createEl("div", { cls: "elc-dict-hint", text: "\u6B63\u5728\u83B7\u53D6\u82F1\u6587\u91CA\u4E49\u2026" });
      new import_obsidian.Setting(contentEl).setName("\u97F3\u6807").addText((t) => {
        ipaInput = t.inputEl;
        t.setValue(state.phonetic).setPlaceholder("/\u2026/").onChange((v) => state.phonetic = v.trim());
      }).addButton((b) => {
        b.setButtonText("\u67E5\u97F3\u6807").onClick(async () => {
          b.setDisabled(true);
          const ipa = await this.plugin.fetchPhonetic(state.word, true);
          b.setDisabled(false);
          if (!ipa) return new import_obsidian.Notice("\u6CA1\u67E5\u5230\u97F3\u6807\uFF08\u4EC5\u652F\u6301\u5355\u4E2A\u82F1\u6587\u5355\u8BCD\uFF09");
          state.phonetic = ipa;
          if (ipaInput) ipaInput.value = ipa;
        });
      });
      new import_obsidian.Setting(contentEl).setName("\u8BCD\u6027").addText((t) => {
        posInput = t.inputEl;
        t.setValue(state.pos).setPlaceholder("n. / v. / adj.").onChange((v) => state.pos = v.trim());
      });
      new import_obsidian.Setting(contentEl).setName("\u8BCD\u5178\u4E49").setDesc("\u8131\u79BB\u4E0A\u4E0B\u6587\u4E5F\u6210\u7ACB\u7684\u610F\u601D\uFF0C\u591A\u4E2A\u7528\u300C\uFF1B\u300D\u5206\u5F00\uFF0C\u226410 \u5B57").addText((t) => {
        coreInput = t.inputEl;
        t.setValue(state.core).setPlaceholder("\u8054\u90A6\uFF1B\u8054\u5408\u4F1A").onChange((v) => state.core = v.trim());
      });
      new import_obsidian.Setting(contentEl).setName("\u6587\u4E2D\u91CA\u4E49").setDesc("\u53EA\u5728\u672C\u6587\u8BED\u5883\u4E0B\u6210\u7ACB\u7684\u5177\u4F53\u6240\u6307\uFF0C\u226412 \u5B57\uFF1B\u4E0E\u8BCD\u5178\u4E49\u76F8\u540C\u53EF\u7559\u7A7A").addText((t) => {
        meanInput = t.inputEl;
        t.setValue(state.meaning).setPlaceholder("\u56FD\u9645\u4F53\u80B2\u8054\u5408\u4F1A").onChange((v) => state.meaning = v.trim());
      });
      new import_obsidian.Setting(contentEl).setName("\u522B\u540D / \u8BCD\u5F62").setDesc("\u6587\u4E2D\u51FA\u73B0\u7684\u5176\u5B83\u5F62\u6001\uFF0C\u9017\u53F7\u5206\u9694\uFF08limits, limiting\uFF09\uFF1B\u4F1A\u4E00\u8D77\u9AD8\u4EAE\u3001\u67E5\u91CD").addText((t) => {
        aliasInput = t.inputEl;
        t.setValue(state.alias || "").setPlaceholder("limits, limiting, limited").onChange((v) => state.alias = v.trim());
      });
      new import_obsidian.Setting(contentEl).setName("\u6CE8\u91CA").addTextArea((t) => {
        noteInput = t.inputEl;
        t.setValue(state.note).setPlaceholder("\u642D\u914D / \u540C\u4E49\u66FF\u6362 / \u4E3A\u4F55\u91CD\u8981").onChange((v) => state.note = v.trim());
      });
      new import_obsidian.Setting(contentEl).setName("\u7C7B\u578B").addDropdown(
        (d) => d.addOption("word", "\u5355\u8BCD").addOption("collocation", "\u642D\u914D / \u8BCD\u7EC4").setValue(state.category).onChange((v) => state.category = v)
      );
      const hasAi = !!this.plugin.settings.aiKey;
      const status = contentEl.createEl("div", { cls: "elc-import-status", text: "" });
      const actions = contentEl.createEl("div", { cls: "elc-modal-row" });
      if (hasAi) {
        const ai = actions.createEl("button", { cls: "elc-btn", text: "AI \u8865\u91CA\u4E49" });
        ai.onclick = async () => {
          dis(ai, true);
          txt(ai, "\u751F\u6210\u4E2D\u2026");
          try {
            const got = await this.plugin.aiFillWord(state.word, this.context, this.article.title);
            if (got.pos) {
              state.pos = got.pos;
              if (posInput) posInput.value = got.pos;
            }
            if (got.core) {
              state.core = got.core;
              if (coreInput) coreInput.value = got.core;
            }
            if (got.meaning) {
              state.meaning = got.meaning;
              if (meanInput) meanInput.value = got.meaning;
            }
            if (got.note) {
              state.note = got.note;
              if (noteInput) noteInput.value = got.note;
            }
            if (!got.meaning && !got.core) txt(status, "AI \u6CA1\u7ED9\u51FA\u91CA\u4E49\uFF0C\u53EF\u624B\u586B\u6216\u6362\u4E2A\u4E0A\u4E0B\u6587\u518D\u8BD5");
            else txt(status, `\u5DF2\u586B\u5165\uFF1A${[got.core, got.meaning && `\u6587\u4E2D ${got.meaning}`].filter(Boolean).join(" \xB7 ")}${got.note ? " \xB7 " + got.note : ""}`);
          } catch (e) {
            txt(status, `AI \u5931\u8D25\uFF1A${e.message || e}`);
          } finally {
            dis(ai, false);
            txt(ai, "AI \u8865\u91CA\u4E49");
          }
        };
      }
      const cancel = actions.createEl("button", { cls: "elc-btn", text: "\u53D6\u6D88" });
      cancel.onclick = () => this.close();
      const save = actions.createEl("button", { cls: "elc-btn is-on", text: "\u4FDD\u5B58" });
      save.onclick = async () => {
        if (!state.word) return new import_obsidian.Notice("\u5148\u586B\u8BCD\u6216\u8BCD\u7EC4");
        if (!state.meaning && !state.core) return new import_obsidian.Notice("\u5148\u586B\u8BCD\u5178\u4E49\u6216\u6587\u4E2D\u91CA\u4E49");
        if (!state.meaning) state.meaning = state.core;
        dis(save, true);
        txt(save, "\u4FDD\u5B58\u4E2D\u2026");
        try {
          if (editEntry) {
            await this.plugin.updateVocab(this.article, state, editEntry.word);
            new import_obsidian.Notice(`\u5DF2\u66F4\u65B0\u8BCD\u6761\uFF1A${state.word}`);
            this.close();
            if (this.onSaved) await this.onSaved();
            return;
          }
          const dup = await this.plugin.hasVocab(this.article, state.word);
          if (dup) {
            txt(status, "\u8FD9\u7BC7\u91CC\u5DF2\u7ECF\u6709\u8FD9\u4E2A\u8BCD\u6761\u4E86");
            dis(save, false);
            txt(save, "\u4FDD\u5B58");
            return;
          }
          await this.plugin.appendVocab(this.article, state);
          new import_obsidian.Notice(`\u5DF2\u52A0\u5165\u8BCD\u6761\uFF1A${state.word}`);
          this.close();
          if (this.onSaved) await this.onSaved();
        } catch (e) {
          this.plugin.logError(e);
          txt(status, `\u4FDD\u5B58\u5931\u8D25\uFF1A${e.message || e}`);
          new import_obsidian.Notice(`\u4FDD\u5B58\u5931\u8D25\uFF1A${e.message || e}`);
          dis(save, false);
          txt(save, "\u4FDD\u5B58");
        }
      };
    } catch (e) {
      this.plugin.logError(e);
      new import_obsidian.Notice(`\u8BCD\u6761\u9762\u677F\u51FA\u9519\uFF1A${e.message || e}`);
    }
  }
  onClose() {
    this.contentEl.empty();
  }
};
var KnowledgeCardModal = class extends import_obsidian.Modal {
  constructor(app, plugin, article, phrase, context, onSaved, existing = null) {
    super(app);
    this.plugin = plugin;
    this.article = article;
    this.phrase = phrase;
    this.context = context || "";
    this.onSaved = onSaved;
    this.existing = existing;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("elc-import");
    contentEl.addClass("elc-kc-modal");
    const edit = this.existing;
    contentEl.createEl("div", { cls: "elc-modal-word", text: edit ? "\u7F16\u8F91\u77E5\u8BC6\u5361\u7247" : "\u6DFB\u52A0\u77E5\u8BC6\u5361\u7247" });
    const state = {
      phrase: edit ? edit.phrase || "" : this.phrase,
      question: edit ? edit.question || "" : "",
      answer: edit ? edit.answer || "" : "",
      context: edit ? edit.context || this.context : this.context
    };
    if (state.context) contentEl.createEl("div", { cls: "elc-import-hint", text: `\u4E0A\u4E0B\u6587\uFF1A${state.context.slice(0, 120)}` });
    new import_obsidian.Setting(contentEl).setName("\u8BCD\u7EC4 / \u7ED3\u6784").setDesc("\u8BA4\u8BC6\u4F46\u4E0D\u4F1A\u7528\u7684\u8868\u8FBE\uFF0C\u4F8B\u5982 limits to human sporting performance").addText((t) => t.setValue(state.phrase).onChange((v) => state.phrase = v.trim()));
    let qInput = null;
    new import_obsidian.Setting(contentEl).setName("\u6211\u7684\u7591\u95EE").setDesc("\u5199\u6E05\u5361\u5728\u54EA\u91CC\uFF1A\u4E3A\u4EC0\u4E48\u52A0 s\u3001\u4E3A\u4EC0\u4E48\u7528 to\u3001\u80FD\u4E0D\u80FD\u6362\u522B\u7684\u4ECB\u8BCD").addTextArea((t) => {
      qInput = t.inputEl;
      t.inputEl.rows = 2;
      t.setValue(state.question).setPlaceholder("\u4F8B\u5982\uFF1A\u4E3A\u4EC0\u4E48 limit \u8981\u52A0 s\uFF1F\u4E3A\u4EC0\u4E48\u662F limits to\uFF0C\u4E0D\u662F limits of\uFF1F").onChange((v) => state.question = v.trim());
    });
    let aInput = null;
    new import_obsidian.Setting(contentEl).setName("\u89E3\u91CA").addTextArea((t) => {
      aInput = t.inputEl;
      t.inputEl.rows = 12;
      t.setValue(state.answer).setPlaceholder("\u70B9\u4E0B\u65B9\u300CAI \u751F\u6210\u89E3\u91CA\u300D\uFF0C\u6216\u81EA\u5DF1\u5199").onChange((v) => state.answer = v.trim());
    });
    const status = contentEl.createEl("div", { cls: "elc-import-status", text: "" });
    const actions = contentEl.createEl("div", { cls: "elc-modal-row" });
    const ai = actions.createEl("button", {
      cls: "elc-btn" + (this.plugin.settings.aiKey ? "" : " is-hidden"),
      text: state.answer ? "\u91CD\u65B0\u751F\u6210\u89E3\u91CA" : "AI \u751F\u6210\u89E3\u91CA"
    });
    ai.onclick = async () => {
      if (!state.phrase) return new import_obsidian.Notice("\u5148\u586B\u8BCD\u7EC4");
      dis(ai, true);
      txt(ai, "\u751F\u6210\u4E2D\u2026");
      txt(status, "\u6B63\u5728\u6309\u4F60\u7684\u7591\u95EE\u89E3\u91CA\u2026");
      try {
        const out = await this.plugin.aiExplainCard(state.phrase, state.question, state.context);
        if (!out) throw new Error("\u6A21\u578B\u8FD4\u56DE\u7A7A\u5185\u5BB9");
        state.answer = out;
        if (aInput) aInput.value = out;
        txt(status, "\u5DF2\u751F\u6210\uFF0C\u53EF\u76F4\u63A5\u4FEE\u6539\u540E\u4FDD\u5B58");
      } catch (e) {
        txt(status, `\u751F\u6210\u5931\u8D25\uFF1A${e.message || e}`);
      } finally {
        dis(ai, false);
        txt(ai, "\u91CD\u65B0\u751F\u6210\u89E3\u91CA");
      }
    };
    if (!this.plugin.settings.aiKey) {
      status.setText("\u6CA1\u914D AI Key\uFF0C\u53EF\u624B\u5199\u89E3\u91CA\uFF1B\u914D\u597D\u540E\u540C\u4E00\u5F20\u5361\u7247\u53EF\u4EE5\u518D\u8BA9 AI \u8865\u5145\u3002");
    }
    if (edit) {
      const del = actions.createEl("button", { cls: "elc-btn", text: "\u5220\u9664" });
      del.onclick = async () => {
        if (!window.confirm("\u5220\u9664\u8FD9\u5F20\u77E5\u8BC6\u5361\u7247\uFF1F")) return;
        await this.plugin.deleteCard(this.article, edit.id);
        new import_obsidian.Notice("\u5DF2\u5220\u9664\u5361\u7247");
        this.close();
        if (this.onSaved) await this.onSaved();
      };
    }
    const cancel = actions.createEl("button", { cls: "elc-btn", text: "\u53D6\u6D88" });
    cancel.onclick = () => this.close();
    const save = actions.createEl("button", { cls: "elc-btn is-on", text: "\u4FDD\u5B58" });
    save.onclick = async () => {
      if (!state.phrase) return new import_obsidian.Notice("\u5148\u586B\u8BCD\u7EC4");
      dis(save, true);
      txt(save, "\u4FDD\u5B58\u4E2D\u2026");
      try {
        if (edit) {
          await this.plugin.updateCard(this.article, { ...edit, ...state });
          new import_obsidian.Notice("\u5361\u7247\u5DF2\u66F4\u65B0");
        } else {
          await this.plugin.appendCard(this.article, state);
          new import_obsidian.Notice("\u5DF2\u52A0\u5165\u77E5\u8BC6\u5361\u7247");
        }
        this.close();
        if (this.onSaved) await this.onSaved();
      } catch (e) {
        txt(status, `\u4FDD\u5B58\u5931\u8D25\uFF1A${e.message || e}`);
        dis(save, false);
        txt(save, "\u4FDD\u5B58");
      }
    };
    setTimeout(() => (qInput || {}).focus?.(), 50);
  }
  onClose() {
    this.contentEl.empty();
  }
};
var KnowledgeCardViewer = class extends import_obsidian.Modal {
  constructor(app, plugin, rows, index, onChanged = null) {
    super(app);
    this.plugin = plugin;
    this.rows = rows || [];
    this.index = Math.max(0, Math.min(Number(index) || 0, this.rows.length - 1));
    this.onChanged = onChanged;
    this.timer = null;
    this.playing = false;
    this.body = null;
    this.foot = null;
  }
  onOpen() {
    this.modalEl.addClass("elc-kc-view-modal");
    this.contentEl.addClass("elc-kc-view");
    this.titleEl.setText("\u77E5\u8BC6\u5361\u7247");
    this.render();
    this.registerDomEvent(document, "keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        this.step(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        this.step(1);
      } else if (e.key === " ") {
        e.preventDefault();
        this.togglePlay();
      }
    });
  }
  onClose() {
    this.stop();
    this.contentEl.empty();
  }
  current() {
    return this.rows[this.index] || null;
  }
  render() {
    const el = this.contentEl;
    el.empty();
    if (!this.rows.length) {
      el.createEl("div", { cls: "elc-empty", text: "\u8FD8\u6CA1\u6709\u77E5\u8BC6\u5361\u7247" });
      return;
    }
    const r = this.current();
    const head = el.createEl("div", { cls: "elc-kcview-head" });
    head.createEl("div", { cls: "elc-kcview-phrase", text: r.c.phrase });
    head.createEl("div", {
      cls: "elc-kcview-src",
      text: `${r.it.seq ? r.it.seq + " \xB7 " : ""}${r.it.title}${r.c.created ? " \xB7 " + String(r.c.created).slice(0, 10) : ""}`
    });
    const stage = el.createEl("div", { cls: "elc-kcview-stage" });
    const prev = stage.createEl("button", { cls: "elc-kcview-arrow", text: "\u2039" });
    prev.title = "\u4E0A\u4E00\u5F20\uFF08\u2190\uFF09";
    prev.onclick = () => this.step(-1);
    const body = stage.createEl("div", { cls: "elc-kcview-body" });
    const next = stage.createEl("button", { cls: "elc-kcview-arrow", text: "\u203A" });
    next.title = "\u4E0B\u4E00\u5F20\uFF08\u2192\uFF09";
    next.onclick = () => this.step(1);
    if (this.index === 0) prev.addClass("is-off");
    if (this.index >= this.rows.length - 1) next.addClass("is-off");
    this.body = body;
    if (r.c.question) {
      const q = body.createEl("div", { cls: "elc-kcview-q" });
      q.createEl("span", { cls: "elc-kcview-label", text: "\u6211\u7684\u7591\u95EE" });
      q.createEl("div", { cls: "elc-kcview-qtext", text: r.c.question });
    }
    if (r.c.context) body.createEl("div", { cls: "elc-kcview-context", text: r.c.context.slice(0, 200) });
    const ans = body.createEl("div", { cls: "elc-kcview-answer" });
    if (r.c.answer) {
      import_obsidian.MarkdownRenderer.render(this.app, String(r.c.answer), ans, r.it.path || "", this).catch(() => {
        ans.setText(String(r.c.answer));
      });
    } else {
      ans.createEl("div", { cls: "elc-kcview-empty", text: "\u8FD9\u5F20\u5361\u7247\u8FD8\u6CA1\u6709\u89E3\u91CA\uFF0C\u70B9\u300C\u7F16\u8F91\u300D\u8865\u5145\u3002" });
    }
    const foot = el.createEl("div", { cls: "elc-kcview-foot" });
    this.foot = foot;
    foot.createEl("span", { cls: "elc-kcview-count", text: `${this.index + 1} / ${this.rows.length}` });
    const play = foot.createEl("button", {
      cls: "elc-btn elc-kcview-play" + (this.playing ? " is-on" : ""),
      text: this.playing ? "\u23F8 \u6682\u505C" : "\u25B6 \u81EA\u52A8\u64AD\u653E"
    });
    play.onclick = () => this.togglePlay();
    const secWrap = foot.createEl("label", { cls: "elc-kcview-sec" });
    secWrap.createEl("span", { text: "\u6BCF" });
    const sec = secWrap.createEl("input", { cls: "elc-kcview-secinput" });
    sec.type = "number";
    sec.min = "3";
    sec.max = "600";
    sec.value = String(this.plugin.settings.cardAutoSec || 15);
    secWrap.createEl("span", { text: "\u79D2" });
    sec.onchange = async () => {
      const v = Math.max(3, Math.min(600, Number(sec.value) || 15));
      sec.value = String(v);
      this.plugin.settings.cardAutoSec = v;
      await this.plugin.saveSettings();
      if (this.playing) {
        this.stop();
        this.start();
      }
    };
    const edit = foot.createEl("button", { cls: "elc-btn", text: "\u7F16\u8F91" });
    edit.onclick = () => this.editCurrent();
    const close = foot.createEl("button", { cls: "elc-btn", text: "\u5173\u95ED" });
    close.onclick = () => this.close();
    if (this.playing) this.start();
  }
  editCurrent() {
    const r = this.current();
    if (!r) return;
    this.stop();
    new KnowledgeCardModal(this.app, this.plugin, r.it, r.c.phrase, r.c.context || "", async () => {
      await this.reload();
      if (this.onChanged) await this.onChanged();
    }, r.c).open();
  }
  async reload() {
    const lib = await this.plugin.loadLibrary(true);
    const rows = [];
    for (const it of [...lib.reading, ...lib.listening]) {
      for (const c of it.cards || []) rows.push({ it, c });
    }
    rows.sort((a, b) => String(b.c.created || "").localeCompare(String(a.c.created || "")));
    const cur = this.current();
    this.rows = rows;
    if (cur) {
      const i = rows.findIndex((x) => x.c.id === cur.c.id);
      this.index = i >= 0 ? i : Math.min(this.index, rows.length - 1);
    }
    this.render();
  }
  step(d) {
    const next = this.index + d;
    if (next < 0 || next >= this.rows.length) return;
    this.index = next;
    this.render();
  }
  start() {
    this.stop();
    this.playing = true;
    const ms = Math.max(3, Number(this.plugin.settings.cardAutoSec) || 15) * 1e3;
    this.timer = window.setInterval(() => {
      if (this.index >= this.rows.length - 1) {
        this.stop();
        new import_obsidian.Notice("\u5DF2\u5230\u6700\u540E\u4E00\u5F20");
        this.render();
        return;
      }
      this.index += 1;
      this.render();
    }, ms);
  }
  stop() {
    this.playing = false;
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
  }
  togglePlay() {
    if (this.playing) {
      this.stop();
      this.render();
    } else if (this.rows.length > 1) {
      this.start();
      this.render();
    }
  }
};
var PromptCatalogModal = class extends import_obsidian.Modal {
  onOpen() {
    this.modalEl.addClass("elc-prompt-modal");
    const el = this.contentEl;
    el.addClass("elc-prompts");
    this.titleEl.setText("AI \u63D0\u793A\u8BCD");
    el.createEl("div", {
      cls: "elc-prompts-hint",
      text: "\u4E0B\u9762\u662F\u63D2\u4EF6\u5F53\u524D\u5B9E\u9645\u53D1\u9001\u7ED9\u6A21\u578B\u7684\u5185\u5BB9\uFF1B\u7B2C\u4E8C\u5757\u662F\u586B\u5165\u771F\u5B9E\u53D8\u91CF\u540E\u7684\u6837\u5B50\uFF0C\u6B63\u5F0F\u8C03\u7528\u65F6\u66FF\u6362\u6210\u4F60\u7684\u6587\u7AE0\u3001\u8BCD\u6761\u6216\u7591\u95EE\u3002"
    });
    for (const def of PROMPT_CATALOG) {
      const p = buildPrompt(def.id, def.sample || {});
      const card = el.createEl("div", { cls: "elc-prompt-card" });
      const head = card.createEl("div", { cls: "elc-prompt-head" });
      head.createEl("div", { cls: "elc-prompt-title", text: def.title });
      const meta = head.createEl("div", { cls: "elc-prompt-meta" });
      meta.createEl("span", { text: def.where });
      meta.createEl("span", { text: `\u6E29\u5EA6 ${p.temperature}` });
      meta.createEl("span", { text: p.cfg === "script" ? "\u6A21\u578B\uFF1A\u6717\u8BFB\u7A3F\u914D\u7F6E" : "\u6A21\u578B\uFF1A\u4E3B AI \u914D\u7F6E" });
      const copy = head.createEl("button", { cls: "elc-btn elc-prompt-copy", text: "\u590D\u5236" });
      copy.onclick = async () => {
        const text = `\u3010${def.title}\u3011
\u7528\u4E8E\uFF1A${def.where}
\u6E29\u5EA6\uFF1A${p.temperature}
\u6A21\u578B\uFF1A${p.cfg === "script" ? "\u6717\u8BFB\u7A3F\u914D\u7F6E\uFF08\u7559\u7A7A\u5219\u7528\u4E3B\u914D\u7F6E\uFF09" : "\u4E3B AI \u914D\u7F6E"}

[System]
${p.system}

[User \u793A\u4F8B]
${p.user}`;
        try {
          await navigator.clipboard.writeText(text);
          copy.setText("\u5DF2\u590D\u5236");
          setTimeout(() => copy.setText("\u590D\u5236"), 1200);
        } catch (e) {
          new import_obsidian.Notice("\u590D\u5236\u5931\u8D25\uFF0C\u53EF\u624B\u52A8\u9009\u4E2D\u6587\u672C");
        }
      };
      card.createEl("div", { cls: "elc-prompt-label", text: "System" });
      card.createEl("pre", { cls: "elc-prompt-pre", text: p.system });
      card.createEl("div", { cls: "elc-prompt-label", text: "User\uFF08\u793A\u4F8B\u53D8\u91CF\uFF09" });
      card.createEl("pre", { cls: "elc-prompt-pre", text: p.user });
    }
  }
  onClose() {
    this.contentEl.empty();
  }
};
var ImportModal = class extends import_obsidian.Modal {
  constructor(app, plugin, kind = "reading", onDone = null) {
    super(app);
    this.plugin = plugin;
    this.kind = kind;
    this.onDone = onDone;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("elc-import");
    try {
      contentEl.createEl("div", { cls: "elc-modal-word", text: "\u5BFC\u5165\u65B0\u6750\u6599" });
      const state = { type: this.kind, seq: "", title: "", source: "\u5B66\u4E60\u8D44\u6599", audio: "", body: "", ai: !!this.plugin.settings.aiKey };
      let audioRow = null;
      let tools = null;
      const syncType = () => {
        const listening = state.type === "listening";
        if (audioRow) audioRow.settingEl.style.display = listening ? "" : "none";
        if (tools) tools.style.display = listening ? "" : "none";
        txt(hint, listening ? "\u7EAF\u6587\u672C\u53EF\u76F4\u63A5\u5BFC\u5165\uFF1B\u6709\u97F3\u9891\u6587\u4EF6\u53EF\u586B\u8DEF\u5F84\u3002" : "\u6309\u7A7A\u884C\u5206\u6BB5\uFF0C\u7C98\u8D34\u539F\u6587\u5373\u53EF\u3002");
      };
      new import_obsidian.Setting(contentEl).setName("\u7C7B\u578B").addDropdown(
        (d) => d.addOption("reading", "\u9605\u8BFB").addOption("listening", "\u542C\u529B").setValue(state.type).onChange((v) => {
          state.type = v;
          if (!v || v === "reading") state.audio = "";
          syncType();
        })
      );
      new import_obsidian.Setting(contentEl).setName("\u7F16\u53F7").setDesc("\u5217\u8868\u6309\u5B83\u6392\u5E8F\uFF0C\u4F8B\u5982 4-2-2 \u6216 01\uFF1B\u7559\u7A7A\u5219\u6392\u5230\u6700\u540E").addText((t) => t.setPlaceholder("4-2-2").onChange((v) => state.seq = v.trim()));
      let titleInput = null;
      const titleRow = new import_obsidian.Setting(contentEl).setName("\u6807\u9898").setDesc("\u7559\u7A7A\u5219\u7528 AI \u6309\u6B63\u6587\u751F\u6210\uFF1B\u6CA1\u914D\u6A21\u578B\u5C31\u53D6\u9996\u53E5").addText((t) => {
        titleInput = t.inputEl;
        t.setPlaceholder("\u4F8B\u5982 The Lost City of Atlantis").onChange((v) => state.title = v.trim());
      });
      titleRow.addButton((b) => {
        b.setButtonText("AI \u751F\u6210").onClick(async () => {
          const body = state.body.trim();
          if (!body) return new import_obsidian.Notice("\u5148\u7C98\u8D34\u6B63\u6587");
          b.setDisabled(true);
          b.setButtonText("\u751F\u6210\u4E2D\u2026");
          try {
            let t = "";
            try {
              t = await this.plugin.aiTitle(body);
            } catch (e) {
              t = "";
            }
            if (!t) t = guessTitle(body);
            state.title = t;
            if (titleInput) titleInput.value = t;
          } finally {
            b.setDisabled(false);
            b.setButtonText("AI \u751F\u6210");
          }
        });
      });
      new import_obsidian.Setting(contentEl).setName("\u6765\u6E90").addText((t) => t.setPlaceholder("\u5B66\u4E60\u8D44\u6599").setValue("\u5B66\u4E60\u8D44\u6599").onChange((v) => state.source = v.trim() || "\u5B66\u4E60\u8D44\u6599"));
      let audioInput = null;
      const pickInput = document.createElement("input");
      pickInput.type = "file";
      pickInput.accept = "audio/*,.mp3,.m4a,.wav,.ogg,.aac";
      pickInput.style.display = "none";
      pickInput.onchange = async () => {
        const file = pickInput.files && pickInput.files[0];
        if (!file) return;
        const hintEl = contentEl.querySelector(".elc-import-hint");
        try {
          new import_obsidian.Notice(`\u6B63\u5728\u590D\u5236 ${file.name} \u2026`);
          const rel = await this.plugin.saveAudioFile(file);
          state.audio = rel;
          state.duration = await readAudioDuration(file);
          if (audioInput) audioInput.value = rel;
          if (hintEl) hintEl.setText(`\u5DF2\u9009\u4E2D\uFF1A${rel}${state.duration ? ` \xB7 ${Math.floor(state.duration / 60)}:${String(state.duration % 60).padStart(2, "0")}` : ""}`);
          new import_obsidian.Notice("\u97F3\u9891\u5DF2\u653E\u5165 listening/audio");
        } catch (e) {
          new import_obsidian.Notice(`\u590D\u5236\u97F3\u9891\u5931\u8D25\uFF1A${e.message || e}`);
        } finally {
          pickInput.value = "";
        }
      };
      contentEl.appendChild(pickInput);
      audioRow = new import_obsidian.Setting(contentEl).setName("\u97F3\u9891").setDesc("\u70B9\u300C\u9009\u62E9\u6587\u4EF6\u300D\u4ECE\u7535\u8111\u6311\uFF0C\u6216\u624B\u586B\u76F8\u5BF9\u8DEF\u5F84").addText((t) => {
        audioInput = t.inputEl;
        t.setPlaceholder("audio/xxx.mp3").onChange((v) => state.audio = v.trim());
      });
      audioRow.addButton((b) => {
        b.setButtonText("\u9009\u62E9\u6587\u4EF6").onClick(() => pickInput.click());
      });
      const hint = contentEl.createEl("div", { cls: "elc-import-hint", text: "" });
      let ta = null;
      tools = contentEl.createEl("div", { cls: "elc-import-tools" });
      const fmtBtn = tools.createEl("button", { cls: "elc-btn", text: "\u683C\u5F0F\u5316\u539F\u6587" });
      fmtBtn.title = "\u53BB\u6389\u9898\u53F7\u3001Qxx \u6807\u8BB0\u3001\u65F6\u95F4\u6233\uFF0C\u6BCF\u4E2A\u6761\u76EE\u5355\u72EC\u6210\u6BB5";
      fmtBtn.onclick = () => {
        const before = ta.value.trim();
        if (!before) return new import_obsidian.Notice("\u5148\u7C98\u8D34\u542C\u529B\u539F\u6587");
        const after = formatListeningText(before);
        ta.value = after;
        state.body = after;
        new import_obsidian.Notice(`\u5DF2\u683C\u5F0F\u5316\uFF1A${after.split("\n\n").length} \u6BB5`);
      };
      ta = contentEl.createEl("textarea", { cls: "elc-import-body" });
      ta.placeholder = "\u7C98\u8D34\u539F\u6587\uFF0C\u6BB5\u843D\u4E4B\u95F4\u7A7A\u4E00\u884C\u2026";
      ta.oninput = () => state.body = ta.value;
      syncType();
      const aiRow = new import_obsidian.Setting(contentEl).setName("AI \u751F\u6210\u8BD1\u6587").setDesc(this.plugin.settings.aiKey ? "\u7528\u8BBE\u7F6E\u91CC\u914D\u7F6E\u7684\u6A21\u578B\u9010\u6BB5\u5199\u8BD1\u6587" : "\u672A\u914D\u7F6E\u6A21\u578B\uFF1A\u5148\u5728\u8BBE\u7F6E\u91CC\u586B API Key / \u6A21\u578B\uFF0C\u6216\u5148\u53EA\u5BFC\u5165\u539F\u6587").addToggle(
        (t) => t.setValue(state.ai).setDisabled(!this.plugin.settings.aiKey).onChange((v) => state.ai = v)
      );
      aiRow.settingEl.toggleClass("is-disabled", !this.plugin.settings.aiKey);
      const status = contentEl.createEl("div", { cls: "elc-import-status", text: "" });
      const actions = contentEl.createEl("div", { cls: "elc-modal-row" });
      const cancel = actions.createEl("button", { cls: "elc-btn", text: "\u53D6\u6D88" });
      cancel.onclick = () => this.close();
      const go = actions.createEl("button", { cls: "elc-btn is-on", text: "\u5BFC\u5165" });
      go.onclick = async () => {
        const body = state.body.trim();
        if (!body) return new import_obsidian.Notice("\u5148\u7C98\u8D34\u6B63\u6587");
        if (state.ai && !this.plugin.settings.aiKey) return new import_obsidian.Notice("\u8FD8\u6CA1\u914D\u7F6E\u6A21\u578B\uFF0C\u628A AI \u5F00\u5173\u5173\u6389\u518D\u5BFC\u5165");
        dis(go, true);
        txt(go, state.ai ? "\u751F\u6210\u4E2D\u2026" : "\u5199\u5165\u4E2D\u2026");
        try {
          if (!state.title) {
            txt(status, "\u751F\u6210\u6807\u9898\u2026");
            try {
              state.title = await this.plugin.aiTitle(body);
            } catch (e) {
              state.title = "";
            }
            if (!state.title) state.title = guessTitle(body);
            if (titleInput) titleInput.value = state.title;
          }
          const paragraphs = splitParagraphs(body);
          const material = {
            id: `custom-${Date.now()}`,
            seq: state.seq,
            title: state.title,
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
            duration: state.duration || 0,
            source: state.source || "\u5B66\u4E60\u8D44\u6599",
            created: Date.now(),
            paragraphs,
            translations: [],
            sentenceTranslations: [],
            vocab: [],
            quiz: [],
            alignment: {}
          };
          if (state.ai) {
            this.plugin.currentImportTitle = state.title;
            await this.plugin.aiRunPipeline(material, {
              withVocab: false,
              onProgress: (msg) => txt(status, msg)
            });
          }
          if (state.type === "listening" && state.audio) {
            try {
              const renamed = await this.plugin.renameAudio(state.audio, state.title);
              if (renamed !== state.audio) {
                state.audio = renamed;
                if (audioInput) audioInput.value = renamed;
                contentEl.querySelector(".elc-import-hint")?.setText(`\u97F3\u9891\u5DF2\u6309\u6807\u9898\u91CD\u547D\u540D\uFF1A${renamed}`);
              }
            } catch (e) {
              console.warn("[elc] \u91CD\u547D\u540D\u97F3\u9891\u5931\u8D25", e);
            }
          }
          const path = await this.plugin.writeMaterial(material, state.type, state.audio);
          new import_obsidian.Notice(`\u5DF2\u5BFC\u5165\uFF1A${path}`);
          this.close();
          await this.plugin.loadLibrary(true);
          if (this.onDone) this.onDone(path);
        } catch (e) {
          console.error("[elc] import failed", e);
          txt(status, `\u5931\u8D25\uFF1A${e.message || e}`);
          this.plugin.logError(e);
          new import_obsidian.Notice(`\u5BFC\u5165\u5931\u8D25\uFF1A${e.message || e}`);
          dis(go, false);
          txt(go, "\u5BFC\u5165");
        }
      };
    } catch (e) {
      this.plugin.logError(e);
      new import_obsidian.Notice(`\u5BFC\u5165\u9762\u677F\u51FA\u9519\uFF1A${e.message || e}`);
    }
  }
  onClose() {
    this.contentEl.empty();
  }
};
var AlignModal = class extends import_obsidian.Modal {
  constructor(app, plugin, material, onDone = null) {
    super(app);
    this.plugin = plugin;
    this.material = material;
    this.onDone = onDone;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("elc-align");
    contentEl.createEl("div", { cls: "elc-modal-word", text: "\u81EA\u52A8\u5BF9\u9F50\uFF08whisper\uFF09" });
    contentEl.createEl("div", {
      cls: "elc-import-hint",
      text: "\u9996\u6B21\u8FD0\u884C\u8981\u4E0B\u8F7D whisper \u4F9D\u8D56\u4E0E\u6A21\u578B\uFF08base.en \u2248150MB\uFF09\uFF0C\u53EF\u80FD\u51E0\u5206\u949F\uFF1B\u540C\u4E00\u97F3\u9891\u518D\u6B21\u5BF9\u9F50\u4F1A\u547D\u4E2D\u7F13\u5B58\u3002"
    });
    this.logEl = contentEl.createEl("pre", { cls: "elc-align-log" });
    this.status = contentEl.createEl("div", { cls: "elc-import-status", text: "\u51C6\u5907\u4E2D\u2026" });
    const row = contentEl.createEl("div", { cls: "elc-modal-row" });
    this.btn = row.createEl("button", { cls: "elc-btn is-danger", text: "\u505C\u6B62" });
    this.btn.onclick = () => {
      if (this.running) this.stop();
      else this.close();
    };
    this.start();
  }
  log(line) {
    this.logEl.textContent += `${line}
`;
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }
  async start() {
    this.running = true;
    txt(this.status, "\u8FD0\u884C\u4E2D\u2026");
    try {
      const r = await this.plugin.runAlignment(this.material, {
        onLog: (l) => this.log(l),
        onChild: (c) => this.child = c
      });
      txt(this.status, `\u5B8C\u6210\uFF1A${r.aligned}/${r.total} \u53E5\u5DF2\u5BF9\u9F50`);
      this.log(`done: ${r.aligned}/${r.total}`);
      this.running = false;
      txt(this.btn, "\u5173\u95ED");
      this.btn.removeClass("is-danger");
      if (this.onDone) await this.onDone();
    } catch (e) {
      this.running = false;
      txt(this.status, `\u5931\u8D25\uFF1A${e.message}`);
      this.log(`! ${e.message}`);
      txt(this.btn, "\u5173\u95ED");
      this.btn.removeClass("is-danger");
      new import_obsidian.Notice(`\u5BF9\u9F50\u5931\u8D25\uFF1A${e.message}`);
      this.plugin.logError(e);
    }
  }
  stop() {
    try {
      if (this.child) this.child.kill("SIGTERM");
    } catch (e) {
    }
    txt(this.status, "\u5DF2\u505C\u6B62");
    this.running = false;
  }
  onClose() {
    if (this.running) this.stop();
    this.contentEl.empty();
  }
};
var guessTitle = (text) => {
  const flat = String(text || "").replace(/\s+/g, " ").trim();
  if (!flat) return "\u672A\u547D\u540D\u6750\u6599";
  const first = flat.split(/(?<=[.!?。！？])\s*/)[0] || flat;
  const cut = first.length > 34 ? first.slice(0, 34).trim() : first;
  return cut.replace(/[，,、;；:：]+$/, "") || "\u672A\u547D\u540D\u6750\u6599";
};
var readAudioDuration = (file) => new Promise((resolve) => {
  const url = URL.createObjectURL(file);
  const a = new Audio();
  a.preload = "metadata";
  const done = (v) => {
    URL.revokeObjectURL(url);
    resolve(v);
  };
  a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? Math.round(a.duration) : 0);
  a.onerror = () => done(0);
  a.src = url;
});
function formatListeningText(raw) {
  let s = String(raw || "").replace(/\r\n?/g, "\n");
  s = s.replace(/^[ \t]*-{3,}[ \t]*$/gm, "");
  s = s.replace(/^[ \t]*(\d{1,3})[.、)．][ \t]*$/gm, "\n");
  s = s.replace(/^[ \t]*(\d{1,3})[.、)．][ \t]+/gm, "\n");
  s = s.replace(/^[ \t]*\[?\d{1,2}:\d{2}(?::\d{2})?\]?[ \t]*/gm, "\n");
  s = s.replace(/[（(]?[ \t]*Q[ \t]*\d{1,3}[ \t]*[)）]?(?:[ \t]*[、,，/][ \t]*Q[ \t]*\d{1,3}[ \t]*[)）]?)*/g, " ");
  s = s.replace(/([A-Za-z])[ \t]+-[ \t]*([A-Za-z])/g, "$1-$2");
  const blocks = s.split(/\n{2,}/).map(
    (b) => b.split("\n").map((l) => l.trim()).filter(Boolean).join(" ").replace(/[ \t]{2,}/g, " ").replace(/[ \t]+([,.!?;:，。！？；：”’])/g, "$1").trim()
  ).filter(Boolean);
  return blocks.join("\n\n");
}
function splitParagraphs(body) {
  const cleaned = String(body).replace(/^#\s+.*$/m, "").replace(/^##\s*¶\d+\s*/gm, "").replace(/^>\s*译：.*$/gm, "").replace(/<!--[\s\S]*?-->/g, "");
  const chunks = cleaned.split(/\n{2,}/).map((s) => s.replace(/\s+\n/g, "\n").trim()).filter(Boolean);
  const out = [];
  for (const c of chunks) {
    if (c.length > 1200) {
      const parts = c.match(/[^.!?]+[.!?]+["'”)]?\s*/g) || [c];
      let buf = "";
      for (const s of parts) {
        if ((buf + s).length > 500) {
          if (buf) out.push(buf.trim());
          buf = s;
        } else buf += s;
      }
      if (buf.trim()) out.push(buf.trim());
    } else out.push(c);
  }
  return out.map((text, i) => ({ id: i + 1, label: `\u7B2C ${i + 1} \u6BB5`, theme: "", text }));
}
var ElcPlugin = class extends import_obsidian.Plugin {
  async onload() {
    try {
      const fs = require("fs");
      const base = this.app.vault.adapter.getBasePath ? this.app.vault.adapter.getBasePath() : "";
      const dir = `${base}/_elc`;
      if (fs.existsSync(dir)) fs.writeFileSync(`${dir}/loaded.txt`, `${(/* @__PURE__ */ new Date()).toISOString()} ${this.manifest.version}`);
    } catch (e) {
    }
    await this.loadSettings();
    this.audio = null;
    this.audioSrc = null;
    this.rate = 1;
    this.library = { reading: [], listening: [], loadedAt: 0 };
    this.favorites = [];
    this.progress = null;
    this.registerView(VIEW_TYPE, (leaf) => new ElcView(leaf, this));
    this.addRibbonIcon("book-open", "\u82F1\u8BED\u5B66\u4E60\u4E2D\u5FC3", () => this.activateView());
    this.addCommand({ id: "open-center", name: "\u6253\u5F00\u82F1\u8BED\u5B66\u4E60\u4E2D\u5FC3", callback: () => this.activateView() });
    this.addCommand({
      id: "import-material",
      name: "\u5BFC\u5165\u9605\u8BFB / \u542C\u529B\u6750\u6599",
      callback: () => new ImportModal(this.app, this, "reading", () => this.activateView()).open()
    });
    this.addCommand({
      id: "refresh-library",
      name: "\u91CD\u65B0\u8BFB\u53D6 Markdown \u6750\u6599",
      callback: async () => {
        await this.loadLibrary(true);
        new import_obsidian.Notice("\u5DF2\u91CD\u65B0\u8BFB\u53D6");
      }
    });
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file.path.startsWith(this.base("reading")) || file.path.startsWith(this.base("listening")) || file.basename === "\u751F\u8BCD\u672C") {
          this.library.loadedAt = 0;
        }
      })
    );
    this.addSettingTab(new ElcSettingTab(this.app, this));
  }
  onunload() {
  }
  base(sub) {
    const root = (this.settings.dataRoot || "").trim().replace(/^\/+|\/+$/g, "");
    return root ? `${root}/${sub}` : sub;
  }
  async activateView() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
  }
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  /* ---------------- 学习进度 / 复习 ---------------- */
  progressPath() {
    return `${this.base("_elc")}/progress.json`;
  }
  reviewLogPath() {
    return `${this.base("_elc")}/review-log.jsonl`;
  }
  async loadProgress(force = false) {
    if (!force && this.progress) return this.progress;
    let data = { version: 1, items: {} };
    try {
      const p = this.progressPath();
      if (await this.app.vault.adapter.exists(p)) {
        const j = JSON.parse(await this.app.vault.adapter.read(p));
        if (j && j.items) data = j;
      }
    } catch (e) {
      console.warn("[elc] \u8FDB\u5EA6\u6587\u4EF6\u8BFB\u53D6\u5931\u8D25", e);
    }
    this.progress = data;
    return data;
  }
  async saveProgress() {
    await this.ensureDir(this.base("_elc"));
    await this.app.vault.adapter.write(
      this.progressPath(),
      JSON.stringify(this.progress || { version: 1, items: {} }, null, 1)
    );
  }
  progressKey(item) {
    return String(item.seq || item.path || item.id || item.title || "");
  }
  async progressOf(item) {
    const data = await this.loadProgress();
    const key = this.progressKey(item);
    return { key, status: "new", level: 0, ...data.items[key] || {} };
  }
  // new | due | overdue | later | archived
  reviewState(rec) {
    if (!rec || !rec.status || rec.status === "new") return "new";
    if (rec.status === "archived") return "archived";
    if (!rec.dueAt) return "later";
    const diff = dayDiff(Date.now(), rec.dueAt);
    if (diff > 0) return "overdue";
    if (diff === 0) return "due";
    return "later";
  }
  async updateProgress(item, patch) {
    const data = await this.loadProgress();
    const key = this.progressKey(item);
    const prev = data.items[key] || {};
    data.items[key] = {
      ...prev,
      ...patch,
      key,
      path: item.path,
      title: item.title,
      type: item.type || "reading",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    await this.saveProgress();
    return data.items[key];
  }
  async setLearned(item, on = true) {
    const rec = await this.progressOf(item);
    if (!on) {
      return this.updateProgress(item, { status: "new", level: 0, dueAt: null, learnedAt: null, lastAt: null });
    }
    const level = rec.status === "new" ? 0 : Number(rec.level || 0);
    return this.updateProgress(item, {
      status: rec.status === "archived" ? "archived" : "learned",
      learnedAt: rec.learnedAt || (/* @__PURE__ */ new Date()).toISOString(),
      level,
      lapses: Number(rec.lapses || 0),
      rounds: Number(rec.rounds || 0),
      wrong: rec.wrong || [],
      dueAt: new Date(Date.now() + (REVIEW_INTERVALS[Math.min(level, REVIEW_INTERVALS.length - 1)] || 1) * DAY).toISOString()
    });
  }
  async finishRound(item, { total, correct, wrong = [] }) {
    const rec = await this.progressOf(item);
    const prevLevel = Number(rec.level || 0);
    const pass = total > 0 && correct / total >= PASS_LINE;
    const level = pass ? Math.min(REVIEW_INTERVALS.length, prevLevel + 1) : Math.max(0, prevLevel - 1);
    const archived = pass && level >= REVIEW_INTERVALS.length;
    const dueAt = archived ? null : new Date(Date.now() + (REVIEW_INTERVALS[Math.min(level, REVIEW_INTERVALS.length - 1)] || 1) * DAY).toISOString();
    await this.updateProgress(item, {
      status: archived ? "archived" : "reviewing",
      level,
      dueAt,
      lastAt: (/* @__PURE__ */ new Date()).toISOString(),
      lastScore: total ? Math.round(correct / total * 100) : 0,
      lapses: Number(rec.lapses || 0) + (pass ? 0 : 1),
      rounds: Number(rec.rounds || 0) + 1,
      wrong: wrong.slice(0, 20)
    });
    await this.appendReviewLog({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      key: this.progressKey(item),
      title: item.title,
      type: item.type,
      total,
      correct
    });
    await this.appendDailyReview({ item, total, correct, pass, level, dueAt, wrong });
    return { level, prevLevel, pass, archived, dueAt };
  }
  async appendDailyReview({ item, total, correct, pass, level, dueAt, wrong = [] }) {
    try {
      const now = /* @__PURE__ */ new Date();
      const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const day = `${ym}-${String(now.getDate()).padStart(2, "0")}`;
      const dir = `${this.base("\u590D\u4E60")}/${ym}`;
      const file = `${dir}/${day}.md`;
      await this.ensureDir(dir);
      let text = "";
      if (await this.app.vault.adapter.exists(file)) text = await this.app.vault.adapter.read(file);
      if (!text.trim()) text = `# ${day} \u590D\u4E60\u8BB0\u5F55

> \u7531\u63D2\u4EF6\u81EA\u52A8\u8FFD\u52A0\uFF0C\u4E00\u5929\u4E00\u7BC7\u3002
`;
      const head = `## ${item.seq ? `${item.seq} \xB7 ` : ""}${item.title}`;
      const score = total ? Math.round(correct / total * 100) : 0;
      const line = `- ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} \xB7 ${correct}/${total} \xB7 ${score} \u5206 \xB7 ${pass ? "\u901A\u8FC7" : "\u672A\u8FC7"}\uFF08\u7B2C ${level + 1} \u7EA7\uFF09${dueAt ? ` \xB7 \u4E0B\u6B21 ${fmtDay(dueAt)}` : " \xB7 \u5DF2\u5F52\u6863"}`;
      const wrongLine = wrong.length ? [`- \u9519\u8BCD\uFF1A${[...new Set(wrong)].join("\u3001")}`] : [];
      text = `${text.replace(/\s*$/, "")}

${head}

${[line, ...wrongLine].join("\n")}
`;
      await this.app.vault.adapter.write(file, text);
    } catch (e) {
      console.warn("[elc] \u590D\u4E60\u5F52\u6863\u5199\u5165\u5931\u8D25", e);
    }
  }
  async appendReviewLog(entry) {
    try {
      const p = this.reviewLogPath();
      await this.ensureDir(this.base("_elc"));
      let prev = "";
      if (await this.app.vault.adapter.exists(p)) prev = await this.app.vault.adapter.read(p);
      await this.app.vault.adapter.write(p, `${prev}${JSON.stringify(entry)}
`);
    } catch (e) {
      console.warn("[elc] \u590D\u4E60\u65E5\u5FD7\u5199\u5165\u5931\u8D25", e);
    }
  }
  async readReviewLog() {
    try {
      const p = this.reviewLogPath();
      if (!await this.app.vault.adapter.exists(p)) return [];
      return (await this.app.vault.adapter.read(p)).split("\n").filter(Boolean).map((l) => {
        try {
          return JSON.parse(l);
        } catch (e) {
          return null;
        }
      }).filter(Boolean);
    } catch (e) {
      return [];
    }
  }
  async reviewQueue() {
    const lib = await this.loadLibrary();
    const data = await this.loadProgress();
    const out = { due: [], later: [], archived: [], fresh: [] };
    for (const it of [...lib.reading, ...lib.listening]) {
      const rec = data.items[this.progressKey(it)];
      const state = this.reviewState(rec);
      const row = { item: it, rec: rec || { status: "new" }, state };
      if (state === "new") out.fresh.push(row);
      else if (state === "archived") out.archived.push(row);
      else if (state === "due" || state === "overdue") out.due.push(row);
      else out.later.push(row);
    }
    const byDue = (a, b) => String(a.rec.dueAt || "").localeCompare(String(b.rec.dueAt || ""));
    out.due.sort(byDue);
    out.later.sort(byDue);
    return out;
  }
  /* ---------------- 出题 ---------------- */
  async saveQuiz(item, quiz) {
    item.quiz = quiz;
    const esc = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/[\r\n]+/g, " ");
    const rows = quiz.map((q) => [
      q.id || "",
      q.type === "tf" ? "tf" : "mc",
      esc(q.question),
      (q.options || []).map(esc).join(" / "),
      esc(q.answer),
      esc(q.quote || ""),
      esc(q.analysis || "")
    ]);
    const block = [
      "<!-- elc:quiz -->",
      "| id | type | question | options | answer | quote | analysis |",
      "| --- | --- | --- | --- | --- | --- | --- |",
      ...rows.map((r) => `| ${r.join(" | ")} |`),
      "<!-- /elc:quiz -->"
    ].join("\n");
    let text = await this.app.vault.adapter.read(item.path);
    const re = /<!-- elc:quiz -->[\s\S]*?<!-- \/elc:quiz -->/;
    text = re.test(text) ? text.replace(re, block) : `${text.replace(/\s*$/, "")}

${block}
`;
    await this.app.vault.adapter.write(item.path, text);
    this.library.loadedAt = 0;
  }
  async retranslateParagraph(item, para) {
    const idx = item.paragraphs.findIndex((x) => String(x.id) === String(para.id));
    const prevText = idx > 0 ? item.paragraphs[idx - 1].text : "";
    this.currentImportTitle = item.title;
    const r = await this.aiTranslateOne({ id: para.id, text: para.text }, prevText, null);
    const md = await this.app.vault.adapter.read(item.path);
    const next = setParagraphTranslation(md, para.id, r.zh, r.theme);
    if (next !== md) await this.app.vault.adapter.write(item.path, next);
    const cur = (item.translations || []).find((t) => String(t.paragraphId) === String(para.id));
    if (cur) cur.zh = r.zh;
    else (item.translations = item.translations || []).push({ paragraphId: para.id, zh: r.zh });
    if (r.theme) {
      const target = item.paragraphs.find((x) => String(x.id) === String(para.id));
      if (target) target.theme = r.theme;
    }
    this.library.loadedAt = 0;
    return r.zh;
  }
  async saveNotes(item, text) {
    const body = String(text ?? "").replace(/\r\n/g, "\n");
    item.notes = body.trim();
    const md = await this.app.vault.adapter.read(item.path);
    const next = setNotesBlock(md, body);
    if (next !== md) await this.app.vault.adapter.write(item.path, next);
    this.library.loadedAt = 0;
  }
  async aiQuiz(item, n = 8) {
    const full = item.paragraphs.map((p) => `[\xB6${p.id}] ${p.text}`).join("\n\n");
    let body = full;
    if (full.length > 7e3 && item.paragraphs.length) {
      const per = Math.max(200, Math.floor(7e3 / item.paragraphs.length) - 10);
      body = item.paragraphs.map((p) => `[\xB6${p.id}] ${p.text.length > per ? `${p.text.slice(0, per)}\u2026` : p.text}`).join("\n\n");
    }
    const words = (item.vocab || []).slice(0, 40).map((v) => `${v.word}${v.pos ? ` (${v.pos})` : ""}: ${v.meaning || ""}`).join("\n");
    const { system: sys, user, temperature, cfg } = buildPrompt("quiz", { title: item.title, body, words, n });
    const raw = await this.aiChat(
      [
        { role: "system", content: sys },
        { role: "user", content: user }
      ],
      temperature,
      cfg === "script" ? this.scriptAiCfg() : null
    );
    const arr = parseJsonArray(raw);
    if (!Array.isArray(arr)) throw new Error(`\u6A21\u578B\u6CA1\u8FD4\u56DE\u9898\u76EE\u6570\u7EC4\uFF1A${String(raw).slice(0, 60)}`);
    const letters = ["A", "B", "C", "D"];
    const normQ = (s) => String(s || "").toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
    const bodyNorm = normQ(body);
    const quoteOk = (q) => normQ(q).split("\u2026").map((x) => x.trim()).some((x) => x.length >= 6 && bodyNorm.includes(x));
    return arr.map((q, i) => {
      const type = q.type === "tf" ? "tf" : "mc";
      let options = Array.isArray(q.options) ? [...new Set(q.options.map((o) => String(o).trim()).filter(Boolean))] : [];
      let answer = String(q.answer || "").trim();
      if (type === "tf") {
        options = ["T", "F"];
        const v = answer.toUpperCase();
        answer = /^(T|TRUE|对|正确)$/.test(v) ? "T" : "F";
        if (!/^(T|F)$/.test(answer)) return null;
      } else {
        if (options.length !== 4) return null;
        if (!letters.includes(answer.toUpperCase())) {
          const idx = options.findIndex((o) => o === answer);
          if (idx < 0) return null;
          answer = letters[idx];
        } else answer = answer.toUpperCase();
      }
      const question = String(q.question || "").trim();
      if (!question) return null;
      const quote = String(q.quote || "").trim();
      return {
        id: `q${i + 1}`,
        type,
        question,
        options,
        answer,
        quote: quoteOk(quote) ? quote : "",
        analysis: String(q.analysis || "").trim()
      };
    }).filter(Boolean).slice(0, n);
  }
  // AI 不可用时的兜底：纯词义四选一，保证复习不中断
  localQuiz(item, n = 8) {
    const pool = (item.vocab || []).filter((v) => v.word && v.meaning);
    pool.sort((a, b) => (a.word.includes(" ") ? 1 : 0) - (b.word.includes(" ") ? 1 : 0));
    const gloss = (v) => String(v.meaning || "").split(/[；;，,]/)[0].trim();
    const all = pool.map(gloss).filter(Boolean);
    const out = [];
    for (const v of shuffle(pool)) {
      if (out.length >= n) break;
      const right = gloss(v);
      const others = shuffle([...new Set(all.filter((m) => m && m !== right))]).slice(0, 3);
      if (!right || others.length < 3) continue;
      const opts = shuffle([right, ...others]);
      const sentence = (item.paragraphs || []).flatMap((p) => String(p.text).split("\n")).find((s) => new RegExp(`\\b${v.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(s));
      out.push({
        id: `q${out.length + 1}`,
        type: "mc",
        question: `\u201C${v.word}\u201D \u7684\u610F\u601D\u662F\uFF1F`,
        options: opts,
        answer: String.fromCharCode(65 + opts.indexOf(right)),
        quote: sentence || "",
        analysis: `${v.word} ${v.pos || ""} ${right}`
      });
    }
    return out;
  }
  async ensureQuiz(item, n = 8) {
    if ((item.quiz || []).length >= 4) return { quiz: item.quiz.slice(0, n), from: "cache" };
    let quiz = [];
    let why = "";
    try {
      quiz = await this.aiQuiz(item, n);
    } catch (e) {
      why = String(e?.message || e);
    }
    if (quiz.length >= 4) {
      await this.saveQuiz(item, quiz);
      return { quiz, from: "ai" };
    }
    const local = this.localQuiz(item, n);
    return { quiz: local, from: "local", why: why || (local.length ? "" : "\u8BCD\u6761\u592A\u5C11\uFF0C\u51FA\u4E0D\u4E86\u9898") };
  }
  async loadLibrary(force = false) {
    if (!force && this.library.loadedAt && Date.now() - this.library.loadedAt < 5e3) return this.library;
    const files = this.app.vault.getMarkdownFiles();
    const readingBase = `${this.base("reading")}/`;
    const listeningBase = `${this.base("listening")}/`;
    const reading = [];
    const listening = [];
    for (const f of files) {
      if (!f.path.startsWith(readingBase) && !f.path.startsWith(listeningBase)) continue;
      const text = await this.app.vault.cachedRead(f);
      let d;
      try {
        d = parseMarkdown(text);
      } catch (e) {
        console.warn("[elc] \u89E3\u6790\u5931\u8D25", f.path, e);
        continue;
      }
      if (!d.id) d.id = f.basename;
      const item = { ...d, path: f.path, mtime: f.stat.mtime };
      if (f.path.startsWith(listeningBase)) listening.push(item);
      else reading.push(item);
    }
    this.library = { reading: reading.sort(seqCmp), listening: listening.sort(seqCmp), loadedAt: Date.now() };
    return this.library;
  }
  favPath() {
    const root = (this.settings.dataRoot || "").trim().replace(/^\/+|\/+$/g, "");
    return root ? `${root}/\u751F\u8BCD\u672C.md` : "\u751F\u8BCD\u672C.md";
  }
  async loadFavorites() {
    const file = this.app.vault.getAbstractFileByPath(this.favPath());
    if (!file) return [];
    this.favorites = parseFavorites(await this.app.vault.read(file));
    return this.favorites;
  }
  async isFavorite(word) {
    await this.loadFavorites();
    return this.favorites.some((f) => f.key === word.toLowerCase());
  }
  async toggleFavorite(entry, sourceTitle) {
    await this.loadFavorites();
    const key = entry.word.toLowerCase();
    const idx = this.favorites.findIndex((f) => f.key === key);
    if (idx >= 0) {
      this.favorites.splice(idx, 1);
      await this.writeFavorites();
      return false;
    }
    this.favorites.unshift({
      key,
      word: entry.word,
      phonetic: entry.phonetic || "",
      meaning: entry.meaning || "",
      articleTitle: sourceTitle || "",
      addedAt: Date.now()
    });
    await this.writeFavorites();
    return true;
  }
  async writeFavorites() {
    const path = this.favPath();
    const generated = favoritesToMarkdown(this.favorites);
    const block = generated.slice(generated.indexOf("<!-- elc:fav -->"), generated.lastIndexOf("<!-- /elc:fav -->") + "<!-- /elc:fav -->".length);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (!existing) {
      await this.app.vault.create(path, generated);
      return;
    }
    const text = await this.app.vault.read(existing);
    const re = /<!-- elc:fav -->[\s\S]*?<!-- \/elc:fav -->/;
    const next = re.test(text) ? text.replace(re, block) : `${text.trimEnd()}

${block}
`;
    await this.app.vault.modify(existing, next);
  }
  async fetchPhonetic(word, force = false) {
    const w = String(word || "").trim();
    if (!/^[A-Za-z][A-Za-z'-]*$/.test(w)) return "";
    this.phoneticCache = this.phoneticCache || {};
    const key = w.toLowerCase();
    if (!force && key in this.phoneticCache) return this.phoneticCache[key];
    try {
      const res = await (0, import_obsidian.requestUrl)({
        url: `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(w.toLowerCase())}`,
        throw: false
      });
      if (res.status >= 400) return "";
      const arr = res.json;
      if (!Array.isArray(arr)) return "";
      for (const entry of arr) {
        for (const p of entry.phonetics || []) {
          if (p.text) {
            this.phoneticCache[key] = p.text;
            return p.text;
          }
        }
        if (entry.phonetic) {
          this.phoneticCache[key] = entry.phonetic;
          return entry.phonetic;
        }
      }
      this.phoneticCache[key] = "";
    } catch (e) {
    }
    return "";
  }
  async loadDictCache() {
    if (this._dictCache) return this._dictCache;
    this._dictCache = {};
    try {
      const path = `${this.manifest.dir}/dict-cache.json`;
      if (await this.app.vault.adapter.exists(path)) {
        const obj = JSON.parse(await this.app.vault.adapter.read(path));
        if (obj && typeof obj === "object") this._dictCache = obj;
      }
    } catch (e) {
    }
    return this._dictCache;
  }
  async persistDictCache() {
    try {
      await this.app.vault.adapter.write(`${this.manifest.dir}/dict-cache.json`, JSON.stringify(this._dictCache || {}));
    } catch (e) {
    }
  }
  async fetchDict(word, force = false) {
    const w = String(word || "").trim();
    const DAY2 = 864e5;
    if (!/^[A-Za-z][A-Za-z'’-]*(\s+[A-Za-z][A-Za-z'’-]*){0,2}$/.test(w)) return { word: w, miss: true, at: Date.now() };
    const cache = await this.loadDictCache();
    const key = w.toLowerCase();
    const hit = cache[key];
    if (!force && hit && Date.now() - (hit.at || 0) < (hit.miss ? 7 : 90) * DAY2) return hit;
    let out = { word: w, at: Date.now(), miss: true };
    try {
      const res = await (0, import_obsidian.requestUrl)({
        url: `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`,
        throw: false
      });
      if (res.status < 400 && Array.isArray(res.json)) {
        const groups = [];
        let phonetic = "";
        for (const entry of res.json) {
          if (!phonetic) {
            for (const p of entry.phonetics || []) {
              if (p.text) {
                phonetic = p.text;
                break;
              }
            }
            if (!phonetic && entry.phonetic) phonetic = entry.phonetic;
          }
          for (const m of entry.meanings || []) {
            const defs = (m.definitions || []).filter((d) => d && d.definition).slice(0, 4).map((d) => ({ def: d.definition, example: d.example || "" }));
            if (defs.length) groups.push({ pos: m.partOfSpeech || "", defs });
            if (groups.length >= 4) break;
          }
          if (groups.length >= 4) break;
        }
        if (groups.length) out = { word: w, at: Date.now(), phonetic, groups };
      }
    } catch (e) {
    }
    cache[key] = out;
    this.persistDictCache();
    return out;
  }
  async hasVocab(article, word) {
    const lib = await this.loadLibrary(true);
    const hit = [...lib.reading, ...lib.listening].find((a) => a.path === article.path);
    const w = String(word || "").trim().toLowerCase();
    return !!hit && hit.vocab.some((v) => String(v.word).toLowerCase() === w || aliasList(v).some((a) => a.toLowerCase() === w));
  }
  async appendVocab(article, entry) {
    const file = this.app.vault.getAbstractFileByPath(article.path);
    if (!file) throw new Error(`\u627E\u4E0D\u5230\u6587\u4EF6\uFF1A${article.path}`);
    const row = vocabRow(entry);
    const text = await this.app.vault.read(file);
    const re = /<!-- elc:vocab -->[\s\S]*?<!-- \/elc:vocab -->/;
    let next;
    if (re.test(text)) {
      const block = text.match(re)[0];
      const lines = upgradeVocabTable(block.split("\n"));
      lines.splice(lines.length - 1, 0, row);
      next = text.replace(re, lines.join("\n"));
    } else {
      const head = "| word | phonetic | pos | meaning | core | note | category | alias |\n| --- | --- | --- | --- | --- | --- | --- | --- |";
      next = `${text.trimEnd()}

<!-- elc:vocab -->
${head}
${row}
<!-- /elc:vocab -->
`;
    }
    await this.app.vault.modify(file, next);
    this.library.loadedAt = 0;
  }
  async updateVocab(article, entry, oldWord) {
    const file = this.app.vault.getAbstractFileByPath(article.path);
    if (!file) throw new Error(`\u627E\u4E0D\u5230\u6587\u4EF6\uFF1A${article.path}`);
    const row = vocabRow(entry);
    const text = await this.app.vault.read(file);
    const re = /<!-- elc:vocab -->[\s\S]*?<!-- \/elc:vocab -->/;
    if (!re.test(text)) {
      await this.appendVocab(article, entry);
      return;
    }
    const block = text.match(re)[0];
    const lines = upgradeVocabTable(block.split("\n"));
    const target = String(oldWord || entry.word || "").trim().toLowerCase();
    let done = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.startsWith("| ") || line.includes("---")) continue;
      const first = line.split("|")[1];
      if (first && first.trim().replace(/\\\|/g, "|").toLowerCase() === target) {
        lines[i] = row;
        done = true;
        break;
      }
    }
    if (!done) lines.splice(lines.length - 1, 0, row);
    await this.app.vault.modify(file, text.replace(re, lines.join("\n")));
    this.library.loadedAt = 0;
  }
  async deleteVocab(article, word) {
    const file = this.app.vault.getAbstractFileByPath(article.path);
    if (!file) throw new Error(`\u627E\u4E0D\u5230\u6587\u4EF6\uFF1A${article.path}`);
    const text = await this.app.vault.read(file);
    const re = /<!-- elc:vocab -->[\s\S]*?<!-- \/elc:vocab -->/;
    if (!re.test(text)) return false;
    const block = text.match(re)[0];
    const target = String(word || "").trim().toLowerCase();
    const lines = block.split("\n").filter((line) => {
      if (!line.startsWith("| ") || line.includes("---")) return true;
      const first = line.split("|")[1];
      return !(first && first.trim().replace(/\\\|/g, "|").toLowerCase() === target);
    });
    await this.app.vault.modify(file, text.replace(re, lines.join("\n")));
    this.library.loadedAt = 0;
    return true;
  }
  cardBlock(list) {
    return `<!-- elc:cards -->
%%
\`\`\`json
${JSON.stringify(list)}
\`\`\`
%%
<!-- /elc:cards -->`;
  }
  async readCards(article) {
    const file = this.app.vault.getAbstractFileByPath(article.path);
    if (!file) return [];
    const text = await this.app.vault.read(file);
    const m = /<!-- elc:cards -->\n([\s\S]*?)\n<!-- \/elc:cards -->/.exec(text);
    if (!m) return [];
    const raw = m[1].replace(/^%%\s*/, "").replace(/%%\s*$/, "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((c) => c && c.phrase) : [];
    } catch (e) {
      return [];
    }
  }
  async writeCards(article, list) {
    const file = this.app.vault.getAbstractFileByPath(article.path);
    if (!file) throw new Error(`\u627E\u4E0D\u5230\u6587\u4EF6\uFF1A${article.path}`);
    const text = await this.app.vault.read(file);
    const block = this.cardBlock(list);
    const re = /<!-- elc:cards -->[\s\S]*?<!-- \/elc:cards -->/;
    const next = re.test(text) ? text.replace(re, block) : `${text.trimEnd()}

${block}
`;
    await this.app.vault.modify(file, next);
    this.library.loadedAt = 0;
  }
  async appendCard(article, card) {
    const list = await this.readCards(article);
    const rec = { ...card, id: card.id || `c_${Date.now().toString(36)}`, created: card.created || (/* @__PURE__ */ new Date()).toISOString() };
    list.push(rec);
    await this.writeCards(article, list);
    return rec;
  }
  async updateCard(article, card) {
    const list = await this.readCards(article);
    const i = list.findIndex((c) => c.id === card.id);
    if (i < 0) return this.appendCard(article, card);
    list[i] = { ...list[i], ...card, updated: (/* @__PURE__ */ new Date()).toISOString() };
    await this.writeCards(article, list);
    return list[i];
  }
  async deleteCard(article, id) {
    const list = await this.readCards(article);
    await this.writeCards(article, list.filter((c) => c.id !== id));
  }
  async aiExplainCard(phrase, question, context) {
    const { system: sys, user, temperature } = buildPrompt("card", { phrase, question, context });
    const out = await this.aiChat(
      [
        { role: "system", content: sys },
        { role: "user", content: user }
      ],
      temperature
    );
    return String(out || "").trim();
  }
  async aiFillWordCore(word) {
    const { system: sys, user, temperature } = buildPrompt("wordCore", { word });
    const content = await this.aiChat(
      [
        { role: "system", content: sys },
        { role: "user", content: user }
      ],
      temperature
    );
    const raw = String(content).trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("\u6A21\u578B\u6CA1\u8FD4\u56DE\u5408\u6CD5 JSON");
    const data = JSON.parse(m[0]);
    const posMap = { noun: "n", verb: "v", adjective: "adj", adverb: "adv", adverbial: "adv", phrase: "phrase", phr: "phrase" };
    const cleanPos = String(data.pos || "").trim().toLowerCase().replace(/\.+$/, "").split(/[\/,|]/)[0].trim();
    const core = String(data.core || "").split(/[；;]/).map((x) => String(x).replace(/[A-Za-z\s]/g, "").trim()).filter(Boolean).slice(0, 2).join("\uFF1B");
    return { pos: posMap[cleanPos] || cleanPos, core: core.slice(0, 16) };
  }
  async aiFillWord(word, context, title) {
    let base = { pos: "", core: "" };
    try {
      base = await this.aiFillWordCore(word);
    } catch (e) {
      console.warn("[elc] \u8BCD\u5178\u4E49\u5931\u8D25", e);
    }
    const { system: sys, user, temperature } = buildPrompt("fillWord", { word, title, context });
    const content = await this.aiChat(
      [
        { role: "system", content: sys },
        { role: "user", content: user }
      ],
      temperature
    );
    const raw = String(content).trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("\u6A21\u578B\u6CA1\u8FD4\u56DE\u5408\u6CD5 JSON");
    const data = JSON.parse(m[0]);
    const posMap = { noun: "n", verb: "v", adjective: "adj", adverb: "adv", adverbial: "adv", phrase: "phrase", phr: "phrase" };
    const cleanPos = String(data.pos || "").trim().toLowerCase().replace(/\.+$/, "").split(/[\/,|]/)[0].trim();
    const clip = (s, n) => String(s || "").trim().slice(0, n);
    return {
      pos: posMap[cleanPos] || cleanPos || base.pos,
      core: base.core,
      meaning: clip(data.meaning, 12) || base.core.slice(0, 12),
      note: clip(data.note, 50)
    };
  }
  logError(e) {
    try {
      const fs = require("fs");
      const base = this.app.vault.adapter.getBasePath ? this.app.vault.adapter.getBasePath() : "";
      const dir = `${base}/_elc`;
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.appendFileSync(`${dir}/error.log`, `[${(/* @__PURE__ */ new Date()).toISOString()}] ${e && e.stack ? e.stack : e}
`);
    } catch (_) {
    }
    console.error("[elc]", e);
  }
  speak(word, type = 1) {
    try {
      const audio = new Audio(`https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=${type}`);
      audio.play().catch(() => new import_obsidian.Notice("\u53D1\u97F3\u52A0\u8F7D\u5931\u8D25\uFF08\u9700\u8981\u8054\u7F51\uFF09"));
    } catch (e) {
      new import_obsidian.Notice("\u53D1\u97F3\u52A0\u8F7D\u5931\u8D25");
    }
  }
  async ttsUrl(text, voice) {
    const basePath = this.app.vault.adapter.getBasePath ? this.app.vault.adapter.getBasePath() : "";
    if (!basePath) throw new Error("\u5F53\u524D vault \u4E0D\u5728\u672C\u5730\u6587\u4EF6\u7CFB\u7EDF\u4E0A\uFF0C\u65E0\u6CD5\u751F\u6210\u672C\u5730\u8BED\u97F3");
    const rate = this.settings.ttsRate || "+0%";
    const dir = `${this.base("_elc")}/tts`;
    const hash = hashText(`${voice}|${rate}|${text}`);
    const rel = `${dir}/${hash}.mp3`;
    if (!this.app.vault.getAbstractFileByPath(rel)) {
      await this.ensureDir(dir);
      const scriptRel = `${this.manifest.dir}/tts-edge.py`;
      if (!await this.app.vault.adapter.exists(scriptRel)) throw new Error("\u7F3A\u5C11 tts-edge.py\uFF1A\u91CD\u65B0\u6784\u5EFA\u63D2\u4EF6");
      const txtRel = `${dir}/${hash}.txt`;
      await this.app.vault.adapter.write(txtRel, text);
      const cmd = String(this.settings.ttsCmd || "").trim();
      const parts = (cmd.match(/(?:[^\s"]+|"[^"]*")+/g) || []).map((x) => x.replace(/"/g, ""));
      if (!parts.length) throw new Error("\u8BBE\u7F6E\u91CC\u6CA1\u586B TTS \u547D\u4EE4");
      const args = [
        ...parts.slice(1),
        `${basePath}/${scriptRel}`,
        "--text-file",
        `${basePath}/${txtRel}`,
        "--voice",
        voice,
        "--rate",
        rate,
        "--out",
        `${basePath}/${rel}`
      ];
      const { spawn } = require("child_process");
      const env = { ...process.env };
      env.PATH = `/opt/homebrew/bin:/usr/local/bin:${env.PATH || ""}`;
      await new Promise((resolve, reject) => {
        const child = spawn(parts[0], args, { cwd: basePath, env });
        let err = "";
        child.stderr.on("data", (b) => err = (err + String(b)).slice(-1200));
        child.on("error", (e) => reject(new Error(`TTS \u542F\u52A8\u5931\u8D25\uFF1A${e.message}`)));
        child.on("close", (code) => {
          if (code === 0) resolve();
          else reject(new Error(err.trim() || `TTS \u9000\u51FA\u7801 ${code}`));
        });
      });
      try {
        await this.app.vault.adapter.remove(txtRel);
      } catch (e) {
      }
    }
    return this.app.vault.adapter.getResourcePath(rel);
  }
  async loadVocabScripts() {
    const path = `${this.base("_elc")}/vocab-scripts.json`;
    if (this.vocabScripts && this.vocabScriptsPath === path) return this.vocabScripts;
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!file) {
      this.vocabScriptsPath = path;
      return this.vocabScripts = {};
    }
    try {
      this.vocabScripts = JSON.parse(await this.app.vault.read(file)) || {};
    } catch (e) {
      this.vocabScripts = {};
    }
    this.vocabScriptsPath = path;
    return this.vocabScripts;
  }
  async saveVocabScripts(map) {
    await this.ensureDir(`${this.base("_elc")}`);
    const path = `${this.base("_elc")}/vocab-scripts.json`;
    await this.app.vault.adapter.write(path, JSON.stringify(map, null, 2));
    this.vocabScripts = map;
    this.vocabScriptsPath = path;
    return map;
  }
  async generateVocabScripts(items, onProgress = () => {
  }, { force = false } = {}) {
    const map = await this.loadVocabScripts();
    const has = (it) => Boolean(map[String(it.word || "").toLowerCase()]);
    const manual = (it) => Boolean(map[String(it.word || "").toLowerCase()]?.edited);
    const todo = force ? items.filter((it) => !manual(it)) : items.filter((it) => !has(it));
    if (!todo.length) {
      onProgress(`\u6717\u8BFB\u7A3F\u5DF2\u9F50\u5168 ${Object.keys(map).length} \u6761`);
      return map;
    }
    const cfg = this.scriptAiCfg();
    const BATCH = 8;
    let done = 0;
    let okCount = 0;
    let firstErr = "";
    for (let i = 0; i < todo.length; i += BATCH) {
      const batch = todo.slice(i, i + BATCH);
      const prompt = buildPrompt("script", { batch });
      onProgress(`\u6717\u8BFB\u7A3F ${done}/${todo.length}`);
      try {
        const raw = await this.aiChat(
          [
            { role: "system", content: prompt.system },
            { role: "user", content: prompt.user }
          ],
          prompt.temperature,
          cfg
        );
        const arr = this.aiParse(raw);
        const list = Array.isArray(arr) ? arr : arr.items || arr.words || [];
        let wrote = 0;
        for (const row of list) {
          const k = String(row.w || row.word || "").toLowerCase();
          if (!k) continue;
          const val = {
            zh: String(row.zh || "").trim(),
            en: String(row.en || "").trim(),
            zh2: String(row.zh2 || "").trim()
          };
          if (scriptIssue(val)) continue;
          map[k] = val;
          wrote++;
        }
        okCount += wrote;
        if (!wrote && !firstErr) firstErr = "\u6A21\u578B\u8FD4\u56DE\u7684\u5185\u5BB9\u91CC\u6CA1\u6709\u53EF\u7528\u8BCD\u6761";
      } catch (e) {
        if (!firstErr) firstErr = String(e?.message || e);
        console.warn("[elc] \u6717\u8BFB\u7A3F\u5931\u8D25", e);
      }
      done += batch.length;
    }
    onProgress(`\u6717\u8BFB\u7A3F ${done}/${todo.length}`);
    if (!okCount && !Object.keys(map).length) throw new Error(firstErr || "AI \u6CA1\u6709\u8FD4\u56DE\u53EF\u7528\u5185\u5BB9");
    if (!okCount) throw new Error(firstErr || "AI \u6CA1\u6709\u8FD4\u56DE\u53EF\u7528\u5185\u5BB9");
    await this.saveVocabScripts(map);
    return map;
  }
  async buildLocalScripts(items, sentences = []) {
    const map = await this.loadVocabScripts();
    const pool = (sentences || []).map((s) => ({ en: String(s.en || "").trim(), zh: String(s.zh || "").trim() })).filter((s) => s.en && s.en.split(/\s+/).length <= 24);
    let added = 0;
    for (const it of items || []) {
      const k = String(it.word || "").toLowerCase().trim();
      if (!k || map[k]) continue;
      const pos = String(it.pos || "").toLowerCase().replace(/\./g, "").trim();
      const posZh = POS_ZH[pos] || (pos.includes("colloc") ? "\u56FA\u5B9A\u642D\u914D" : "\u8BCD\u8BED");
      const mean = speakable(it.meaning || "").replace(/；/g, "\uFF0C");
      let zh = mean ? `${it.word} \u662F${posZh}\uFF0C\u610F\u601D\u662F${mean}\u3002` : `${it.word} \u662F${posZh}\uFF0C\u53EF\u4EE5\u5728\u539F\u6587\u91CC\u770B\u5B83\u600E\u4E48\u7528\u3002`;
      if (it.note) {
        const tip = speakable(String(it.note)).slice(0, 40);
        if (tip) zh += `\u539F\u6587\u63D0\u793A\uFF1A${tip}\u3002`;
      }
      const hit = pool.find((s) => s.en.toLowerCase().includes(k));
      map[k] = { zh, en: hit?.en || "", zh2: hit?.zh || "", local: true };
      added++;
    }
    if (added) await this.saveVocabScripts(map);
    return added;
  }
  providerBase(provider) {
    if (provider === "openrouter") return "https://openrouter.ai/api/v1";
    if (provider === "zhipu") return "https://open.bigmodel.cn/api/paas/v4";
    return "";
  }
  detectProvider() {
    const s = this.settings || {};
    if (s.aiProvider) return s.aiProvider;
    const base = (s.aiBase || "").toLowerCase();
    if (base.includes("openrouter")) return "openrouter";
    if (base.includes("bigmodel")) return "zhipu";
    return base ? "custom" : "zhipu";
  }
  async fetchOpenRouterFree() {
    const key = (this.settings.aiKey || "").trim();
    if (!key) throw new Error("\u5148\u586B OpenRouter \u7684 API Key");
    const req = (0, import_obsidian.requestUrl)({
      url: "https://openrouter.ai/api/v1/models",
      method: "GET",
      headers: { Authorization: `Bearer ${key}` },
      throw: false
    });
    const res = await Promise.race([
      req,
      new Promise((_, rej) => setTimeout(() => rej(new Error("\u62C9\u53D6\u8D85\u65F6\uFF0820 \u79D2\uFF09")), 2e4))
    ]);
    if (res.status >= 400) {
      throw new Error(res.json?.error?.message || res.text || `HTTP ${res.status}`);
    }
    const data = Array.isArray(res.json?.data) ? res.json.data : [];
    const list = data.filter((m) => {
      const p = m.pricing || {};
      const freePricing = String(p.prompt) === "0" && String(p.completion) === "0";
      return freePricing || /:free$/.test(m.id || "");
    }).map((m) => ({
      id: m.id,
      name: String(m.name || m.id || "").replace(/\s*\(free\)$/i, ""),
      ctx: Number(m.context_length) || 0
    })).sort((a, b) => String(a.name).localeCompare(String(b.name)));
    this.settings.orModels = list;
    this.settings.orFetched = Date.now();
    await this.saveSettings();
    return list;
  }
  scriptAiCfg() {
    const s = this.settings;
    if (!s.scriptAiKey || !s.scriptAiModel) return null;
    return { base: s.scriptAiBase || s.aiBase || "https://api.openai.com/v1", key: s.scriptAiKey, model: s.scriptAiModel };
  }
  async aiChat(messages, temperature = 0.2, cfg = null) {
    try {
      return await this.aiChatOnce(messages, temperature, cfg);
    } catch (e) {
      const fb = this.scriptAiCfg();
      const differs = fb && (!cfg || cfg.model !== fb.model || cfg.base !== fb.base);
      if (!cfg && differs) {
        const out = await this.aiChatOnce(messages, temperature, fb);
        if (!this._aiFallbackNoticed) {
          this._aiFallbackNoticed = true;
          new import_obsidian.Notice(`\u4E3B\u6A21\u578B\u4E0D\u53EF\u7528\uFF0C\u5DF2\u4E34\u65F6\u6539\u7528 ${fb.model}`);
        }
        return out;
      }
      throw e;
    }
  }
  async aiChatOnce(messages, temperature = 0.2, cfg = null) {
    const s = this.settings;
    const base = (cfg && cfg.base || s.aiBase || "https://api.openai.com/v1").replace(/\/+$/, "");
    const key = cfg && cfg.key || s.aiKey;
    const model = cfg && cfg.model || s.aiModel;
    if (!key || !model) throw new Error("\u5148\u5728\u8BBE\u7F6E\u91CC\u586B API Key \u4E0E\u6A21\u578B\u540D");
    const res = await (0, import_obsidian.requestUrl)({
      url: `${base}/chat/completions`,
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, temperature, messages }),
      throw: false
    });
    if (res.status >= 400) {
      const msg = res.json?.error?.message || res.text || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return res.json?.choices?.[0]?.message?.content || "";
  }
  async quickAsk(item, question, opts = {}) {
    const history = Array.isArray(opts.history) ? opts.history.filter((h) => h && h.a).slice(-3) : [];
    const hist = history.map((h) => `\u95EE\uFF1A${h.q}
\u7B54\uFF1A${String(h.a).slice(0, 500)}`).join("\n\n");
    const { system, user, temperature } = buildPrompt("quickAsk", {
      title: item.title || "",
      selection: opts.selection || "",
      history: hist,
      question
    });
    const out = await this.aiChat(
      [
        { role: "system", content: system },
        { role: "user", content: user }
      ],
      temperature
    );
    return String(out || "").trim();
  }
  aiParse(text) {
    const raw = String(text).trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    try {
      return JSON.parse(raw);
    } catch (e) {
      const m = raw.match(/\{[\s\S]*\}/);
      if (!m) throw new Error(`\u6A21\u578B\u6CA1\u8FD4\u56DE\u5408\u6CD5 JSON\uFF1A${raw.slice(0, 60)}`);
      return JSON.parse(m[0]);
    }
  }
  async aiOutline(material) {
    const numbered = material.paragraphs.map((p) => `[${p.id}] ${p.text.slice(0, 400)}`).join("\n");
    const ids = material.paragraphs.map((p) => p.id);
    const { system: sys, user, temperature } = buildPrompt("outline", { title: material.title, numbered, ids });
    let last = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw = await this.aiChat([
          { role: "system", content: sys + (last ? `
\u4E0A\u4E00\u6B21\u4E0D\u5408\u683C\uFF1A${last}` : "") },
          { role: "user", content: user }
        ], temperature);
        const data = this.aiParse(raw);
        const got = new Set((data.paragraphs || []).map((x) => Number(x.id)));
        const missing = ids.filter((id) => !got.has(id));
        if (missing.length) throw new Error(`\u7F3A\u6BB5\u843D ${missing.join(",")}`);
        return {
          type: data.type || "",
          paragraphs: (data.paragraphs || []).map((x) => ({ id: Number(x.id), role: x.role || "", gist: x.gist || "" })),
          terms: (data.terms || []).map(
            (t) => typeof t === "string" ? { en: t.split(/→|=>|=/)[0].trim(), zh: (t.split(/→|=>|=/)[1] || "").trim() } : { en: t.en || t.english || t.term || "", zh: t.zh || t.chinese || t.translation || "" }
          ).filter((t) => t.en && t.zh)
        };
      } catch (e) {
        last = e.message;
      }
    }
    throw new Error(last || "\u9AA8\u67B6\u751F\u6210\u5931\u8D25");
  }
  aiGlossary(outline) {
    return (outline && outline.terms || []).filter((t) => t && t.en && t.zh).map((t) => `${t.en} \u2192 ${t.zh}`).join("\n");
  }
  async aiTranslateOne(p, prevText, outline) {
    const heading = isHeadingText(p.text);
    const skeleton = (outline && outline.paragraphs || []).map((o) => `${o.id}. ${o.gist}`).join("\n");
    const { system: sys, user, temperature } = buildPrompt("translate", {
      title: this.currentImportTitle,
      skeleton,
      glossary: this.aiGlossary(outline),
      prevText,
      text: p.text,
      pid: p.id,
      heading
    });
    let lastErr = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      const raw = await this.aiChat([
        { role: "system", content: sys + (lastErr ? `
\u4E0A\u4E00\u6B21\u4E0D\u5408\u683C\uFF1A${lastErr}\uFF0C\u4FEE\u6B63\u540E\u91CD\u505A\u3002` : "") },
        { role: "user", content: user }
      ], temperature);
      try {
        const data = this.aiParse(raw);
        const zh = String(data.zh || "").trim();
        if (!zh) throw new Error("zh \u4E3A\u7A7A");
        if (heading && zh.length > Math.max(30, p.text.length * 3)) throw new Error("\u6807\u9898\u6BB5\u88AB\u6269\u5199");
        if (!heading) {
          const engRun = zh.match(/[A-Za-z][A-Za-z'’-]*(?:\s+[a-z][A-Za-z'’-]*){2,}/);
          if (engRun) throw new Error(`\u6709\u672A\u7FFB\u8BD1\u7684\u82F1\u6587\u7247\u6BB5\u300C${engRun[0].slice(0, 30)}\u300D`);
          const words = Math.max(1, p.text.split(/\s+/).filter(Boolean).length);
          const ratio = zh.length / words;
          if (ratio < 1) throw new Error(`\u8BD1\u6587\u8FC7\u77ED(${ratio.toFixed(2)})\uFF0C\u8BF7\u5B8C\u6574\u7FFB\u8BD1`);
          if (ratio > 4) throw new Error(`\u8BD1\u6587\u8FC7\u957F(${ratio.toFixed(2)})\uFF0C\u53EA\u8BD1\u672C\u6BB5`);
        }
        return { theme: String(data.theme || "").trim(), zh };
      } catch (e) {
        lastErr = e.message;
      }
    }
    throw new Error(lastErr || "\u7FFB\u8BD1\u5931\u8D25");
  }
  async aiExtractOne(p, zh, taken, perPara = 0) {
    if (isHeadingText(p.text) || p.text.length < 120) return [];
    const { system: sys, user, temperature } = buildPrompt("extract", { text: p.text, zh, taken, perPara });
    const raw = await this.aiChat([{ role: "system", content: sys }, { role: "user", content: user }], temperature);
    const data = this.aiParse(raw);
    return (data.vocab || []).filter((v) => {
      const w = String(v && v.word || "").trim();
      if (!w || /[,;:()]/.test(w) || w.split(/\s+/).length > 3 || w.length > 24) return false;
      if (w.split(/\s+/).filter((x) => /^[A-Z]/.test(x)).length >= 2) return false;
      return p.text.toLowerCase().includes(w.toLowerCase());
    }).map((v) => ({
      key: String(v.word).toLowerCase(),
      word: String(v.word),
      phonetic: "",
      pos: v.pos || "",
      meaning: String(v.meaning || "").trim(),
      core: String(v.core || "").trim(),
      note: String(v.note || "").trim(),
      category: v.category === "collocation" ? "collocation" : "word"
    }));
  }
  async aiPickVocabAll(material, { perPara = 3, onProgress = () => {
  } } = {}) {
    const seen = new Set(material.vocab.map((v) => String(v.key || v.word).toLowerCase()));
    const taken = material.vocab.map((v) => v.word);
    const total = material.paragraphs.length;
    const added = [];
    const fails = [];
    for (let i = 0; i < total; i++) {
      const p = material.paragraphs[i];
      onProgress(`\u6311\u8BCD ${i + 1}/${total}`);
      const zh = material.translations.find((t) => t.paragraphId === p.id)?.zh || "";
      let list = [];
      for (let attempt = 0; attempt < 2 && !list.length; attempt++) {
        try {
          list = await this.aiExtractOne(p, zh, taken, perPara);
        } catch (e) {
          if (attempt) fails.push(`\xB6${p.id}`);
          else await new Promise((r) => setTimeout(r, 600));
        }
      }
      for (const v of list) {
        if (seen.has(v.key)) continue;
        seen.add(v.key);
        taken.push(v.word);
        material.vocab.push(v);
        added.push(v.word);
      }
    }
    return { added, fails };
  }
  async aiRunPipeline(material, { withVocab = false, onProgress = () => {
  } } = {}) {
    const total = material.paragraphs.length;
    onProgress(`\u9AA8\u67B6 0/1 \xB7 \u6BB5\u843D ${total}`);
    let outline = { type: "", paragraphs: [], terms: [] };
    try {
      outline = await this.aiOutline(material);
    } catch (e) {
      console.warn("[elc] \u9AA8\u67B6\u5931\u8D25\uFF0C\u7EE7\u7EED\u9010\u6BB5\u7FFB\u8BD1", e);
    }
    onProgress(`\u9AA8\u67B6 1/1 \xB7 \u7FFB\u8BD1 0/${total}`);
    const failures = [];
    for (let i = 0; i < total; i++) {
      const p = material.paragraphs[i];
      onProgress(`\u7FFB\u8BD1 ${i + 1}/${total}`);
      try {
        const r = await this.aiTranslateOne(p, material.paragraphs[i - 1]?.text || "", outline);
        p.theme = r.theme;
        material.translations.push({ paragraphId: p.id, zh: r.zh });
      } catch (e) {
        failures.push(`\xB6${p.id}`);
        console.warn("[elc] \u6BB5\u843D\u5931\u8D25", p.id, e);
      }
    }
    if (withVocab) {
      const taken = [];
      const seen = /* @__PURE__ */ new Set();
      for (let i = 0; i < total; i++) {
        onProgress(`\u8BCD\u6761 ${i + 1}/${total}`);
        try {
          const list = await this.aiExtractOne(
            material.paragraphs[i],
            material.translations.find((t) => t.paragraphId === material.paragraphs[i].id)?.zh || "",
            taken
          );
          for (const v of list) {
            if (seen.has(v.key)) continue;
            seen.add(v.key);
            taken.push(v.word);
            material.vocab.push(v);
          }
        } catch (e) {
          console.warn("[elc] \u8BCD\u6761\u5931\u8D25", material.paragraphs[i].id, e);
        }
      }
    }
    onProgress(`\u5B8C\u6210 \xB7 ${material.translations.length}/${total} \u6BB5\u8BD1${failures.length ? `\uFF0C\u5931\u8D25 ${failures.join(" ")}` : ""}`);
    return { translated: material.translations.length, failures };
  }
  async aiTitle(text) {
    const sample = String(text || "").replace(/\s+/g, " ").trim().slice(0, 1200);
    if (!sample) return "";
    const { system: sys, user, temperature, cfg } = buildPrompt("title", { sample });
    const raw = await this.aiChat(
      [
        { role: "system", content: sys },
        { role: "user", content: user }
      ],
      temperature,
      cfg === "script" ? this.scriptAiCfg() : null
    );
    return String(raw || "").trim().replace(/^["'“”「」《》]+|["'“”「」《》]+$/g, "").split("\n")[0].trim().slice(0, 60);
  }
  async saveAudioFile(file) {
    const dir = `${this.base("listening")}/audio`;
    if (!await this.app.vault.adapter.exists(dir)) await this.app.vault.createFolder(dir);
    const raw = String(file.name || "audio.mp3").replace(/[\\/:*?"<>|]/g, "-");
    const dot = raw.lastIndexOf(".");
    const stem = dot > 0 ? raw.slice(0, dot) : raw;
    const ext = dot > 0 ? raw.slice(dot) : ".mp3";
    let name = `${stem}${ext}`;
    let i = 1;
    while (await this.app.vault.adapter.exists(`${dir}/${name}`)) {
      name = `${stem}-${i}${ext}`;
      i++;
    }
    const buf = await file.arrayBuffer();
    await this.app.vault.adapter.writeBinary(`${dir}/${name}`, buf);
    return `audio/${name}`;
  }
  async renameAudio(audioRel, title) {
    const m = String(audioRel || "").match(/^audio\/(.+?)(\.[A-Za-z0-9]+)$/);
    if (!m) return audioRel;
    const ext = m[2];
    const stem = slugify(title, "").slice(0, 60);
    if (!stem || stem === m[1]) return audioRel;
    const dir = `${this.base("listening")}/audio`;
    const exists = (p) => this.app.vault.adapter.exists(p);
    let name = `${stem}${ext}`;
    let i = 1;
    while (await exists(`${dir}/${name}`)) name = `${stem}-${i++}${ext}`;
    const from = `${dir}/${m[1]}${ext}`;
    if (!await exists(from)) return audioRel;
    await this.app.vault.adapter.rename(from, `${dir}/${name}`);
    return `audio/${name}`;
  }
  async writeMaterial(material, type = "reading", audioFile = "") {
    const sub = type === "listening" ? "listening" : "reading";
    const dir = this.base(sub);
    if (!await this.app.vault.adapter.exists(dir)) {
      try {
        await this.app.vault.createFolder(dir);
      } catch (e) {
      }
    }
    let path = `${dir}/${slugify(material.title, material.id)}.md`;
    if (await this.app.vault.adapter.exists(path)) path = `${dir}/${slugify(material.title, material.id)}-${material.id.slice(-6)}.md`;
    const md = toMarkdown(material, { type: sub, audioFile: audioFile || "" });
    await this.app.vault.create(path, md);
    return path;
  }
  async ensureDir(path) {
    const parts = String(path).split("/").filter(Boolean);
    let cur = "";
    for (const p of parts) {
      cur = cur ? `${cur}/${p}` : p;
      if (!await this.app.vault.adapter.exists(cur)) {
        try {
          await this.app.vault.createFolder(cur);
        } catch (e) {
        }
      }
    }
  }
  audioAbs(material) {
    const file = String(material.audioFile || "").trim();
    if (!file) return "";
    const rel = `${this.base("listening")}/${file}`;
    const basePath = this.app.vault.adapter.getBasePath ? this.app.vault.adapter.getBasePath() : "";
    return basePath ? `${basePath}/${rel}` : "";
  }
  async runAlignment(material, { onLog = () => {
  }, onChild = () => {
  } } = {}) {
    const audio = this.audioAbs(material);
    if (!audio) throw new Error("\u8FD9\u7BC7\u6CA1\u6709\u672C\u5730\u97F3\u9891\uFF1A\u5148\u5728 audio \u5757\u586B\u5165 listening \u4E0B\u7684 mp3 \u8DEF\u5F84");
    const scriptRel = `${this.manifest.dir}/asr-align.py`;
    if (!await this.app.vault.adapter.exists(scriptRel)) {
      throw new Error("\u7F3A\u5C11 asr-align.py\uFF1A\u91CD\u65B0\u6784\u5EFA\u63D2\u4EF6\uFF08node obsidian-plugin/build.mjs\uFF09");
    }
    const basePath = this.app.vault.adapter.getBasePath ? this.app.vault.adapter.getBasePath() : "";
    if (!basePath) throw new Error("\u5F53\u524D vault \u4E0D\u5728\u672C\u5730\u6587\u4EF6\u7CFB\u7EDF\u4E0A\uFF0C\u65E0\u6CD5\u8FD0\u884C ASR");
    const dir = `${this.base("_elc")}/asr`;
    await this.ensureDir(dir);
    const tag = String(material.id || "material").replace(/[^\w-]/g, "_");
    const pfile = `${dir}/paragraphs-${tag}.json`;
    const ofile = `${dir}/alignment-${tag}.json`;
    const cache = `${dir}/cache`;
    await this.app.vault.adapter.write(
      pfile,
      JSON.stringify(material.paragraphs.map((p) => ({ id: p.id, text: p.text })))
    );
    if (await this.app.vault.adapter.exists(ofile)) {
      try {
        await this.app.vault.adapter.remove(ofile);
      } catch (e) {
      }
    }
    const cmd = String(this.settings.asrCmd || "").trim();
    const parts = (cmd.match(/(?:[^\s"]+|"[^"]*")+/g) || []).map((x) => x.replace(/"/g, ""));
    if (!parts.length) throw new Error("\u8BBE\u7F6E\u91CC\u6CA1\u586B ASR \u547D\u4EE4");
    const abs = (rel) => `${basePath}/${rel}`;
    const model = this.settings.asrModel || "base.en";
    const args = [
      ...parts.slice(1),
      abs(scriptRel),
      "--audio",
      audio,
      "--paragraphs",
      abs(pfile),
      "--out",
      abs(ofile),
      "--cache",
      abs(cache),
      "--model",
      model,
      "--language",
      "en"
    ];
    const { spawn } = require("child_process");
    onLog(`$ ${cmd} asr-align.py --model ${model}`);
    const env = { ...process.env };
    env.PATH = `/opt/homebrew/bin:/usr/local/bin:${env.PATH || ""}`;
    const child = spawn(parts[0], args, { cwd: basePath, env });
    onChild(child);
    const result = await new Promise((resolve, reject) => {
      let stderr = "";
      child.stdout.on("data", (b) => {
        for (const line of String(b).split(/\r?\n/)) if (line.trim()) onLog(line.trim());
      });
      child.stderr.on("data", (b) => {
        const t = String(b);
        stderr = (stderr + t).slice(-2e3);
        for (const line of t.split(/\r?\n/)) if (line.trim()) onLog(`! ${line.trim()}`);
      });
      child.on("error", (e) => {
        reject(new Error(`\u542F\u52A8\u5931\u8D25\uFF1A${e.message}\uFF08\u68C0\u67E5\u8BBE\u7F6E\u91CC\u7684 ASR \u547D\u4EE4\uFF0C\u4F8B\u5982 /opt/homebrew/bin/uv run --with openai-whisper python\uFF09`));
      });
      child.on("close", (code, signal) => {
        if (signal) return reject(new Error(`\u5DF2\u4E2D\u6B62\uFF08${signal}\uFF09`));
        if (code !== 0) return reject(new Error(stderr.trim() || `ASR \u9000\u51FA\u7801 ${code}`));
        resolve();
      });
    });
    let alignment = {};
    try {
      alignment = JSON.parse(await this.app.vault.adapter.read(ofile));
    } catch (e) {
      throw new Error(`\u6CA1\u6709\u751F\u6210\u5BF9\u9F50\u7ED3\u679C\uFF1A${e.message}`);
    }
    await this.writeAlignment(material, alignment);
    const lines = Object.values(alignment).reduce((n, arr) => n + arr.length, 0);
    const ok = Object.values(alignment).reduce(
      (n, arr) => n + arr.filter((x) => x.start !== null).length,
      0
    );
    onLog(`\u5199\u5165 align \u5757\uFF1A${lines} \u53E5\uFF0C\u5176\u4E2D ${ok} \u53E5\u6709\u7CBE\u786E\u65F6\u95F4`);
    this.library.loadedAt = 0;
    return { alignment, total: lines, aligned: ok };
  }
  async writeAlignment(material, alignment) {
    const file = this.app.vault.getAbstractFileByPath(material.path);
    if (!file) throw new Error("\u627E\u4E0D\u5230\u6750\u6599\u6587\u4EF6");
    const rows = [];
    for (const p of material.paragraphs) {
      for (const l of alignment[String(p.id)] || []) {
        const cell = (v) => String(v === null || v === void 0 ? "" : v).replace(/\|/g, "\\|").replace(/[\r\n]+/g, " ");
        rows.push([p.id, cell(l.start), cell(l.end), cell(l.text)]);
      }
    }
    const block = [
      "<!-- elc:align -->",
      "| p | start | end | text |",
      "| --- | --- | --- | --- |",
      ...rows.map((r) => `| ${r.join(" | ")} |`),
      "<!-- /elc:align -->"
    ].join("\n");
    let md = await this.app.vault.read(file);
    const re = /<!-- elc:align -->[\s\S]*?<!-- \/elc:align -->/;
    if (re.test(md)) md = md.replace(re, block);
    else md = `${md.replace(/\s*$/, "")}

${block}
`;
    await this.app.vault.modify(file, md);
    material.alignment = alignment;
    this.library.loadedAt = 0;
  }
};
var ElcView = class extends import_obsidian.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.mode = "home";
    this.kind = "reading";
    this.current = null;
    this.loopRange = null;
    this.vocabQueue = null;
    this._audioHandlers = [];
    this.session = null;
  }
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "\u82F1\u8BED\u5B66\u4E60\u4E2D\u5FC3";
  }
  getIcon() {
    return "book-open";
  }
  async onOpen() {
    this.root = this.containerEl.children[1];
    this.root.addClass("elc-root");
    this.root.style.userSelect = "text";
    this.root.style.webkitUserSelect = "text";
    this.mountSelectionTip();
    await this.render();
  }
  async onClose() {
    this.detachAudio();
    if (this.plugin.audio) this.plugin.audio.pause();
    this.stopVocab();
    if (this.selTip) this.selTip.remove();
    this.selTip = null;
  }
  detachAudio() {
    const a = this.plugin.audio;
    if (a) for (const [ev, fn] of this._audioHandlers) a.removeEventListener(ev, fn);
    this._audioHandlers = [];
  }
  mountSelectionTip() {
    const tip = document.createElement("div");
    tip.className = "elc-sel-tips";
    tip.style.display = "none";
    const bV = document.createElement("button");
    bV.className = "elc-sel-tip";
    bV.textContent = "\u8BCD\u6761";
    bV.addEventListener("mousedown", (e) => e.preventDefault());
    bV.onclick = () => this.addVocabFromSelection();
    const bC = document.createElement("button");
    bC.className = "elc-sel-tip";
    bC.textContent = "\u77E5\u8BC6\u5361\u7247";
    bC.addEventListener("mousedown", (e) => e.preventDefault());
    bC.onclick = () => this.addCardFromSelection();
    tip.appendChild(bV);
    tip.appendChild(bC);
    document.body.appendChild(tip);
    this.selTip = tip;
    this.registerDomEvent(document, "mouseup", () => setTimeout(() => this.updateSelectionTip(), 30));
    this.registerDomEvent(this.root, "mouseup", () => setTimeout(() => this.updateSelectionTip(), 30));
    this.registerDomEvent(document, "selectionchange", () => setTimeout(() => this.updateSelectionTip(), 70));
    this.registerDomEvent(this.root, "scroll", () => this.hideSelectionTip(), true);
  }
  logSelection(info) {
    try {
      const text = String(info.text || "");
      if (!text || text === this._lastSelLog) return;
      this._lastSelLog = text;
      const fs = require("fs");
      const base = this.app.vault.adapter.getBasePath ? this.app.vault.adapter.getBasePath() : "";
      if (!base) return;
      const line = `${(/* @__PURE__ */ new Date()).toISOString()} root=${this.root ? this.root.className : "-"} para=${info.para} inRoot=${info.inRoot} len=${text.length} text=${text.slice(0, 40)}
`;
      fs.appendFileSync(`${base}/_elc/selection.log`, line);
    } catch (e) {
    }
  }
  hideSelectionTip() {
    if (this.selTip) this.selTip.style.display = "none";
    this.selPayload = null;
  }
  updateSelectionTip() {
    const tip = this.selTip;
    if (!tip) return;
    if (this.suppressTip) return;
    if (!this.current) return this.hideSelectionTip();
    const sel = document.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return this.hideSelectionTip();
    const range = sel.getRangeAt(0);
    const nearest = (n) => {
      const node = n && n.nodeType === 3 ? n.parentElement : n;
      return node && node.closest ? node.closest(PARA_SELECTOR) : null;
    };
    const para = nearest(range.startContainer) || nearest(range.endContainer);
    let text = sel.toString().replace(/\s+/g, " ").trim();
    text = text.replace(/^[\s\"'“”‘’(]+|[\s\"'“”‘’;,.!?)]+$/g, "").trim();
    this.logSelection({ text, para: !!para, inRoot: !!(para && this.root.contains(para)) });
    if (!para || !this.root.contains(para)) return this.hideSelectionTip();
    if (!text || text.length > 60) return this.hideSelectionTip();
    let rect = range.getBoundingClientRect();
    if (!rect.width && !rect.height) {
      const r0 = range.getClientRects()[0];
      if (r0) rect = r0;
    }
    if (!rect.width && !rect.height) return this.hideSelectionTip();
    this.selPayload = { text, context: (para.textContent || "").trim(), para };
    tip.style.display = "flex";
    tip.style.visibility = "hidden";
    const tw = tip.offsetWidth || 120;
    const th = tip.offsetHeight || 30;
    const left = Math.min(window.innerWidth - tw - 8, Math.max(8, rect.left + rect.width / 2 - tw / 2));
    let top = rect.top - th - 8;
    const bar = this.root.querySelector(".elc-tools");
    const barBottom = bar ? bar.getBoundingClientRect().bottom : 0;
    if (top < 8 || top < barBottom) top = Math.min(window.innerHeight - th - 8, rect.bottom + 8);
    tip.style.left = `${left}px`;
    tip.style.top = `${Math.max(8, top)}px`;
    tip.style.visibility = "visible";
  }
  addVocabFromSelection() {
    const payload = this.selPayload;
    if (!payload || !this.current) return;
    this.hideSelectionTip();
    this.openAddVocab(payload.text, payload.context);
  }
  addCardFromSelection() {
    const payload = this.selPayload;
    if (!payload || !this.current) return;
    this.hideSelectionTip();
    new KnowledgeCardModal(this.app, this.plugin, this.current, payload.text, payload.context, async () => {
      await this.refreshCurrent();
    }).open();
  }
  sayText(text, lang = "zh-CN") {
    return new Promise((resolve) => {
      if (!text || typeof speechSynthesis === "undefined") return resolve();
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang;
        u.rate = 0.95;
        u.onend = () => resolve();
        u.onerror = () => resolve();
        speechSynthesis.speak(u);
        setTimeout(resolve, Math.max(4e3, text.length * 260));
      } catch (e) {
        resolve();
      }
    });
  }
  async speakAsync(text, voice) {
    const clean = speakable(text);
    if (!clean) return;
    const isEn = String(voice || "").startsWith("en");
    const q = this.vocabQueue;
    try {
      const url = await this.plugin.ttsUrl(clean, voice);
      if (this.vocabQueue !== q || q?.paused) return;
      const a = new Audio(url);
      this.ttsAudio = a;
      await new Promise((res) => {
        a.onended = res;
        a.onerror = res;
        a.play().catch(res);
      });
      this.ttsAudio = null;
      return;
    } catch (e) {
      this.ttsAudio = null;
    }
    await this.sayText(clean, isEn ? "en-US" : "zh-CN");
  }
  playVocabList(list, ui, start = 0) {
    this.stopVocab();
    if (!list.length) return;
    const q = { list, i: Math.max(0, start), paused: false, audio: null, ui, run: 0, step: null };
    this.vocabQueue = q;
    txt(ui.btn, "\u6682\u505C");
    ui.btn.addClass("is-on");
    const step = async () => {
      const run = ++q.run;
      const alive = () => this.vocabQueue === q && q.run === run && !q.paused;
      if (!alive()) return;
      if (q.i >= q.list.length) {
        this.stopVocab();
        txt(ui.now, `\u5171 ${q.list.length} \u4E2A\u8BCD\u6761`);
        return;
      }
      const item = q.list[q.i];
      txt(ui.now, `${q.i + 1} / ${q.list.length} \xB7 ${item.word}`);
      const sayOrigin = this.plugin.settings.vocabSayOrigin !== false;
      if (sayOrigin) {
        const a = new Audio(`https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(item.word)}&type=1`);
        q.audio = a;
        await new Promise((res) => {
          a.onended = () => res();
          a.onerror = () => res();
          a.play().catch(() => res());
        });
        if (!alive()) return;
      }
      const script = this.plugin.vocabScripts?.[String(item.word || "").toLowerCase()];
      const vZh = this.plugin.settings.ttsVoiceZh || "zh-CN-XiaoxiaoNeural";
      const vEn = this.plugin.settings.ttsVoiceEn || "en-GB-SoniaNeural";
      const mobile = Boolean(import_obsidian.Platform?.isMobileApp || import_obsidian.Platform?.isMobile);
      if (mobile) {
        q.i++;
        setTimeout(() => {
          if (alive()) step();
        }, 600);
        return;
      }
      if (script && (script.zh || script.en)) {
        if (script.zh) await this.speakAsync(script.zh, vZh);
        if (!alive()) return;
        if (sayOrigin && script.en) await this.speakAsync(script.en, vEn);
        if (!alive()) return;
        if (sayOrigin && script.zh2) await this.speakAsync(script.zh2, vZh);
        if (!alive()) return;
      } else {
        if (this.plugin.settings.vocabSayMeaning) {
          const say = [item.pos, item.meaning].filter(Boolean).join("\uFF0C");
          if (say) await this.speakAsync(say, vZh);
          if (!alive()) return;
        }
        if (this.plugin.settings.vocabSayKey) {
          const say = item.note || "";
          if (say) await this.speakAsync(say, vZh);
          if (!alive()) return;
        }
      }
      q.i++;
      setTimeout(() => {
        if (alive()) step();
      }, 300);
    };
    q.step = step;
    step();
  }
  stopVocab() {
    const q = this.vocabQueue;
    if (q?.audio) {
      q.audio.onended = null;
      q.audio.onerror = null;
      q.audio.pause();
    }
    if (this.ttsAudio) {
      this.ttsAudio.pause();
      this.ttsAudio = null;
    }
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    if (q?.ui?.btn) {
      txt(q.ui.btn, "\u64AD\u653E\u8BCD\u6761");
      q.ui.btn.removeClass("is-on");
    }
    this.vocabQueue = null;
  }
  async refreshCurrent() {
    const it = this.current;
    if (!it) return;
    const lib = await this.plugin.loadLibrary(true);
    const hit = [...lib.reading, ...lib.listening].find((a) => a.path === it.path);
    if (hit) this.current = hit;
    this.keepScroll();
    this.render();
  }
  openAddVocab(word = "", context = "") {
    const it = this.current;
    if (!it) return;
    this.suppressTip = true;
    setTimeout(() => this.suppressTip = false, 500);
    new AddVocabModal(this.app, this.plugin, it, word, context, () => this.refreshCurrent()).open();
  }
  keepScroll() {
    const root = this.root;
    if (!root) return;
    const b = root.querySelector(".elc-body");
    this._scrollKeep = { body: b ? b.scrollTop : 0, root: root.scrollTop || 0 };
  }
  async render() {
    document.querySelectorAll(".elc-float-stack").forEach((el) => el.remove());
    const root = this.root;
    if (!root) return;
    const keepTop = this._scrollKeep;
    this._scrollKeep = null;
    const restore = () => {
      if (!keepTop) return;
      const apply = () => {
        const b = root.querySelector(".elc-body");
        if (b) b.scrollTop = keepTop.body;
        root.scrollTop = keepTop.root;
      };
      apply();
      requestAnimationFrame(apply);
      setTimeout(apply, 50);
    };
    this.detachAudio();
    this.stopVocab();
    this.audioStopAt = null;
    this.curRow = null;
    this.follow = true;
    root.empty();
    const head = root.createEl("div", { cls: "elc-head" });
    const title = head.createEl("div", { cls: "elc-title", text: "\u82F1\u8BED\u5B66\u4E60\u4E2D\u5FC3" });
    title.onclick = () => this.go("home");
    const refresh = head.createEl("button", { cls: "elc-icon-btn", text: "\u21BB" });
    refresh.title = "\u91CD\u65B0\u8BFB\u53D6 Markdown";
    refresh.onclick = async () => {
      await this.plugin.loadLibrary(true);
      this.render();
    };
    const body = root.createEl("div", { cls: "elc-body" });
    if (this.mode === "article" || this.mode === "listen") {
      await this.renderDetail(body);
      restore();
      return;
    }
    if (this.mode === "session") {
      await this.renderSession(body);
      restore();
      return;
    }
    const tabs = body.createEl("div", { cls: "elc-tabs" });
    for (const [id, label] of [
      ["home", "\u9996\u9875"],
      ["reading", "\u9605\u8BFB"],
      ["listening", "\u542C\u529B"],
      ["cards", "\u5361\u7247"],
      ["review", "\u590D\u4E60"]
    ]) {
      const t = tabs.createEl("button", { cls: "elc-tab", text: label });
      if (this.mode === id) t.addClass("is-on");
      t.onclick = () => this.go(id);
    }
    if (this.mode === "home") await this.renderHome(body);
    else if (this.mode === "review") await this.renderReview(body);
    else if (this.mode === "cards") await this.renderCards(body);
    else await this.renderList(body, this.mode);
    restore();
  }
  go(mode) {
    this.mode = mode;
    this.current = null;
    if (mode !== "session") this.session = null;
    if (this.plugin.audio) this.plugin.audio.pause();
    this.stopVocab();
    this.render();
  }
  openItem(kind, item) {
    this.kind = kind;
    this.current = item;
    this.mode = kind === "listening" ? "listen" : "article";
    this.render();
  }
  async renderHome(body) {
    const lib = await this.plugin.loadLibrary();
    await this.plugin.loadVocabScripts();
    const actions = body.createEl("div", { cls: "elc-home-actions" });
    const impBtn = actions.createEl("button", { cls: "elc-tab elc-import-btn", text: "+ \u5BFC\u5165\u6750\u6599" });
    impBtn.onclick = () => new ImportModal(this.app, this.plugin, "reading", async (path) => {
      const next = await this.plugin.loadLibrary(true);
      const hit = [...next.reading, ...next.listening].find((a) => a.path === path);
      if (hit) this.openItem(hit.type === "listening" ? "listening" : "reading", hit);
    }).open();
    actions.createEl("span", { cls: "elc-home-hint", text: "\u5BFC\u5165\u4F1A\u5728\u8FD9\u4E2A\u76EE\u5F55\u91CC\u751F\u6210\u4E00\u4E2A Markdown" });
    const queue = await this.plugin.reviewQueue();
    const learnedCount = queue.due.length + queue.later.length + queue.archived.length;
    const stats = body.createEl("div", { cls: "elc-stats" });
    for (const [n, label] of [
      [lib.reading.length, "\u9605\u8BFB"],
      [lib.listening.length, "\u542C\u529B"],
      [learnedCount, "\u5DF2\u5B66\u4E60"],
      [queue.due.length, "\u4ECA\u65E5\u5F85\u590D\u4E60"]
    ]) {
      const c = stats.createEl("div", { cls: "elc-stat" });
      c.createEl("b", { text: String(n) });
      c.createEl("span", { text: label });
    }
    const reviewCard = body.createEl("div", { cls: "elc-review-card" });
    const rcMain = reviewCard.createEl("div", { cls: "elc-review-main" });
    rcMain.createEl("b", {
      text: queue.due.length ? `\u4ECA\u65E5\u590D\u4E60 \xB7 ${queue.due.length} \u7BC7\u5230\u671F` : "\u4ECA\u65E5\u6CA1\u6709\u5230\u671F\u6750\u6599"
    });
    rcMain.createEl("span", {
      cls: "elc-review-sub",
      text: queue.due.length ? "\u6309 1/3/7/15/30/60 \u5929\u95F4\u9694\u5FAA\u73AF\uFF0C\u7B54\u5BF9\u5347\u7EA7\u3001\u7B54\u9519\u964D\u7EA7" : queue.later.length ? `\u8FD8\u6709 ${queue.later.length} \u7BC7\u5728\u590D\u4E60\u961F\u5217\u91CC` : "\u8BFB\u5B8C\u4E00\u7BC7\uFF0C\u5728\u6587\u7AE0\u5E95\u90E8\u70B9\u300C\u6807\u8BB0\u4E3A\u5DF2\u5B66\u4E60\u300D\u5C31\u4F1A\u8FDB\u5165\u590D\u4E60\u961F\u5217"
    });
    if (queue.due.length) {
      const go = reviewCard.createEl("button", { cls: "elc-btn is-on", text: "\u5F00\u59CB\u590D\u4E60" });
      go.onclick = () => this.startSession(queue.due[0].item);
    } else if (queue.fresh.length) {
      const go = reviewCard.createEl("button", { cls: "elc-btn", text: "\u53BB\u770B\u672A\u5B66\u4E60" });
      go.onclick = () => this.renderList(body, "reading");
    }
    const sources = [...lib.reading, ...lib.listening].filter((it) => (it.vocab || []).length).map((it) => ({
      path: it.path,
      label: `${it.seq ? `${it.seq} \xB7 ` : ""}${it.title}\uFF08${it.vocab.length}\uFF09`,
      items: it.vocab
    }));
    const allVocab = [];
    const seen = /* @__PURE__ */ new Set();
    for (const s of sources) {
      for (const v of s.items) {
        const k = String(v.word || "").toLowerCase();
        if (!k || seen.has(k)) continue;
        seen.add(k);
        allVocab.push(v);
      }
    }
    if (allVocab.length) {
      const card = body.createEl("div", { cls: "elc-vplayer" });
      const row = card.createEl("div", { cls: "elc-vplayer-row" });
      const btn = row.createEl("button", { cls: "elc-tab elc-import-btn", text: "\u64AD\u653E\u8BCD\u6761" });
      const sel = row.createEl("select", { cls: "elc-select" });
      const opt = (val, label) => {
        const n = document.createElement("option");
        n.value = val;
        n.textContent = label;
        sel.appendChild(n);
      };
      opt("__all", `\u5168\u90E8\uFF08${allVocab.length}\uFF09`);
      for (const s of sources) opt(s.path, s.label);
      const now = card.createEl("div", { cls: "elc-vplayer-now", text: `\u5171 ${allVocab.length} \u4E2A\u8BCD\u6761` });
      const opts = card.createEl("div", { cls: "elc-vplayer-opts" });
      const check = (label, key) => {
        const wrap = opts.createEl("label", { cls: "elc-skip" });
        const box = wrap.createEl("input", { type: "checkbox" });
        box.checked = !!this.plugin.settings[key];
        wrap.createEl("span", { text: label });
        box.onchange = async () => {
          this.plugin.settings[key] = box.checked;
          await this.plugin.saveSettings();
        };
      };
      check("\u5FF5\u539F\u6587", "vocabSayOrigin");
      check("\u8BFB\u91CA\u4E49", "vocabSayMeaning");
      check("\u8BFB\u96C5\u601D\u91CD\u70B9", "vocabSayKey");
      const editScript = opts.createEl("button", { cls: "elc-btn", text: "\u7F16\u8F91\u6717\u8BFB\u7A3F" });
      editScript.onclick = () => {
        this.stopVocab();
        new ScriptModal(this.app, this.plugin, list()).open();
      };
      const hasScripts = Object.keys(this.plugin.vocabScripts || {}).length > 0;
      const genBtn = opts.createEl("button", { cls: "elc-btn", text: hasScripts ? "\u91CD\u65B0\u751F\u6210\u6717\u8BFB\u7A3F" : "\u751F\u6210\u6717\u8BFB\u7A3F" });
      genBtn.onclick = async () => {
        if (!this.plugin.settings.aiKey) {
          new import_obsidian.Notice("\u5148\u5728\u8BBE\u7F6E\u91CC\u586B AI Key");
          return;
        }
        genBtn.disabled = true;
        const sentences = [...lib.reading, ...lib.listening].flatMap((a) => a.sentenceTranslations || []);
        try {
          await this.plugin.generateVocabScripts(allVocab, (m) => txt(genBtn, m), { force: true });
          new import_obsidian.Notice("\u6717\u8BFB\u7A3F\u5DF2\u91CD\u65B0\u751F\u6210");
        } catch (e) {
          const why = String(e?.message || e).slice(0, 80);
          try {
            const n = await this.plugin.buildLocalScripts(allVocab, sentences);
            new import_obsidian.Notice(`AI \u4E0D\u53EF\u7528\uFF08${why}\uFF09\uFF0C\u5DF2\u7528\u672C\u5730\u6A21\u677F\u8865 ${n} \u6761\uFF0C\u53EF\u76F4\u63A5\u7F16\u8F91\u6216\u660E\u5929\u518D\u8BD5`);
          } catch (e2) {
            new import_obsidian.Notice(`\u751F\u6210\u5931\u8D25\uFF1A${why}`);
          }
        } finally {
          genBtn.disabled = false;
          txt(genBtn, hasScripts ? "\u91CD\u65B0\u751F\u6210\u6717\u8BFB\u7A3F" : "\u751F\u6210\u6717\u8BFB\u7A3F");
        }
      };
      const list = () => sel.value === "__all" ? allVocab : sources.find((s) => s.path === sel.value)?.items || [];
      btn.onclick = () => {
        const q = this.vocabQueue;
        if (q && !q.paused) {
          q.paused = true;
          q.run++;
          q.audio?.pause();
          if (this.ttsAudio) {
            this.ttsAudio.pause();
            this.ttsAudio = null;
          }
          if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
          txt(btn, "\u7EE7\u7EED");
          btn.removeClass("is-on");
          return;
        }
        if (q && q.paused) {
          q.paused = false;
          txt(btn, "\u6682\u505C");
          btn.addClass("is-on");
          q.step?.();
          return;
        }
        this.playVocabList(list(), { btn, now });
      };
      sel.onchange = () => {
        this.stopVocab();
        txt(now, `\u5171 ${list().length} \u4E2A\u8BCD\u6761`);
      };
    }
    const recent = [...lib.reading, ...lib.listening].sort((a, b) => Number(b.mtime || 0) - Number(a.mtime || 0)).slice(0, 3);
    body.createEl("div", { cls: "elc-sec-title", text: "\u6700\u8FD1\u65B0\u589E" });
    if (!recent.length) {
      body.createEl("div", { cls: "elc-empty", text: "\u8FD8\u6CA1\u6709\u6750\u6599\uFF0C\u70B9\u4E0A\u65B9\u300C\u5BFC\u5165\u6750\u6599\u300D\u5F00\u59CB" });
    }
    for (const it of recent) {
      const kind = it.type === "listening" || String(it.path).startsWith(`${this.plugin.base("\u542C\u529B")}/`) ? "listening" : "reading";
      const card = body.createEl("div", { cls: "elc-card" });
      titleNode(card, it, "elc-card-title");
      card.createEl("div", {
        cls: "elc-card-meta",
        text: `${kind === "listening" ? "\u542C\u529B" : "\u9605\u8BFB"} \xB7 ${it.paragraphs.length} \u6BB5 \xB7 ${it.vocab.length} \u8BCD\u6761`
      });
      card.onclick = () => this.openItem(kind, it);
    }
    body.createEl("div", { cls: "elc-foot", text: "\u6750\u6599\u6765\u81EA vault \u91CC\u7684 Markdown\uFF1B\u8BCD\u6761\u8868\u624B\u6539\u5373\u751F\u6548\u3002" });
  }
  async renderList(body, kind) {
    const lib = await this.plugin.loadLibrary();
    const order = this.plugin.settings.sortOrder === "asc" ? "asc" : "desc";
    const items = sortItems(kind === "reading" ? lib.reading : lib.listening, order);
    const progress = await this.plugin.loadProgress();
    const bar = body.createEl("div", { cls: "elc-list-bar" });
    bar.createEl("span", { cls: "elc-list-count", text: `${items.length} \u7BC7` });
    const sbtn = bar.createEl("button", {
      cls: "elc-sort-btn" + (order === "desc" ? " is-on" : ""),
      text: order === "desc" ? "\u5E8F\u53F7 \u2193 \u5012\u5E8F" : "\u5E8F\u53F7 \u2191 \u6B63\u5E8F"
    });
    sbtn.onclick = async () => {
      this.plugin.settings.sortOrder = order === "desc" ? "asc" : "desc";
      await this.plugin.saveSettings();
      this.render();
    };
    for (const it of items) {
      const card = body.createEl("div", { cls: "elc-card" });
      const rec = progress.items[this.plugin.progressKey(it)];
      const state = this.plugin.reviewState(rec);
      const head = card.createEl("div", { cls: "elc-card-head" });
      titleNode(head, it, "elc-card-title");
      head.createEl("span", { cls: `elc-dot is-${state}`, title: stateLabel(state, rec) });
      const meta = kind === "reading" ? `${it.paragraphs.length} \u6BB5 \xB7 ${it.vocab.length} \u8BCD\u6761 \xB7 ${it.translations.length} \u6BB5\u8BD1\u6587` : `${it.paragraphs.length} \u6BB5 \xB7 ${it.vocab.length} \u8BCD\u6761 \xB7 ${it.audioFile ? "\u6709\u97F3\u9891" : "\u65E0\u97F3\u9891"} \xB7 ${Object.values(it.alignment).flat().filter((l) => l.start !== null).length} \u53E5\u65F6\u95F4\u6233`;
      card.createEl("div", { cls: "elc-card-meta", text: meta });
      if (state !== "new") {
        card.createEl("div", { cls: "elc-card-state", text: stateLabel(state, rec) });
      }
      card.onclick = () => this.openItem(kind, it);
    }
    if (!items.length) body.createEl("div", { cls: "elc-empty", text: "\u8FD8\u6CA1\u6709\u6750\u6599" });
  }
  async renderDetail(body) {
    const it = this.current;
    if (!it) return this.go("home");
    const bar = body.createEl("div", { cls: "elc-detail-bar" });
    const back = bar.createEl("button", { cls: "elc-icon-btn", text: "\u2039" });
    back.onclick = () => this.go(this.kind === "listening" ? "listening" : "reading");
    const path = bar.createEl("div", { cls: "elc-path", text: it.path });
    path.onclick = () => this.app.workspace.openLinkText(it.path, "", false);
    titleNode(body, it, "elc-detail-title");
    body.createEl("div", { cls: "elc-detail-src", text: `${it.source === "not-provided" ? "Section" : it.source} \xB7 ${it.paragraphs.length} \u6BB5` });
    if (this.kind === "listening") await this.renderPlayer(body, it);
    const tools = body.createEl("div", { cls: "elc-tools" });
    const zhBtn = tools.createEl("button", { cls: "elc-btn", text: this.plugin.settings.showZh ? "\u9690\u85CF\u8BD1\u6587" : "\u663E\u793A\u8BD1\u6587" });
    zhBtn.onclick = async () => {
      this.plugin.settings.showZh = !this.plugin.settings.showZh;
      await this.plugin.saveSettings();
      this.render();
    };
    const genBtn = tools.createEl("button", { cls: "elc-btn", text: it.translations.length ? "\u66F4\u65B0\u8BD1\u6587" : "\u751F\u6210\u8BD1\u6587" });
    genBtn.onclick = async () => {
      if (!this.plugin.settings.aiKey) {
        new import_obsidian.Notice("\u5148\u5728\u8BBE\u7F6E\u91CC\u586B AI Key");
        return;
      }
      const label = genBtn.textContent;
      genBtn.disabled = true;
      it.translations = [];
      try {
        await this.plugin.aiRunPipeline(it, { onProgress: (m) => txt(genBtn, m) });
        const md = toMarkdown(it, { type: this.kind === "listening" ? "listening" : "reading", audioFile: it.audioFile || "" });
        await this.app.vault.adapter.write(it.path, md);
        await this.refreshCurrent();
        new import_obsidian.Notice("\u8BD1\u6587\u5DF2\u5199\u5165 Markdown");
      } catch (e) {
        new import_obsidian.Notice(`\u751F\u6210\u8BD1\u6587\u5931\u8D25\uFF1A${e.message || e}`);
        txt(genBtn, label);
      } finally {
        genBtn.disabled = false;
      }
    };
    const pickBtn = tools.createEl("button", { cls: "elc-btn", text: "AI \u6311\u8BCD" });
    pickBtn.title = "\u5206\u6BB5\u8C03\u7528\u6A21\u578B\u6311\u91CD\u70B9\u8BCD\uFF0C\u5199\u56DE\u672C\u9875\u8BCD\u6761\u8868";
    pickBtn.onclick = () => {
      if (!this.plugin.settings.aiKey) {
        new import_obsidian.Notice("\u5148\u5728\u8BBE\u7F6E\u91CC\u586B AI Key");
        return;
      }
      new AiVocabModal(this.app, this.plugin, it, this.kind === "listening" ? "listening" : "reading", () => this.refreshCurrent()).open();
    };
    const quizBtn = tools.createEl("button", { cls: "elc-btn", text: it.quiz?.length ? `\u8BB0\u5FC6\u9898 ${it.quiz.length} \xB7 \u91CD\u65B0\u751F\u6210` : "\u751F\u6210\u8BB0\u5FC6\u9898" });
    quizBtn.title = "AI \u751F\u6210 8 \u9053\u8BB0\u5FC6\u9898\uFF08\u670D\u52A1\u8BCD\u6761\u4E0E\u91CD\u96BE\u70B9\uFF09\uFF0C\u548C\u672C\u5377\u96C5\u601D\u539F\u9898\u5B8C\u5168\u5206\u5F00";
    quizBtn.onclick = async () => {
      quizBtn.disabled = true;
      txt(quizBtn, "\u51FA\u9898\u4E2D\u2026");
      try {
        const quiz = await this.plugin.aiQuiz(it, 8);
        if (quiz.length < 4) throw new Error("\u9898\u76EE\u592A\u5C11\uFF0C\u6362\u4E2A\u6A21\u578B\u518D\u8BD5");
        await this.plugin.saveQuiz(it, quiz);
        new import_obsidian.Notice(`\u5DF2\u751F\u6210 ${quiz.length} \u9053\u9898`);
        await this.refreshCurrent();
      } catch (e) {
        new import_obsidian.Notice(`\u51FA\u9898\u5931\u8D25\uFF1A${String(e?.message || e).slice(0, 80)}`);
      } finally {
        quizBtn.disabled = false;
      }
    };
    if (this.kind === "listening" && it.audioFile && hasNode()) {
      const hasAlign = Object.values(it.alignment || {}).some((arr) => arr.some((l) => l.start !== null));
      const alignBtn = tools.createEl("button", { cls: "elc-btn", text: hasAlign ? "\u91CD\u65B0\u5BF9\u9F50" : "\u81EA\u52A8\u5BF9\u9F50" });
      alignBtn.title = "whisper \u8BC6\u522B\u97F3\u9891 \u2192 \u4E0E\u539F\u6587\u53E5\u5B50\u5BF9\u9F50 \u2192 \u5199\u56DE align \u5757";
      alignBtn.onclick = () => new AlignModal(this.app, this.plugin, it, () => this.refreshCurrent()).open();
    }
    const snSeq = [];
    if (this.kind === "listening" && it.alignment) {
      for (const p of it.paragraphs) for (const l of it.alignment[String(p.id)] || []) snSeq.push(l);
    }
    const snStop = /* @__PURE__ */ new Map();
    snSeq.forEach((l, i) => {
      if (!Number.isFinite(l.end)) return;
      const next = snSeq[i + 1];
      const cap = next && Number.isFinite(next.start) ? next.start - 0.05 : Infinity;
      snStop.set(l, Math.max(l.end + 0.1, Math.min(l.end + 0.6, cap)));
    });
    for (const p of it.paragraphs) {
      const block = body.createEl("div", { cls: "elc-para" });
      if (this.kind === "listening" && it.alignment?.[String(p.id)]) {
        const sns = block.createEl("div", { cls: "elc-sns" });
        for (const line of it.alignment[String(p.id)]) {
          const row = sns.createEl("div", { cls: "elc-sn-row" });
          if (line.start !== null && line.end !== null) {
            const t = row.createEl("button", { cls: "elc-sn-time", text: fmt(line.start) });
            const stopAt = snStop.get(line);
            t.onclick = () => this.seek(line.start, line.end, stopAt);
            const st = row.createEl("span", { cls: "elc-sn-text" });
            paintVocab(st, line.text, it.vocab, (v) => new WordModal(this.app, this.plugin, v, it.title, it, () => this.refreshCurrent()).open());
            row.dataset.start = String(line.start);
            row.dataset.end = String(line.end);
            row.onclick = (e) => {
              if (e.target.closest?.("button, .elc-vocab-hit")) return;
              if (window.getSelection()?.toString().trim()) return;
              this.seek(line.start, line.end, stopAt);
            };
          } else {
            row.createEl("span", { cls: "elc-sn-text is-dim", text: line.text });
          }
        }
      } else {
        const pt = block.createEl("div", { cls: "elc-para-text" });
        paintVocab(pt, p.text, it.vocab, (v) => new WordModal(this.app, this.plugin, v, it.title, it, () => this.refreshCurrent()).open());
      }
      const zh = it.translations.find((t) => String(t.paragraphId) === String(p.id));
      if (this.plugin.settings.showZh && zh?.zh) {
        const zhEl = block.createEl("div", { cls: "elc-para-zh" });
        const zhText = zhEl.createEl("span", { cls: "elc-para-zh-text", text: zh.zh });
        const redo = zhEl.createEl("button", { cls: "elc-para-zh-redo", text: "\u21BB \u91CD\u8BD1" });
        redo.title = "\u53EA\u91CD\u65B0\u7FFB\u8BD1\u8FD9\u4E00\u6BB5\u5E76\u5199\u56DE\u6587\u4EF6";
        redo.onclick = async () => {
          if (redo.hasClass("is-busy")) return;
          redo.addClass("is-busy");
          txt(redo, "\u91CD\u8BD1\u4E2D\u2026");
          try {
            txt(zhText, await this.plugin.retranslateParagraph(it, p));
            new import_obsidian.Notice(`\u7B2C ${p.id} \u6BB5\u5DF2\u91CD\u8BD1`);
          } catch (e) {
            new import_obsidian.Notice(`\u91CD\u8BD1\u5931\u8D25\uFF1A${e && e.message || e}`);
          } finally {
            redo.removeClass("is-busy");
            txt(redo, "\u21BB \u91CD\u8BD1");
          }
        };
      }
    }
    if (it.cards?.length) {
      const cardSec = body.createEl("div", { cls: "elc-kc-article" });
      cardSec.createEl("div", { cls: "elc-sec-title", text: `\u672C\u7BC7\u77E5\u8BC6\u5361\u7247 \xB7 ${it.cards.length}` });
      cardSec.createEl("div", { cls: "elc-sec-hint", text: "\u8BA4\u8BC6\u4F46\u4E0D\u4F1A\u7528\u7684\u8868\u8FBE\uFF1B\u70B9\u5F00\u53EF\u6539\u7591\u95EE\u3001\u91CD\u65B0\u751F\u6210\u89E3\u91CA" });
      const list = cardSec.createEl("div", { cls: "elc-kc-list" });
      for (const c of it.cards) {
        const row = list.createEl("div", { cls: "elc-kc-card" });
        const top = row.createEl("div", { cls: "elc-kc-top" });
        top.createEl("b", { cls: "elc-kc-phrase", text: c.phrase });
        if (c.question) row.createEl("div", { cls: "elc-kc-q", text: c.question });
        row.onclick = () => new KnowledgeCardModal(this.app, this.plugin, it, c.phrase, c.context || "", async () => {
          await this.refreshCurrent();
        }, c).open();
      }
    }
    await this.renderLearnBlock(body, it);
    this.renderFloats(body, it);
  }
  qaThread(it) {
    this._qa = this._qa || /* @__PURE__ */ new Map();
    const key = it.path || it.title || "x";
    if (!this._qa.has(key)) this._qa.set(key, []);
    return this._qa.get(key);
  }
  renderFloats(host, it) {
    document.querySelectorAll(".elc-float-stack").forEach((el) => el.remove());
    const stack = document.body.createEl("div", { cls: "elc-float-stack" });
    this.renderVocabFloat(stack, it);
    this.renderQaFloat(stack, it);
    this.renderNotesFloat(stack, it);
  }
  renderVocabFloat(stack, it) {
    const s = this.plugin.settings;
    const panel = stack.createEl("div", { cls: "elc-float elc-vocabfloat" });
    if (s.vocabCollapsed !== false) panel.addClass("is-collapsed");
    const head = panel.createEl("div", { cls: "elc-notes-head" });
    const label = head.createEl("div", { cls: "elc-notes-label" });
    label.createEl("b", { text: "\u672C\u7BC7\u8BCD\u6761" });
    label.createEl("span", { cls: "elc-notes-state", text: String(it.vocab.length) });
    const fold = head.createEl("button", { cls: "elc-notes-fold", text: panel.hasClass("is-collapsed") ? "\u25B4" : "\u25BE" });
    fold.title = "\u6298\u53E0 / \u5C55\u5F00";
    const box = panel.createEl("div", { cls: "elc-notes-body" });
    const add = box.createEl("button", { cls: "elc-btn elc-vocab-add", text: "\uFF0B \u6DFB\u52A0\u8BCD\u6761" });
    add.onclick = (e) => {
      e.stopPropagation();
      this.openAddVocab("", "");
    };
    const grid = box.createEl("div", { cls: "elc-chips" });
    for (const v of it.vocab) {
      const chip = grid.createEl("button", { cls: "elc-chip" });
      const chipHead = chip.createEl("div", { cls: "elc-chip-head" });
      chipHead.createEl("b", { text: v.word });
      if (v.phonetic) chipHead.createEl("i", { cls: "elc-chip-ipa", text: v.phonetic });
      chip.createEl("span", { text: shortGloss(v.meaning) });
      chip.onclick = (e) => {
        e.stopPropagation();
        new WordModal(this.app, this.plugin, v, it.title, it, () => this.refreshCurrent()).open();
      };
    }
    if (!it.vocab.length) box.createEl("div", { cls: "elc-empty", text: "\u8FD9\u7BC7\u8FD8\u6CA1\u6709\u8BCD\u6761" });
    const setFold = async (collapsed) => {
      panel.toggleClass("is-collapsed", collapsed);
      txt(fold, collapsed ? "\u25B4" : "\u25BE");
      this.plugin.settings.vocabCollapsed = collapsed;
      await this.plugin.saveSettings();
    };
    fold.onclick = (e) => {
      e.stopPropagation();
      setFold(!panel.hasClass("is-collapsed"));
    };
    head.onclick = (e) => {
      if (e.target.closest?.("button")) return;
      setFold(!panel.hasClass("is-collapsed"));
    };
  }
  renderQaFloat(stack, it) {
    const s = this.plugin.settings;
    const panel = stack.createEl("div", { cls: "elc-float elc-qa" });
    if (s.qaCollapsed) panel.addClass("is-collapsed");
    const head = panel.createEl("div", { cls: "elc-notes-head" });
    const label = head.createEl("div", { cls: "elc-notes-label" });
    label.createEl("b", { text: "AI \u5FEB\u901F\u95EE\u7B54" });
    const state = label.createEl("span", { cls: "elc-notes-state", text: "" });
    const fold = head.createEl("button", { cls: "elc-notes-fold", text: s.qaCollapsed ? "\u25B4" : "\u25BE" });
    fold.title = "\u6298\u53E0 / \u5C55\u5F00";
    const box = panel.createEl("div", { cls: "elc-notes-body" });
    const thread = box.createEl("div", { cls: "elc-qa-thread is-hidden" });
    const chip = box.createEl("div", { cls: "elc-qa-chip is-hidden" });
    const wrap = box.createEl("div", { cls: "elc-qa-inputwrap" });
    const input = wrap.createEl("textarea", { cls: "elc-qa-input" });
    input.rows = 2;
    input.placeholder = "\u95EE\u70B9\u4EC0\u4E48\u2026\uFF08\u2318/Ctrl + Enter \u53D1\u9001\uFF09";
    const send = wrap.createEl("button", { cls: "elc-btn is-on elc-qa-send", text: "\u95EE" });
    const setFold = async (collapsed) => {
      panel.toggleClass("is-collapsed", collapsed);
      txt(fold, collapsed ? "\u25B4" : "\u25BE");
      this.plugin.settings.qaCollapsed = collapsed;
      await this.plugin.saveSettings();
    };
    fold.onclick = (e) => {
      e.stopPropagation();
      setFold(!panel.hasClass("is-collapsed"));
    };
    head.onclick = (e) => {
      if (e.target.closest?.("button")) return;
      setFold(!panel.hasClass("is-collapsed"));
    };
    const renderChip = () => {
      const v = this._qaSel || "";
      chip.toggleClass("is-hidden", !v);
      chip.empty();
      if (!v) return;
      const t = chip.createEl("span", { cls: "elc-qa-chip-text", text: `\u5E26\u4E0A\u9009\u4E2D\uFF1A${v.slice(0, 40)}${v.length > 40 ? "\u2026" : ""}` });
      t.title = v;
      const x = chip.createEl("button", { cls: "elc-notes-fold", text: "\xD7" });
      x.onclick = () => {
        this._qaSel = "";
        renderChip();
      };
    };
    const renderThread = () => {
      const list = this.qaThread(it);
      thread.empty();
      thread.toggleClass("is-hidden", !list.length);
      for (const c of list) {
        const item = thread.createEl("div", { cls: "elc-qa-item" });
        const q = item.createEl("div", { cls: "elc-qa-q" });
        if (c.sel) q.createEl("span", { cls: "elc-qa-ref", text: `\u300C${c.sel.slice(0, 26)}${c.sel.length > 26 ? "\u2026" : ""}\u300D` });
        q.createEl("span", { text: c.q });
        const a = item.createEl("div", { cls: "elc-qa-a" });
        if (c.err) a.createEl("div", { cls: "elc-qa-err", text: `\u51FA\u9519\u4E86\uFF1A${c.err}` });
        else if (!c.a) a.createEl("div", { cls: "elc-qa-wait", text: "\u601D\u8003\u4E2D\u2026" });
        else import_obsidian.MarkdownRenderer.render(this.app, c.a, a, it.path || "", this).catch(() => a.setText(c.a));
      }
      thread.scrollTop = thread.scrollHeight;
    };
    const ask = async () => {
      const q = input.value.trim();
      if (!q) return;
      if (!this.plugin.settings.aiKey) return new import_obsidian.Notice("\u5148\u5728\u8BBE\u7F6E\u91CC\u586B API Key \u4E0E\u6A21\u578B");
      const list = this.qaThread(it);
      const entry = { q, a: "", err: "", sel: this._qaSel || "" };
      list.push(entry);
      input.value = "";
      this._qaSel = "";
      renderChip();
      renderThread();
      send.disabled = true;
      txt(state, "\u601D\u8003\u4E2D\u2026");
      try {
        entry.a = await this.plugin.quickAsk(it, q, { selection: entry.sel, history: list.slice(0, -1) });
        txt(state, "");
      } catch (e) {
        entry.err = String(e && e.message || e);
        txt(state, "\u51FA\u9519\u4E86");
      } finally {
        send.disabled = false;
        renderThread();
      }
    };
    send.onclick = ask;
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        ask();
      }
    });
    stack.addEventListener(
      "pointerdown",
      () => {
        const sel = String(window.getSelection() || "").trim();
        if (sel.length > 1 && sel.length < 300) {
          this._qaSel = sel;
          renderChip();
        }
      },
      true
    );
    renderThread();
    renderChip();
  }
  renderNotesFloat(stack, it) {
    const panel = stack.createEl("div", { cls: "elc-float elc-notes-float" });
    if (this.plugin.settings.notesCollapsed) panel.addClass("is-collapsed");
    const head = panel.createEl("div", { cls: "elc-notes-head" });
    const label = head.createEl("div", { cls: "elc-notes-label" });
    label.createEl("b", { text: "\u6211\u7684\u7B14\u8BB0" });
    const state = label.createEl("span", { cls: "elc-notes-state", text: it.notes ? "\u5DF2\u4FDD\u5B58" : "" });
    const fold = head.createEl("button", { cls: "elc-notes-fold", text: "\u25BE" });
    fold.title = "\u6298\u53E0 / \u5C55\u5F00";
    const box = panel.createEl("div", { cls: "elc-notes-body" });
    box.createEl("div", {
      cls: "elc-notes-hint",
      text: "\u53EA\u5B58\u672C\u7BC7 Markdown\uFF0C\u4E0D\u53D1\u7ED9\u6A21\u578B"
    });
    const ta = box.createEl("textarea", { cls: "elc-notes-input" });
    ta.placeholder = "\u968F\u624B\u8BB0\u2026";
    ta.value = it.notes || "";
    ta.rows = 12;
    const setFold = async (collapsed) => {
      panel.toggleClass("is-collapsed", collapsed);
      txt(fold, collapsed ? "\u25B4" : "\u25BE");
      this.plugin.settings.notesCollapsed = collapsed;
      await this.plugin.saveSettings();
    };
    txt(fold, this.plugin.settings.notesCollapsed ? "\u25B4" : "\u25BE");
    fold.onclick = (e) => {
      e.stopPropagation();
      setFold(!panel.hasClass("is-collapsed"));
    };
    head.onclick = (e) => {
      if (e.target.closest?.("button")) return;
      setFold(!panel.hasClass("is-collapsed"));
    };
    let timer = null;
    let saving = false;
    let dirty = false;
    const flush = async () => {
      if (saving) return;
      saving = true;
      dirty = false;
      txt(state, "\u4FDD\u5B58\u4E2D\u2026");
      try {
        await this.plugin.saveNotes(it, ta.value);
        txt(state, "\u5DF2\u4FDD\u5B58");
      } catch (e) {
        txt(state, "\u4FDD\u5B58\u5931\u8D25");
      } finally {
        saving = false;
        if (dirty) flush();
      }
    };
    const queue = () => {
      dirty = true;
      txt(state, "\u672A\u4FDD\u5B58");
      clearTimeout(timer);
      timer = setTimeout(flush, 700);
    };
    ta.addEventListener("input", queue);
    ta.addEventListener("blur", () => {
      clearTimeout(timer);
      if (dirty) flush();
    });
  }
  async renderLearnBlock(body, it) {
    const rec = await this.plugin.progressOf(it);
    const state = this.plugin.reviewState(rec);
    const box = body.createEl("div", { cls: "elc-learn" });
    if (state === "new") {
      const hint = box.createEl("div", { cls: "elc-learn-hint", text: "\u8BFB\u5B8C\u4E86\uFF1F\u6807\u8BB0\u540E\u4F1A\u8FDB\u5165\u590D\u4E60\u961F\u5217\uFF0C\u6309 1/3/7/15/30/60 \u5929\u5FAA\u73AF\u51FA\u9898\u3002" });
      hint.addClass("elc-learn-sub");
      const btn = box.createEl("button", { cls: "elc-btn is-on elc-learn-btn", text: "\u2713 \u6807\u8BB0\u4E3A\u5DF2\u5B66\u4E60" });
      btn.onclick = async () => {
        await this.plugin.setLearned(it, true);
        new import_obsidian.Notice("\u5DF2\u52A0\u5165\u590D\u4E60\u961F\u5217\uFF0C\u660E\u5929\u89C1");
        this.keepScroll();
        this.render();
      };
      return;
    }
    const info = box.createEl("div", { cls: "elc-learn-row" });
    info.createEl("b", { text: state === "archived" ? "\u5DF2\u5F52\u6863" : "\u5DF2\u5B66\u4E60" });
    info.createEl("span", {
      cls: "elc-learn-sub",
      text: [
        rec.learnedAt ? `\u5B66\u4E60\u4E8E ${fmtDay(rec.learnedAt)}` : "",
        `\u7B2C ${Number(rec.rounds || 0) + 1} \u8F6E`,
        state === "archived" ? "\u5DF2\u5B8C\u6210\u5168\u90E8\u95F4\u9694" : `\u4E0B\u6B21 ${fmtDay(rec.dueAt)}`,
        rec.lastScore ? `\u4E0A\u6B21 ${rec.lastScore} \u5206` : ""
      ].filter(Boolean).join(" \xB7 ")
    });
    const acts = box.createEl("div", { cls: "elc-learn-acts" });
    if (state !== "archived") {
      const go = acts.createEl("button", { cls: "elc-btn", text: state === "later" ? "\u63D0\u524D\u590D\u4E60" : "\u5F00\u59CB\u672C\u8F6E\u590D\u4E60" });
      go.onclick = () => this.startSession(it);
    }
    const undo = acts.createEl("button", { cls: "elc-btn", text: "\u64A4\u9500\u5DF2\u5B66\u4E60" });
    undo.onclick = async () => {
      await this.plugin.setLearned(it, false);
      new import_obsidian.Notice("\u5DF2\u64A4\u9500\u5B66\u4E60\u72B6\u6001");
      this.keepScroll();
      this.render();
    };
  }
  async renderCards(body) {
    const lib = await this.plugin.loadLibrary();
    const rows = [];
    for (const it of [...lib.reading, ...lib.listening]) {
      for (const c of it.cards || []) rows.push({ it, c });
    }
    rows.sort((a, b) => String(b.c.created || "").localeCompare(String(a.c.created || "")));
    const head = body.createEl("div", { cls: "elc-kc-head" });
    head.createEl("div", { cls: "elc-sec-title", text: `\u77E5\u8BC6\u5361\u7247 \xB7 ${rows.length}` });
    const search = head.createEl("input", { cls: "elc-kc-search" });
    search.type = "search";
    search.placeholder = "\u641C\u8BCD\u7EC4\u3001\u7591\u95EE\u6216\u89E3\u91CA";
    const list = body.createEl("div", { cls: "elc-kc-list" });
    const draw = (kw) => {
      list.empty();
      const q = String(kw || "").trim().toLowerCase();
      const hit = q ? rows.filter(
        (r) => `${r.c.phrase} ${r.c.question || ""} ${r.c.answer || ""}`.toLowerCase().includes(q)
      ) : rows;
      if (!hit.length) {
        list.createEl("div", {
          cls: "elc-empty",
          text: rows.length ? "\u6CA1\u6709\u5339\u914D\u7684\u5361\u7247" : "\u8FD8\u6CA1\u6709\u77E5\u8BC6\u5361\u7247\uFF1A\u5728\u539F\u6587\u91CC\u9009\u4E2D\u8BCD\u7EC4\uFF0C\u70B9\u300C+ \u77E5\u8BC6\u5361\u7247\u300D"
        });
        return;
      }
      for (const r of hit) {
        const card = list.createEl("div", { cls: "elc-kc-card" });
        const top = card.createEl("div", { cls: "elc-kc-top" });
        top.createEl("b", { cls: "elc-kc-phrase", text: r.c.phrase });
        top.createEl("span", {
          cls: "elc-kc-src",
          text: `${r.it.seq ? r.it.seq + " \xB7 " : ""}${r.it.title}`
        });
        if (r.c.question) card.createEl("div", { cls: "elc-kc-q", text: r.c.question });
        if (r.c.answer) {
          const preview = String(r.c.answer).replace(/[*#>`]/g, "").replace(/\s+/g, " ").trim();
          card.createEl("div", { cls: "elc-kc-a", text: preview.slice(0, 160) + (preview.length > 160 ? "\u2026" : "") });
        }
        card.onclick = () => {
          const idx = hit.findIndex((x) => x.c.id === r.c.id);
          new KnowledgeCardViewer(this.app, this.plugin, hit, idx, async () => {
            this.keepScroll();
            await this.render();
          }).open();
        };
      }
    };
    search.oninput = () => draw(search.value);
    draw("");
  }
  async renderReview(body) {
    const q = await this.plugin.reviewQueue();
    const head = body.createEl("div", { cls: "elc-rv-head" });
    const main = head.createEl("div", { cls: "elc-rv-headmain" });
    main.createEl("b", { text: q.due.length ? `\u4ECA\u65E5\u5230\u671F ${q.due.length} \u7BC7` : "\u4ECA\u5929\u6CA1\u6709\u5230\u671F\u6750\u6599" });
    main.createEl("span", {
      cls: "elc-rv-sub",
      text: `\u961F\u5217 ${q.due.length + q.later.length} \u7BC7 \xB7 \u5DF2\u5F52\u6863 ${q.archived.length} \u7BC7 \xB7 \u672A\u5B66\u4E60 ${q.fresh.length} \u7BC7`
    });
    if (q.due.length) {
      const start = head.createEl("button", { cls: "elc-btn is-on", text: "\u5F00\u59CB\u590D\u4E60" });
      start.onclick = () => this.startSession(q.due[0].item);
    }
    const section = (title, rows, empty, mode) => {
      const sec = body.createEl("div", { cls: "elc-rv-sec" });
      sec.createEl("div", { cls: "elc-sec-title", text: `${title} \xB7 ${rows.length}` });
      if (!rows.length) {
        sec.createEl("div", { cls: "elc-empty", text: empty });
        return;
      }
      for (const row of rows) {
        const c = sec.createEl("div", { cls: "elc-rv-row" });
        const m = c.createEl("div", { cls: "elc-rv-main" });
        m.createEl("b", { text: `${row.item.seq ? `${row.item.seq} \xB7 ` : ""}${row.item.title}` });
        m.createEl("span", {
          cls: "elc-rv-sub",
          text: [
            row.item.type === "listening" ? "\u542C\u529B" : "\u9605\u8BFB",
            stateLabel(row.state, row.rec),
            `${(row.item.vocab || []).length} \u8BCD\u6761`
          ].join(" \xB7 ")
        });
        if (mode === "due") {
          const b = c.createEl("button", { cls: "elc-btn", text: "\u5F00\u59CB" });
          b.onclick = (ev) => {
            ev.stopPropagation();
            this.startSession(row.item);
          };
        }
        c.onclick = () => mode === "due" ? this.startSession(row.item) : this.openItem(row.item.type === "listening" ? "listening" : "reading", row.item);
      }
    };
    const soon = q.later.filter((r) => {
      const d = Date.parse(r.rec.dueAt || "");
      return Number.isFinite(d) && dayDiff(d, Date.now()) <= 7;
    });
    section("\u4ECA\u65E5\u5230\u671F", q.due, "\u6CA1\u6709\u5230\u671F\u6750\u6599\u2014\u2014\u8BFB\u5B8C\u4E00\u7BC7\uFF0C\u5728\u6587\u7AE0\u5E95\u90E8\u70B9\u300C\u6807\u8BB0\u4E3A\u5DF2\u5B66\u4E60\u300D", "due");
    section("\u672A\u6765 7 \u5929", soon, "\u672A\u6765\u4E00\u5468\u6CA1\u6709\u6392\u671F", "later");
    section("\u672A\u5B66\u4E60", q.fresh.slice(0, 60), "\u5168\u90E8\u5B66\u5B8C\u4E86", "fresh");
    section("\u5DF2\u5F52\u6863", q.archived.slice(0, 30), "\u8FD8\u6CA1\u6709\u5F52\u6863\u7684\u6750\u6599", "archived");
  }
  async startSession(item) {
    this.session = {
      item,
      quiz: [],
      idx: 0,
      picked: null,
      correct: 0,
      wrong: [],
      loading: true,
      why: "",
      from: "",
      result: null
    };
    this.mode = "session";
    this.render();
    let r;
    try {
      r = await this.plugin.ensureQuiz(item, 10);
    } catch (e) {
      r = { quiz: [], from: "local", why: String(e?.message || e) };
    }
    if (!this.session || this.session.item !== item) return;
    this.session.quiz = r.quiz || [];
    this.session.from = r.from || "";
    this.session.why = r.why || "";
    this.session.loading = false;
    this.render();
  }
  async renderSession(body) {
    const s = this.session;
    if (!s) return this.go("review");
    const { item } = s;
    const bar = body.createEl("div", { cls: "elc-detail-bar" });
    const back = bar.createEl("button", { cls: "elc-icon-btn", text: "\u2039" });
    back.onclick = () => {
      this.session = null;
      this.go("review");
    };
    bar.createEl("div", { cls: "elc-path", text: `\u590D\u4E60 \xB7 ${item.seq ? `${item.seq} \xB7 ` : ""}${item.title}` });
    if (s.loading) {
      body.createEl("div", { cls: "elc-rv-loading", text: "\u6B63\u5728\u51FA\u9898\u2026\uFF08\u9996\u6B21\u4F1A\u8C03\u7528 AI \u5E76\u5199\u8FDB Markdown\uFF0C\u4E4B\u540E\u76F4\u63A5\u590D\u7528\uFF09" });
      return;
    }
    if (!s.quiz.length) {
      body.createEl("div", { cls: "elc-empty", text: s.why || "\u8FD9\u7BC7\u51FA\u4E0D\u4E86\u9898\uFF1A\u8BCD\u6761\u592A\u5C11\uFF0C\u5148\u7528\u300CAI \u6311\u8BCD\u300D\u8865\u51E0\u4E2A\u8BCD\u6761" });
      const b = body.createEl("button", { cls: "elc-btn", text: "\u8FD4\u56DE\u590D\u4E60" });
      b.onclick = () => {
        this.session = null;
        this.go("review");
      };
      return;
    }
    if (s.idx >= s.quiz.length) return this.renderResult(body);
    const q = s.quiz[s.idx];
    const top = body.createEl("div", { cls: "elc-rv-progress" });
    const fill = top.createEl("i");
    fill.style.width = `${s.idx / s.quiz.length * 100}%`;
    top.createEl("span", { cls: "elc-rv-count", text: `${s.idx + 1}/${s.quiz.length}` });
    const card = body.createEl("div", { cls: "elc-q" });
    card.createEl("div", { cls: "elc-q-tag", text: q.type === "tf" ? "\u5224\u65AD" : "\u9009\u62E9" });
    card.createEl("div", { cls: "elc-q-text", text: q.question });
    const opts = card.createEl("div", { cls: "elc-q-opts" });
    const letters = ["A", "B", "C", "D"];
    const answered = s.picked !== null;
    q.options.forEach((o, i) => {
      const id = q.type === "tf" ? i === 0 ? "T" : "F" : letters[i];
      const b = opts.createEl("button", { cls: "elc-q-opt" });
      if (q.type === "tf") {
        b.addClass("is-tf");
        b.createEl("span", { text: /^(true|t)$/i.test(String(o).trim()) ? "\u6B63\u786E" : /^(false|f)$/i.test(String(o).trim()) ? "\u9519\u8BEF" : o });
      } else {
        b.createEl("span", { cls: "elc-q-letter", text: id });
        b.createEl("span", { text: o });
      }
      if (answered) {
        b.disabled = true;
        if (id === q.answer) b.addClass("is-right");
        else if (id === s.picked) b.addClass("is-wrong");
      } else {
        b.onclick = () => this.answerQuestion(id);
      }
    });
    if (!answered) return;
    const ok = s.picked === q.answer;
    const fb = body.createEl("div", { cls: "elc-q-fb" });
    const ansText = q.type === "tf" ? q.answer === "T" ? "\u6B63\u786E" : "\u9519\u8BEF" : q.answer;
    fb.createEl("b", { cls: ok ? "is-ok" : "is-no", text: ok ? "\u7B54\u5BF9" : `\u7B54\u9519 \xB7 \u6B63\u786E\u7B54\u6848 ${ansText}` });
    if (q.quote) fb.createEl("div", { cls: "elc-q-quote", text: q.quote });
    if (q.analysis) fb.createEl("div", { cls: "elc-q-ana", text: q.analysis });
    const next = fb.createEl("button", {
      cls: "elc-btn is-on",
      text: s.idx + 1 >= s.quiz.length ? "\u67E5\u770B\u7ED3\u679C" : "\u4E0B\u4E00\u9898"
    });
    next.onclick = () => {
      s.idx += 1;
      s.picked = null;
      this.render();
    };
  }
  answerQuestion(id) {
    const s = this.session;
    if (!s || s.picked !== null) return;
    const q = s.quiz[s.idx];
    s.picked = id;
    if (id === q.answer) s.correct += 1;
    else {
      const hit = (s.item.vocab || []).find(
        (v) => v.word && new RegExp(`\\b${v.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(q.question)
      );
      if (hit) s.wrong.push(hit.word);
    }
    this.render();
  }
  async renderResult(body) {
    const s = this.session;
    if (!s.result) {
      s.result = await this.plugin.finishRound(s.item, {
        total: s.quiz.length,
        correct: s.correct,
        wrong: s.wrong
      });
    }
    const r = s.result;
    const total = s.quiz.length;
    const score = total ? Math.round(s.correct / total * 100) : 0;
    const card = body.createEl("div", { cls: "elc-rv-result" });
    card.createEl("div", { cls: `elc-rv-score ${r.pass ? "is-pass" : "is-fail"}`, text: `${s.correct}/${total} \xB7 ${score} \u5206` });
    card.createEl("div", {
      cls: "elc-rv-sub",
      text: r.pass ? r.archived ? "\u5168\u90E8\u95F4\u9694\u5B8C\u6210\uFF0C\u5DF2\u5F52\u6863" : `\u901A\u8FC7 \xB7 \u5347\u5230\u7B2C ${r.level + 1} \u7EA7 \xB7 \u4E0B\u6B21 ${fmtDay(r.dueAt)}` : `\u672A\u8FC7 80% \xB7 \u964D\u5230\u7B2C ${r.level + 1} \u7EA7 \xB7 \u4E0B\u6B21 ${fmtDay(r.dueAt)}\uFF08\u660E\u5929\u91CD\u6765\uFF09`
    });
    if (s.wrong.length) {
      const wrap = card.createEl("div", { cls: "elc-rv-wrong" });
      wrap.createEl("span", { text: "\u672C\u8F6E\u9519\u8BCD\uFF1A" });
      for (const w of [...new Set(s.wrong)]) wrap.createEl("b", { text: w });
    }
    const acts = card.createEl("div", { cls: "elc-learn-acts" });
    const again = acts.createEl("button", { cls: "elc-btn", text: "\u518D\u7EC3\u4E00\u8F6E" });
    again.onclick = () => this.startSession(s.item);
    const done = acts.createEl("button", { cls: "elc-btn is-on", text: "\u56DE\u5230\u590D\u4E60" });
    done.onclick = () => {
      this.session = null;
      this.go("review");
    };
    const open = acts.createEl("button", { cls: "elc-btn", text: "\u770B\u539F\u6587" });
    open.onclick = () => {
      this.session = null;
      this.openItem(s.item.type === "listening" ? "listening" : "reading", s.item);
    };
  }
  setFollow(on) {
    this.follow = on;
    const back = this.root?.querySelector(".elc-fab-back");
    if (back) back.toggleClass("is-on", !on);
  }
  async renderPlayer(body, it) {
    if (!it.audioFile) {
      body.createEl("div", { cls: "elc-empty", text: "\u8FD9\u4EFD\u6750\u6599\u6CA1\u6709\u97F3\u9891" });
      return;
    }
    const vaultPath = it.path.replace(/[^/]+$/, "") + it.audioFile;
    let src;
    try {
      src = this.app.vault.adapter.getResourcePath(vaultPath);
    } catch (e) {
      body.createEl("div", { cls: "elc-empty", text: `\u97F3\u9891\u8DEF\u5F84\u65E0\u6548\uFF1A${vaultPath}` });
      return;
    }
    const seq = alignSeq(it);
    const player = body.createEl("div", { cls: "elc-player" });
    let audio = this.plugin.audio;
    if (!audio || this.plugin.audioSrc !== src) {
      if (audio) audio.pause();
      audio = new Audio(src);
      audio.preload = "metadata";
      this.plugin.audio = audio;
      this.plugin.audioSrc = src;
    }
    audio.playbackRate = this.plugin.rate || 1;
    this.audioStopAt = null;
    const r1 = player.createEl("div", { cls: "elc-player-row" });
    const play = r1.createEl("button", { cls: "elc-play" });
    const fab = this.root.createEl("button", { cls: "elc-fab" });
    fab.title = "\u64AD\u653E / \u6682\u505C";
    const back = this.root.createEl("button", { cls: "elc-fab elc-fab-back" });
    back.title = "\u56DE\u5230\u5F53\u524D\u6717\u8BFB\u4F4D\u7F6E";
    (0, import_obsidian.setIcon)(play, "play");
    (0, import_obsidian.setIcon)(fab, "play");
    (0, import_obsidian.setIcon)(back, "target");
    back.onclick = () => {
      this.setFollow(true);
      this.curRow?.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    body.addEventListener("wheel", () => {
      if (this.follow) this.setFollow(false);
    }, { passive: true });
    const time = r1.createEl("span", { cls: "elc-time", text: "00:00" });
    const bar = r1.createEl("div", { cls: "elc-bar" });
    const fill = bar.createEl("i");
    const durEl = r1.createEl("span", { cls: "elc-time", text: "--:--" });
    const update = () => {
      const d = audio.duration || it.duration || 0;
      fill.style.width = d ? `${Math.min(100, audio.currentTime / d * 100)}%` : "0%";
      txt(time, fmt(audio.currentTime));
      if (d) txt(durEl, fmt(d));
      if (this.loopRange && this.loopRange.on && audio.currentTime >= this.loopRange.end) {
        audio.currentTime = this.loopRange.start;
        this.audioStopAt = null;
        audio.play();
      } else if (this.audioStopAt !== null && audio.currentTime >= this.audioStopAt) {
        this.audioStopAt = null;
        audio.pause();
      }
      if (this.plugin.settings.skipIntro && seq.length && !(this.loopRange && this.loopRange.on)) {
        const first = seq[0];
        const last = seq[seq.length - 1];
        const t = audio.currentTime;
        if (t < first.start - 0.2) {
          audio.currentTime = first.start;
        } else if (t >= last.end + 0.6) {
          this.audioStopAt = null;
          audio.pause();
        } else {
          for (let i = 0; i < seq.length - 1; i++) {
            const g0 = seq[i].end + 0.6;
            const g1 = seq[i + 1].start;
            if (g1 - g0 > 3 && t >= g0 && t < g1 - 0.2) {
              audio.currentTime = g1;
              break;
            }
          }
        }
      }
      let cur = null;
      for (const row of this.root.querySelectorAll(".elc-sn-row")) {
        const s = Number(row.dataset.start);
        const e = Number(row.dataset.end);
        const on2 = Number.isFinite(s) && audio.currentTime >= s && audio.currentTime <= e;
        row.toggleClass("is-on", on2);
        if (on2) cur = row;
      }
      if (cur && cur !== this.curRow) {
        this.curRow = cur;
        if (this.follow) cur.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    };
    const sync = (playing) => {
      (0, import_obsidian.setIcon)(play, playing ? "pause" : "play");
      (0, import_obsidian.setIcon)(fab, playing ? "pause" : "play");
      fab.toggleClass("is-playing", playing);
    };
    const toggle = () => {
      if (audio.paused) {
        this.audioStopAt = null;
        this.setFollow(true);
        const last = seq[seq.length - 1];
        if (this.plugin.settings.skipIntro && last && audio.currentTime >= last.end + 0.6) {
          audio.currentTime = seq[0].start;
        }
        audio.play();
      } else {
        audio.pause();
      }
    };
    const on = (ev, fn) => {
      audio.addEventListener(ev, fn);
      this._audioHandlers.push([ev, fn]);
    };
    play.onclick = toggle;
    fab.onclick = toggle;
    on("timeupdate", update);
    on("loadedmetadata", update);
    on("play", () => sync(true));
    on("pause", () => sync(false));
    on("ended", () => {
      this.audioStopAt = null;
      sync(false);
    });
    update();
    sync(!audio.paused);
    bar.onclick = (e) => {
      const d = audio.duration || it.duration || 0;
      if (!d) return;
      const box = bar.getBoundingClientRect();
      audio.currentTime = Math.max(0, Math.min(d, (e.clientX - box.left) / box.width * d));
      update();
    };
    const r2 = player.createEl("div", { cls: "elc-player-tools" });
    const mk = (label, fn) => {
      const b = r2.createEl("button", { cls: "elc-btn", text: label });
      b.onclick = fn;
      return b;
    };
    mk("\xAB 15s", () => audio.currentTime = Math.max(0, audio.currentTime - 15));
    mk("15s \xBB", () => audio.currentTime = audio.currentTime + 15);
    const rateBtn = mk(`${this.plugin.rate || 1}x`, () => {
      const r = this.plugin.rate || 1;
      this.plugin.rate = r === 1 ? 0.75 : r === 0.75 ? 1.25 : r === 1.25 ? 1.5 : 1;
      audio.playbackRate = this.plugin.rate;
      txt(rateBtn, `${this.plugin.rate}x`);
    });
    const loopBtn = mk("\u5FAA\u73AF\u5F53\u524D\u53E5", () => {
      const on2 = !(this.loopRange && this.loopRange.on);
      this.loopRange = on2 ? { ...this.loopRange || { start: 0, end: 0 }, on: on2 } : null;
      if (this.loopRange && !this.loopRange.end) {
        new import_obsidian.Notice("\u5148\u70B9\u4E00\u53E5\u8BDD\u518D\u5F00\u5FAA\u73AF");
        this.loopRange = null;
        return;
      }
      loopBtn.toggleClass("is-on", on2);
    });
    if (this.loopRange?.on) loopBtn.addClass("is-on");
    if (seq.length) {
      const wrap = r2.createEl("label", { cls: "elc-skip" });
      const box = wrap.createEl("input", { type: "checkbox" });
      box.checked = !!this.plugin.settings.skipIntro;
      wrap.createEl("span", { text: "\u8DF3\u8FC7\u65E0\u5173\u5185\u5BB9" });
      wrap.title = "\u8DF3\u8FC7\u539F\u6587\u4E4B\u5916\u7684\u5F00\u573A\u4ECB\u7ECD\u3001section \u8FC7\u6E21\u4E0E\u7ED3\u5C3E";
      box.onchange = async () => {
        this.plugin.settings.skipIntro = box.checked;
        await this.plugin.saveSettings();
        update();
      };
    }
  }
  seek(start, end, stopAt) {
    const audio = this.plugin.audio;
    if (!audio) return;
    audio.currentTime = start;
    const stop = Number.isFinite(stopAt) ? stopAt : Number.isFinite(end) ? end : null;
    this.audioStopAt = this.loopRange?.on ? null : stop;
    this.setFollow(true);
    audio.play();
    if (this.loopRange) this.loopRange = { start, end: stop, on: this.loopRange.on };
  }
};
var AiVocabModal = class extends import_obsidian.Modal {
  constructor(app, plugin, material, type, onDone = null) {
    super(app);
    this.plugin = plugin;
    this.material = material;
    this.type = type;
    this.onDone = onDone;
    this.running = false;
    this.cancelled = false;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl("div", { cls: "elc-modal-word", text: "AI \u6311\u8BCD" });
    contentEl.createEl("div", {
      cls: "elc-import-hint",
      text: "\u6309\u6BB5\u843D\u9010\u6BB5\u8C03\u7528\u6A21\u578B\uFF1A\u6BCF\u6BB5\u770B\u539F\u6587\uFF08\u6709\u8BD1\u6587\u5C31\u4E00\u8D77\u7ED9\uFF09\uFF0C\u53EA\u6311\u672C\u6BB5\u81EA\u5DF1\u7684\u91CD\u70B9\u8BCD\uFF0C\u5DF2\u6536\u5F55\u7684\u81EA\u52A8\u8DF3\u8FC7\u3002\u6BB5\u843D\u8D8A\u591A\u8017\u65F6\u8D8A\u957F\u3002"
    });
    const state = { perPara: 3 };
    new import_obsidian.Setting(contentEl).setName("\u6BCF\u6BB5\u8BCD\u6761\u6570").setDesc("\u77ED\u6BB5\u53EF\u80FD\u6311\u4E0D\u6EE1\uFF1B\u957F\u6BB5\u6309\u8FD9\u4E2A\u6570\u63A7\u5236\u4E0A\u9650\u611F").addDropdown((d) => {
      for (const n of [1, 2, 3, 4, 5]) d.addOption(String(n), `${n} \u4E2A`);
      d.setValue("3").onChange((v) => state.perPara = Number(v));
    });
    const skip = this.material.paragraphs.length;
    this.status = contentEl.createEl("div", { cls: "elc-import-status", text: `\u5F85\u6311\u8BCD\uFF1A${skip} \u6BB5 \xB7 \u73B0\u6709\u8BCD\u6761 ${this.material.vocab.length} \u6761` });
    this.logEl = contentEl.createEl("pre", { cls: "elc-align-log elc-pick-log", text: "" });
    const row = contentEl.createEl("div", { cls: "elc-modal-row" });
    this.btn = row.createEl("button", { cls: "elc-btn is-on", text: "\u5F00\u59CB\u6311\u8BCD" });
    this.btn.onclick = () => this.running ? this.stop() : this.start(state.perPara);
    const close = row.createEl("button", { cls: "elc-btn", text: "\u5173\u95ED" });
    close.onclick = () => {
      this.cancelled = true;
      this.close();
    };
  }
  log(line) {
    if (!this.logEl) return;
    this.logEl.textContent += `${line}
`;
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }
  async start(perPara) {
    this.running = true;
    this.cancelled = false;
    txt(this.btn, "\u505C\u6B62");
    try {
      const { added, fails } = await this.plugin.aiPickVocabAll(this.material, {
        perPara,
        onProgress: (m) => {
          if (!this.cancelled) txt(this.status, m);
        }
      });
      if (this.cancelled) return;
      const md = toMarkdown(this.material, { type: this.type, audioFile: this.material.audioFile || "" });
      await this.app.vault.adapter.write(this.material.path, md);
      txt(this.status, `\u5B8C\u6210\uFF1A\u65B0\u589E ${added.length} \u6761${fails.length ? ` \xB7 \u5931\u8D25 ${fails.join(" ")}` : ""}`);
      if (added.length) this.log(added.map((w) => `\xB7 ${w}`).join("\n"));
      if (this.onDone) await this.onDone();
      new import_obsidian.Notice(`AI \u6311\u8BCD\u5B8C\u6210\uFF1A\u65B0\u589E ${added.length} \u6761`);
    } catch (e) {
      txt(this.status, `\u5931\u8D25\uFF1A${e.message || e}`);
    } finally {
      this.running = false;
      if (!this.cancelled) txt(this.btn, "\u518D\u6311\u4E00\u6B21");
    }
  }
  stop() {
    this.cancelled = true;
    txt(this.status, "\u5DF2\u505C\u6B62\uFF08\u672C\u6BB5\u7ED3\u679C\u4E0D\u5199\u5165\uFF09");
    txt(this.btn, "\u5F00\u59CB\u6311\u8BCD");
    this.running = false;
  }
};
var ElcSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    const scrollChain = [];
    let scNode = containerEl;
    for (let i = 0; i < 5 && scNode; i++) {
      scrollChain.push([scNode, scNode.scrollTop]);
      scNode = scNode.parentElement;
    }
    containerEl.empty();
    const mobile = Boolean(import_obsidian.Platform?.isMobileApp || import_obsidian.Platform?.isMobile);
    containerEl.createEl("h2", { text: "\u82F1\u8BED\u5B66\u4E60\u4E2D\u5FC3" });
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: mobile ? "\u79FB\u52A8\u7AEF\u53EA\u4FDD\u7559\u4E91\u7AEF\u80FD\u529B\u8BBE\u7F6E\uFF1B\u672C\u673A whisper \u5BF9\u9F50\u4E0E Edge TTS \u6717\u8BFB\u4F9D\u8D56\u684C\u9762\u7AEF\u547D\u4EE4\uFF0C\u5DF2\u9690\u85CF\u3002" : "\u76EE\u5F55\u91CC\u9700\u8981 reading/ \u4E0E listening/ \u4E24\u4E2A\u5B50\u6587\u4EF6\u5939\uFF0C\u6BCF\u7BC7\u6750\u6599\u4E00\u4E2A Markdown\uFF1B\u7559\u7A7A\u8868\u793A\u4F7F\u7528 vault \u6839\u76EE\u5F55\u3002"
    });
    requestAnimationFrame(() => {
      for (const [node, top] of scrollChain) {
        if (node && node.isConnected) node.scrollTop = top;
      }
    });
    new import_obsidian.Setting(containerEl).setName("\u6570\u636E\u76EE\u5F55").setDesc("\u76F8\u5BF9 vault \u7684\u8DEF\u5F84\uFF0C\u4F8B\u5982 English\uFF1B\u7559\u7A7A\u5219\u4E3A\u6839\u76EE\u5F55").addText(
      (t) => t.setPlaceholder("English").setValue(this.plugin.settings.dataRoot).onChange(async (v) => {
        this.plugin.settings.dataRoot = v.trim();
        await this.plugin.saveSettings();
        await this.plugin.loadLibrary(true);
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u9ED8\u8BA4\u663E\u793A\u8BD1\u6587").addToggle(
      (t) => t.setValue(this.plugin.settings.showZh).onChange(async (v) => {
        this.plugin.settings.showZh = v;
        await this.plugin.saveSettings();
      })
    );
    if (!mobile) {
      containerEl.createEl("h3", { text: "\u542C\u529B\u5BF9\u9F50\uFF08whisper\uFF09" });
      containerEl.createEl("p", {
        cls: "setting-item-description",
        text: "\u5728\u542C\u529B\u8BE6\u60C5\u9875\u70B9\u300C\u81EA\u52A8\u5BF9\u9F50\u300D\u65F6\u8C03\u7528\u672C\u673A whisper\uFF0C\u628A\u53E5\u7EA7\u65F6\u95F4\u6233\u5199\u56DE Markdown \u7684 align \u5757\u3002\u9700\u8981\u672C\u673A\u6709 uv \u6216 python3\uFF0C\u9996\u6B21\u4F1A\u4E0B\u8F7D\u4F9D\u8D56\u4E0E\u6A21\u578B\u3002"
      });
      new import_obsidian.Setting(containerEl).setName("ASR \u547D\u4EE4").setDesc("\u53EF\u6267\u884C\u547D\u4EE4\uFF0C\u540E\u9762\u4F1A\u81EA\u52A8\u8FFD\u52A0 asr-align.py \u4E0E\u53C2\u6570\u3002\u9ED8\u8BA4\u7528 uv \u4E34\u65F6\u73AF\u5883\uFF0C\u4E0D\u6C61\u67D3\u5168\u5C40").addText(
        (t) => t.setPlaceholder("/opt/homebrew/bin/uv run --with openai-whisper python").setValue(this.plugin.settings.asrCmd || "").onChange(async (v) => {
          this.plugin.settings.asrCmd = v.trim();
          await this.plugin.saveSettings();
        })
      );
      new import_obsidian.Setting(containerEl).setName("whisper \u6A21\u578B").setDesc("base.en \u7EA6 150MB\uFF0C\u7CBE\u5EA6\u4E00\u822C\u4F46\u5FEB\uFF1Bsmall.en \u7EA6 500MB\uFF0C\u4EBA\u540D\u4E0E\u8FDE\u8BFB\u66F4\u7A33").addDropdown(
        (d) => d.addOption("tiny.en", "tiny.en").addOption("base.en", "base.en").addOption("small.en", "small.en").addOption("medium.en", "medium.en").setValue(this.plugin.settings.asrModel || "base.en").onChange(async (v) => {
          this.plugin.settings.asrModel = v;
          await this.plugin.saveSettings();
        })
      );
      containerEl.createEl("h3", { text: "\u8BCD\u6761\u6717\u8BFB\uFF08Edge TTS\uFF09" });
      containerEl.createEl("p", {
        cls: "setting-item-description",
        text: "\u9996\u9875\u8BCD\u6761\u64AD\u653E\u5668\u7528\u5FAE\u8F6F Edge \u795E\u7ECF\u8BED\u97F3\uFF0C\u8054\u7F51\u5408\u6210\u540E\u7F13\u5B58\u5230 _elc/tts\uFF0C\u91CD\u590D\u542C\u4E0D\u518D\u8BF7\u6C42\u3002\u9996\u6B21\u4F1A\u7531 uv \u5B89\u88C5 edge-tts\u3002"
      });
      new import_obsidian.Setting(containerEl).setName("TTS \u547D\u4EE4").setDesc("\u53EF\u6267\u884C\u547D\u4EE4\uFF0C\u540E\u9762\u81EA\u52A8\u8FFD\u52A0 tts-edge.py \u4E0E\u53C2\u6570").addText(
        (t) => t.setPlaceholder("/opt/homebrew/bin/uv run --with edge-tts python").setValue(this.plugin.settings.ttsCmd || "").onChange(async (v) => {
          this.plugin.settings.ttsCmd = v.trim();
          await this.plugin.saveSettings();
        })
      );
      new import_obsidian.Setting(containerEl).setName("\u4E2D\u6587\u97F3\u8272").addDropdown(
        (d) => d.addOption("zh-CN-XiaoxiaoNeural", "\u6653\u6653 \xB7 \u5973\u58F0").addOption("zh-CN-XiaoyiNeural", "\u6653\u4F0A \xB7 \u5973\u58F0").addOption("zh-CN-YunxiNeural", "\u4E91\u5E0C \xB7 \u7537\u58F0").addOption("zh-CN-YunyangNeural", "\u4E91\u626C \xB7 \u7537\u58F0").setValue(this.plugin.settings.ttsVoiceZh || "zh-CN-XiaoxiaoNeural").onChange(async (v) => {
          this.plugin.settings.ttsVoiceZh = v;
          await this.plugin.saveSettings();
        })
      );
      new import_obsidian.Setting(containerEl).setName("\u82F1\u6587\u97F3\u8272").setDesc("\u96C5\u601D\u4EE5\u82F1\u97F3\u4E3A\u4E3B\uFF0C\u9ED8\u8BA4 Sonia\uFF08\u82F1\u97F3\u5973\u58F0\uFF09").addDropdown(
        (d) => d.addOption("en-GB-SoniaNeural", "Sonia \xB7 \u82F1\u97F3\u5973\u58F0").addOption("en-GB-RyanNeural", "Ryan \xB7 \u82F1\u97F3\u7537\u58F0").addOption("en-US-AriaNeural", "Aria \xB7 \u7F8E\u97F3\u5973\u58F0").addOption("en-US-GuyNeural", "Guy \xB7 \u7F8E\u97F3\u7537\u58F0").setValue(this.plugin.settings.ttsVoiceEn || "en-GB-SoniaNeural").onChange(async (v) => {
          this.plugin.settings.ttsVoiceEn = v;
          await this.plugin.saveSettings();
        })
      );
      new import_obsidian.Setting(containerEl).setName("\u8BED\u901F").setDesc("Edge TTS \u901F\u7387\uFF0C\u5982 +0%\u3001-10%\u3001+15%").addText(
        (t) => t.setPlaceholder("+0%").setValue(this.plugin.settings.ttsRate || "+0%").onChange(async (v) => {
          this.plugin.settings.ttsRate = v.trim() || "+0%";
          await this.plugin.saveSettings();
        })
      );
    }
    containerEl.createEl("h3", { text: "AI \u751F\u6210\uFF08\u5BFC\u5165\u65F6\u7528\uFF09" });
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: "\u9009\u670D\u52A1\u5546\u5E76\u586B Key\uFF1B\u5BFC\u5165\u65F6\u52FE\u9009\u300CAI \u751F\u6210\u8BD1\u6587\u300D\u624D\u4F1A\u8C03\u7528\uFF0CKey \u53EA\u5B58\u5728\u672C vault \u7684\u63D2\u4EF6\u6570\u636E\u91CC\u3002"
    });
    new import_obsidian.Setting(containerEl).setName("\u63D0\u793A\u8BCD").setDesc("\u67E5\u770B\u6240\u6709 AI \u529F\u80FD\u5F53\u524D\u5B9E\u9645\u53D1\u9001\u7684 system / user \u5185\u5BB9").addButton((b) => b.setButtonText("\u67E5\u770B\u5168\u90E8\u63D0\u793A\u8BCD").onClick(() => new PromptCatalogModal(this.app).open()));
    new import_obsidian.Setting(containerEl).setName("\u670D\u52A1\u5546").setDesc("OpenRouter \u53EF\u76F4\u63A5\u62C9\u53D6\u5F53\u524D\u514D\u8D39\u6A21\u578B\uFF1B\u81EA\u5B9A\u4E49\u586B\u4EFB\u610F OpenAI \u517C\u5BB9\u5730\u5740").addDropdown(
      (d) => d.addOption("zhipu", "\u667A\u8C31 BigModel").addOption("openrouter", "OpenRouter").addOption("custom", "\u81EA\u5B9A\u4E49\uFF08OpenAI \u517C\u5BB9\uFF09").setValue(this.plugin.detectProvider()).onChange(async (v) => {
        this.plugin.settings.aiProvider = v;
        const base = this.plugin.providerBase(v);
        if (base) this.plugin.settings.aiBase = base;
        await this.plugin.saveSettings();
        this.display();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u63A5\u53E3\u5730\u5740").setDesc("\u4F8B\u5982 https://api.openai.com/v1 \u6216\u81EA\u5EFA\u7F51\u5173\u5730\u5740").addText(
      (t) => t.setPlaceholder("https://api.openai.com/v1").setValue(this.plugin.settings.aiBase || "").onChange(async (v) => {
        this.plugin.settings.aiBase = v.trim();
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("API Key").addText((t) => {
      t.inputEl.type = "password";
      t.setPlaceholder("sk-\u2026").setValue(this.plugin.settings.aiKey || "").onChange(async (v) => {
        this.plugin.settings.aiKey = v.trim();
        await this.plugin.saveSettings();
      });
    });
    if (this.plugin.detectProvider() === "openrouter") {
      const models = Array.isArray(this.plugin.settings.orModels) ? this.plugin.settings.orModels : [];
      const status = containerEl.createEl("p", { cls: "setting-item-description" });
      const showStatus = () => {
        const ts = this.plugin.settings.orFetched;
        txt(
          status,
          models.length ? `\u5DF2\u7F13\u5B58 ${models.length} \u4E2A\u514D\u8D39\u6A21\u578B${ts ? " \xB7 " + new Date(ts).toLocaleString() : ""}` : "\u8FD8\u6CA1\u62C9\u53D6\uFF1A\u586B\u597D Key \u540E\u70B9\u300C\u62C9\u53D6 / \u5237\u65B0\u300D"
        );
      };
      showStatus();
      new import_obsidian.Setting(containerEl).setName("\u514D\u8D39\u6A21\u578B").setDesc("\u8C03\u7528 /models \u63A5\u53E3\uFF0C\u53EA\u4FDD\u7559 pricing \u4E3A 0 \u7684\u6A21\u578B").addButton(
        (b) => b.setButtonText("\u62C9\u53D6 / \u5237\u65B0").onClick(async () => {
          dis(b.buttonEl, true);
          txt(b.buttonEl, "\u62C9\u53D6\u4E2D\u2026");
          try {
            const list = await this.plugin.fetchOpenRouterFree();
            new import_obsidian.Notice(`\u62C9\u5230 ${list.length} \u4E2A\u514D\u8D39\u6A21\u578B`);
            this.display();
          } catch (e) {
            new import_obsidian.Notice(`\u62C9\u53D6\u5931\u8D25\uFF1A${e.message || e}`);
            txt(status, `\u62C9\u53D6\u5931\u8D25\uFF1A${e.message || e}`);
          } finally {
            dis(b.buttonEl, false);
            txt(b.buttonEl, "\u62C9\u53D6 / \u5237\u65B0");
          }
        })
      );
      if (!models.length && (this.plugin.settings.aiKey || "").trim() && !this._orFetching && !this.plugin.settings.orFetched) {
        this._orFetching = true;
        txt(status, "\u81EA\u52A8\u62C9\u53D6\u4E2D\u2026");
        this.plugin.fetchOpenRouterFree().then(() => {
          this._orFetching = false;
          this.display();
        }).catch((e) => {
          this._orFetching = false;
          txt(status, `\u81EA\u52A8\u62C9\u53D6\u5931\u8D25\uFF1A${e.message || e}\uFF08\u53EF\u70B9\u6309\u94AE\u91CD\u8BD5\uFF09`);
        });
      }
      if (models.length) {
        new import_obsidian.Setting(containerEl).setName("\u9009\u62E9\u514D\u8D39\u6A21\u578B").setDesc("\u5199\u5165\u300C\u6A21\u578B\u540D\u300D\uFF0C\u4E5F\u53EF\u4EE5\u76F4\u63A5\u5728\u4E0B\u4E00\u6761\u91CC\u624B\u6539").addDropdown((d) => {
          d.addOption("", "\uFF08\u672A\u9009\u62E9\uFF09");
          for (const m of models) d.addOption(m.id, `${m.name} \xB7 ${m.id}`);
          d.setValue(this.plugin.settings.aiModel || "").onChange(async (v) => {
            this.plugin.settings.aiModel = v;
            await this.plugin.saveSettings();
          });
        });
      }
    }
    new import_obsidian.Setting(containerEl).setName("\u6A21\u578B\u540D").setDesc("\u4F8B\u5982 gpt-4o-mini / openrouter/free-model-id").addText(
      (t) => t.setPlaceholder("gpt-4o-mini").setValue(this.plugin.settings.aiModel || "").onChange(async (v) => {
        this.plugin.settings.aiModel = v.trim();
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u6D4B\u8BD5\u8FDE\u63A5").setDesc("\u53D1\u4E00\u6B21\u6700\u5C0F\u8BF7\u6C42\uFF0C\u9A8C\u8BC1\u5730\u5740 / Key / \u6A21\u578B\u662F\u5426\u53EF\u7528").addButton((b) => {
      b.setButtonText("\u6D4B\u8BD5");
      b.onClick(async () => {
        b.setDisabled(true);
        b.setButtonText("\u6D4B\u8BD5\u4E2D\u2026");
        const t0 = Date.now();
        try {
          const out = await this.plugin.aiChat([{ role: "user", content: "\u53EA\u56DE\u590D\u4E24\u4E2A\u5B57\u7B26\uFF1Aok" }], 0);
          const reply = String(out || "").trim().slice(0, 60) || "(\u7A7A\u56DE\u590D)";
          new import_obsidian.Notice(`\u8FDE\u63A5\u6B63\u5E38 \xB7 ${Date.now() - t0}ms \xB7 ${reply}`);
        } catch (e) {
          new import_obsidian.Notice(`\u8FDE\u63A5\u5931\u8D25\uFF1A${e.message || e}`);
        } finally {
          b.setDisabled(false);
          b.setButtonText("\u6D4B\u8BD5");
        }
      });
    });
    containerEl.createEl("h3", { text: "\u6717\u8BFB\u7A3F\u751F\u6210\uFF08\u53EF\u5355\u72EC\u914D\u7F6E\uFF09" });
    containerEl.createEl("p", {
      cls: "setting-item-description",
      text: "\u53EA\u5F71\u54CD\u300C\u751F\u6210 / \u91CD\u65B0\u751F\u6210\u6717\u8BFB\u7A3F\u300D\u3002\u7559\u7A7A\u5219\u6CBF\u7528\u4E0A\u9762\u7684 AI \u914D\u7F6E\uFF1B\u5EFA\u8BAE\u7528\u80FD\u7A33\u5B9A\u8F93\u51FA JSON \u7684\u6A21\u578B\uFF08GLM-4-Flash \u5373\u53EF\uFF09\u3002"
    });
    const scriptRow = (name, desc, key, ph) => new import_obsidian.Setting(containerEl).setName(name).setDesc(desc).addText(
      (t) => t.setPlaceholder(ph).setValue(this.plugin.settings[key] || "").onChange(async (v) => {
        this.plugin.settings[key] = v.trim();
        await this.plugin.saveSettings();
      })
    );
    scriptRow("\u6717\u8BFB\u7A3F\u5730\u5740", "OpenAI \u517C\u5BB9\u5730\u5740\uFF0C\u9ED8\u8BA4\u667A\u8C31", "scriptAiBase", "https://open.bigmodel.cn/api/paas/v4");
    scriptRow("\u6717\u8BFB\u7A3F Key", "\u7559\u7A7A\u5219\u7528\u4E0A\u9762\u7684 Key", "scriptAiKey", "");
    scriptRow("\u6717\u8BFB\u7A3F\u6A21\u578B", "\u7559\u7A7A\u5219\u7528\u4E0A\u9762\u7684\u6A21\u578B", "scriptAiModel", "glm-4-flash");
    new import_obsidian.Setting(containerEl).setName("\u97F3\u6807\u8865\u5168").setDesc("\u8BCD\u6761\u8868\u91CC\u97F3\u6807\u4E3A\u7A7A\u65F6\uFF0C\u4ECE dictionaryapi.dev \u514D\u8D39\u67E5\u8BE2\uFF08\u4EC5\u5355\u8BCD\uFF09").addButton(
      (b) => b.setButtonText("\u8865\u5168\u5F53\u524D\u8BCD\u6761").onClick(async () => {
        const lib = await this.plugin.loadLibrary();
        const all = [...lib.reading, ...lib.listening];
        let filled = 0;
        for (const it of all) {
          const file = this.app.vault.getAbstractFileByPath(it.path);
          if (!file) continue;
          const text = await this.app.vault.read(file);
          const missing = it.vocab.filter((v) => !v.phonetic && /^[a-zA-Z'-]+$/.test(v.word) && !v.word.includes(" "));
          const got = [];
          for (const v of missing) {
            try {
              const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(v.word)}`);
              if (!res.ok) continue;
              const data = await res.json();
              const ipa = (data[0]?.phonetic || data[0]?.phonetics?.find((p) => p.text)?.text || "").trim();
              if (ipa) got.push([v, ipa]);
            } catch (e) {
            }
          }
          if (!got.length) continue;
          let next = text;
          for (const [v, ipa] of got) {
            const needle = `| ${v.word} |  |`;
            if (next.includes(needle)) {
              next = next.replace(needle, `| ${v.word} | ${ipa} |`);
              filled++;
            }
          }
          await this.app.vault.modify(file, next);
        }
        new import_obsidian.Notice(filled ? `\u5DF2\u8865\u5168 ${filled} \u4E2A\u97F3\u6807` : "\u6CA1\u6709\u53EF\u8865\u5168\u7684\u8BCD\u6761");
      })
    );
  }
};
