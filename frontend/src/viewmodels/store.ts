import { ref, computed, toRaw, watchEffect } from "vue";
import { api } from "../models/api";
import { schema, seed, type Data } from "../models/data";
export const user = api.current();
export const data = ref(api.load(user));
export const now = ref(new Date());
setInterval(() => (now.value = new Date()), 15000);
export const today = computed(() => now.value.getDay() || 7);
export const toast = ref("");
let timer: number;
export function notify(s: string) {
  toast.value = s;
  clearTimeout(timer);
  timer = window.setTimeout(() => (toast.value = ""), 2700);
}
watchEffect(() =>
  document.documentElement.classList.toggle("dark", data.value.dark),
);
export function save(patch: Partial<Data>, msg = "已保存") {
  try {
    const d = { ...toRaw(data.value), ...patch };
    api.save(user, d);
    data.value = d;
    notify(msg);
    return true;
  } catch {
    notify("保存失败，请检查浏览器存储空间或缩小图片");
    return false;
  }
}
export function backup() {
  try {
    const a = document.createElement("a");
    a.download = "校园生活通-" + (user || "演示") + ".json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data.value)], { type: "application/json" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    notify("已开始导出");
  } catch {
    notify("导出失败");
  }
}
export async function restore(el: HTMLInputElement) {
  const file = el.files?.[0];
  el.value = "";
  if (!file) return;
  try {
    if (file.size > 6000000) throw Error();
    const d = schema.parse(JSON.parse(await file.text()));
    if (confirm("导入将替换当前账号的所有个人数据，确定继续？"))
      save(d, "导入成功");
  } catch {
    notify("导入失败，请检查文件大小、格式及数据是否有效");
  }
}
export function reset(empty: boolean) {
  if (confirm("确定清空当前账号全部个人数据" + (empty ? "？" : "并恢复示例？")))
    save(seed(empty), "重置成功");
}
export function validate(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  return Object.fromEntries(
    (result.error?.issues || []).map((i) => [
      i.path[0],
      i.message.includes("Invalid") ? "请输入有效的值" : i.message,
    ]),
  ) as Record<string, string>;
}
