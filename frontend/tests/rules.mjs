import test from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  clash,
  status,
  rooms,
  schema,
  active,
} from "../src/models/data.ts";
const data = seed();
const a = { ...data.courses[0], rule: "单周" };
const b = { ...a, id: "other" };
test("单双周和交集端点", () => {
  assert(active(a, 1));
  assert(!active(a, 2));
  assert(!clash(a, { ...b, rule: "双周" }));
  assert(!clash(a, { ...b, from: 18 }));
  assert(clash(a, { ...b, start: a.stop, from: 17 }));
  assert(!clash(a, { ...b, start: a.stop + 1, stop: a.stop + 2 }));
  assert(!clash(a, a));
});
test("跨节次查询与开放时间", () => {
  const r = rooms[0];
  assert.equal(status(r, 1, 590, 610), "未开放");
  assert.equal(status(r, 1, 610, 655), "占用");
  assert.equal(status(r, 1, 600, 605), "空闲");
  assert.equal(status(r, 1, 600, 800), "占用");
  assert.equal(status(r, 1, 1075, 1081), "未开放");
});
test("导入拒绝重复、冲突和非法价格，忽略公共数据", () => {
  assert(schema.safeParse(data).success);
  assert(!schema.safeParse({ ...data, courses: [a, a] }).success);
  assert(!schema.safeParse({ ...data, courses: [a, b] }).success);
  assert(
    !schema.safeParse({ ...data, books: [{ ...data.books[0], price: -1 }] })
      .success,
  );
  assert(!("rooms" in schema.parse({ ...data, rooms: [] })));
});
