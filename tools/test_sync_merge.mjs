import assert from "node:assert/strict";
import { build } from "esbuild";

const load = async (entry) => {
  const { outputFiles } = await build({ entryPoints: [entry], bundle: true, format: "esm", write: false });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);
};
const { mergeAppData, adoptCloudData } = await load("src/utils/mergeData.ts");
const { syncStarSets } = await load("src/utils/starSets.ts");

const card = (id, extra = {}) => ({ id, word: id, status: "new", correctCount: 0, mistakeCount: 0, starred: false, ...extra });
const set = (id, updatedAt, cards, extra = {}) => ({ id, title: id, tags: [], cards, createdAt: "2026-01-01", updatedAt, ...extra });
const app = (sets, extra = {}) => ({ sets, results: [], lists: [], matchBestTimes: {}, settings: { theme: "light", voiceURI: "" }, ...extra });

// Máy sạch nhận bản cloud nhưng giữ cài đặt riêng của máy (sheet không lưu chúng).
const local = app([], { settings: { theme: "dark", voiceURI: "x" }, matchBestTimes: { a: 9 } });
const adopted = adoptCloudData(app([set("a", "2", [])]), local);
assert.equal(adopted.settings.theme, "dark");
assert.deepEqual(adopted.matchBestTimes, { a: 9 });
assert.equal(adopted.sets.length, 1);

// Hai máy cùng thêm từ vào một Mobile Set: không được mất từ nào.
const mobile = (updatedAt, ids) => app([set("mobile-set-1", updatedAt, ids.map((id) => card(id)), { tags: ["Mobile"] })]);
assert.deepEqual(mergeAppData(mobile("2", ["a", "desktop"]), mobile("3", ["a", "phone"])).sets[0].cards.map((c) => c.id).sort(), ["a", "desktop", "phone"]);

// Set thường: danh sách thẻ theo bản mới hơn, tiến độ từng thẻ theo lần học gần nhất.
const studied = card("a", { status: "mastered", correctCount: 3, lastStudiedAt: "2026-05-02" });
const merged = mergeAppData(app([set("s", "2", [studied])]), app([set("s", "3", [card("a", { starred: true }), card("b")])])).sets[0];
assert.equal(merged.cards.length, 2);
assert.equal(merged.cards[0].correctCount, 3);
assert.equal(merged.cards[0].starred, true);

// Dựng lại set sao khi không có gì đổi thì không được tự coi là "mới hơn".
const first = syncStarSets(app([set("s", "2", [card("a", { starred: true })])]));
const stamped = { ...first, sets: first.sets.map((s) => (s.title === "star_01" ? { ...s, updatedAt: "2000-01-01" } : s)) };
assert.equal(syncStarSets(stamped).sets.find((s) => s.title === "star_01").updatedAt, "2000-01-01");

console.log("Sync merge tests: OK");
