import { z } from "zod";
const required = z.string().trim().min(1, "请填写此项");
const int = (max: number) => z.number().int().min(1).max(max);
export const periods = [
  "08:00",
  "08:55",
  "10:10",
  "11:05",
  "14:00",
  "14:55",
  "16:10",
  "17:05",
  "19:00",
  "19:55",
  "20:50",
];
export const days = Array.from("一二三四五六日", (d) => "周" + d);
export function minutes(s: string) {
  return +s.slice(0, 2) * 60 + +s.slice(3);
}
export function time(m: number) {
  return [Math.floor(m / 60), m % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
export const end = (n: number) => time(minutes(periods[n - 1]) + 45);
export const rules = ["每周", "单周", "双周"] as const;
export const grades = ["全新", "九成新", "八成新", "七成及以下"] as const;
export const course = z
  .object({
    id: required,
    name: required,
    teacher: required,
    place: required,
    day: int(7),
    start: int(11),
    stop: int(11),
    from: int(20),
    to: int(20),
    rule: z.enum(rules),
  })
  .refine((c) => c.stop >= c.start, {
    path: ["stop"],
    message: "结束节次不能早于开始节次",
  })
  .refine((c) => c.to >= c.from, {
    path: ["to"],
    message: "结束周不能早于开始周",
  })
  .refine((c) => c.from !== c.to || active(c, c.from), {
    path: ["rule"],
    message: "该周与单双周规则不符",
  });
export type Course = z.infer<typeof course>;
export function active(
  c: { from: number; to: number; rule: string },
  w: number,
): boolean {
  return (
    c.from <= w &&
    w <= c.to &&
    (c.rule === "每周" || c.rule === (w % 2 ? "单周" : "双周"))
  );
}
export function clash(a: Course, b: Course) {
  if (a.id === b.id || a.day !== b.day || a.start > b.stop || b.start > a.stop)
    return false;
  for (let i = Math.max(a.from, b.from); i <= Math.min(a.to, b.to); i++)
    if (active(a, i) && active(b, i)) return true;
  return false;
}
export const book = z.object({
  id: required,
  name: required,
  author: required,
  subject: required,
  price: z.number().nonnegative("售价不能为负数"),
  grade: z.enum(grades),
  contact: required,
  description: required,
  cover: z
    .string()
    .regex(/^(data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+)?$/),
  sold: z.boolean(),
  favorite: z.boolean(),
});
export type Book = z.infer<typeof book>;
export const schema = z
  .object({
    week: int(20),
    anchor: required.refine((v) => !isNaN(Date.parse(v))),
    dark: z.boolean(),
    courses: z.array(course),
    books: z.array(book),
    favorites: z.array(required),
  })
  .refine(
    (d) =>
      [d.courses, d.books].every(
        (rows) => new Set(rows.map((r) => r.id)).size === rows.length,
      ) && !d.courses.some((a) => d.courses.some((b) => clash(a, b))),
  );
export type Data = z.infer<typeof schema>;
export const uid = () => crypto.randomUUID();
export function seed(empty = false): Data {
  const names = [
    "高等数学",
    "大学英语",
    "数据结构",
    "大学物理",
    "线性代数",
    "体育",
    "计算机网络",
    "思想道德与法治",
  ];
  const courses = [
    [0, 1, 1],
    [1, 2, 3],
    [2, 3, 1],
    [3, 4, 3],
    [0, 5, 1],
    [4, 1, 5],
    [5, 2, 7],
    [1, 3, 5],
    [6, 4, 5],
    [2, 5, 5],
    [7, 1, 9],
    [3, 3, 9],
    [4, 5, 9],
    [6, 2, 1],
  ].map(([k, day, start]): Course => ({
    id: uid(),
    name: names[k],
    teacher: ["张明", "李静", "王建国", "赵伟", "林晓", "徐涛", "陈华", "吴敏"][
      k
    ],
    place: [
      "教学楼 A301",
      "外语楼 205",
      "实验楼 B402",
      "理科楼 302",
      "教学楼 A203",
      "东区体育馆",
      "实验楼 B305",
      "教学楼 A101",
    ][k],
    day,
    start,
    stop: start + 1,
    from: 1,
    to: 18,
    rule: "每周",
  }));
  const books = [
    "高等数学（上册）",
    "数据结构（C语言版）",
    "大学物理学",
    "线性代数",
    "计算机网络",
    "新视野大学英语",
  ].map((name, i): Book => ({
    name,
    id: uid(),
    author: [
      "同济大学数学系",
      "严蔚敏、吴伟民",
      "张三慧",
      "同济大学数学系",
      "谢希仁",
      "郑树棠",
    ][i],
    subject: names[[0, 2, 3, 4, 6, 1][i]],
    price: [18, 25, 16, 12, 28, 20][i],
    grade: grades[i % 4],
    contact: "campus_demo_0" + i,
    description:
      [
        "未使用，封面完好。",
        "少量铅笔笔记，无缺页。",
        "有重点标注，书脊完好。",
        "封面有折痕，内页清晰。",
      ][i % 4] + " 可在图书馆门口面交。",
    favorite: i === 1,
    sold: i === 5,
    cover: "",
  }));
  return {
    week: 8,
    anchor: new Date().toISOString(),
    courses: empty ? [] : courses,
    books: empty ? [] : books,
    favorites: [],
    dark: false,
  };
}
export const buildings = ["第一教学楼", "第二教学楼", "综合楼"];
export const rooms = Array.from({ length: 54 }, (_, i) => ({
  id:
    buildings[Math.floor(i / 18)] +
    " " +
    (1 + (Math.floor(i / 6) % 3)) +
    "0" +
    ((i % 6) + 1),
  building: buildings[Math.floor(i / 18)],
  floor: 1 + (Math.floor(i / 6) % 3),
  power: i % 3 !== 0,
  seats: 30 + (i % 8) * 10,
  dorm: 200 + i * 12,
  library: 100 + ((i * 41) % 600),
  open: i % 5 === 0 ? 10 : 8,
  close: i % 4 === 0 ? 18 : 22,
  i,
}));
export type Room = (typeof rooms)[number];
export function status(r: Room, d: number, a: number, b: number) {
  if (a < r.open * 60 || b > r.close * 60) return "未开放";
  return periods.some(
    (p, i) =>
      minutes(p) < b &&
      minutes(p) + 45 > a &&
      (r.i * 7 + d * 3 + Math.floor(i / 2) * 11) % 13 < 3,
  )
    ? "占用"
    : "空闲";
}
