import { ref, computed } from "vue";
import { book, uid, type Book } from "../models/data";
import { data, save, validate, notify } from "./store";
export function useBooks() {
  const defaults = () => ({
    q: "",
    low: "" as number | "",
    high: "" as number | "",
    grade: "",
    sold: "",
    fav: false,
  });
  const f = ref(defaults()),
    grid = ref(true),
    detail = ref<Book>(),
    draft = ref<Book>(),
    errors = ref<Record<string, string>>({}),
    loading = ref(false);
  const invalid = computed(
    () =>
      +f.value.low < 0 ||
      +f.value.high < 0 ||
      (f.value.low !== "" && f.value.high !== "" && f.value.low > f.value.high),
  );
  const list = computed(() => {
    const v = f.value;
    return data.value.books.filter(
      (b) =>
        [b.name, b.author, b.subject].some((x) =>
          x.toLowerCase().includes(v.q.trim().toLowerCase()),
        ) &&
        (!v.grade || v.grade === b.grade) &&
        (!v.sold || v.sold === (b.sold ? "已售" : "在售")) &&
        (!v.fav || b.favorite) &&
        (v.low === "" || v.low <= b.price) &&
        (v.high === "" || v.high >= b.price),
    );
  });
  function edit(b?: Book) {
    errors.value = {};
    draft.value = b
      ? { ...b }
      : {
          id: uid(),
          name: "",
          author: "",
          price: 0,
          subject: "",
          grade: "九成新",
          description: "",
          cover: "",
          contact: "",
          favorite: false,
          sold: false,
        };
    detail.value = undefined;
  }
  const editing = computed(() =>
    data.value.books.some((x) => x.id === draft.value?.id),
  );
  function update(b: Book, action: "save" | "fav" | "sold" | "remove") {
    if (action === "remove" && !confirm("确定删除这条书目？")) return;
    const next = { ...b };
    if (action === "fav") next.favorite = !b.favorite;
    if (action === "sold") next.sold = !b.sold;
    let books = data.value.books.map((x) => (x.id === b.id ? next : x));
    if (action === "remove") books = books.filter((x) => x.id !== b.id);
    else if (!books.includes(next)) books.unshift(next);
    if (
      save(
        { books },
        action === "fav"
          ? next.favorite
            ? "已收藏"
            : "已取消收藏"
          : action === "remove"
            ? "已删除"
            : "书目已保存",
      )
    ) {
      draft.value = undefined;
      detail.value = detail.value && action !== "remove" ? next : undefined;
    }
  }
  function submit() {
    const result = book.safeParse(draft.value);
    errors.value = validate(result);
    if (result.success) update(result.data, "save");
  }
  async function upload(input: HTMLInputElement) {
    const file = input.files?.[0],
      target = draft.value;
    if (!file || !target) return;
    input.value = "";
    loading.value = true;
    errors.value.cover = "";
    try {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 5242880
      )
        throw Error();
      const img = await createImageBitmap(file),
        canvas = document.createElement("canvas"),
        scale = Math.min(1, 800 / Math.max(img.width, img.height));
      canvas.width = Math.max(1, img.width * scale);
      canvas.height = Math.max(1, img.height * scale);
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      target.cover = canvas.toDataURL("image/jpeg", 0.8);
    } catch {
      errors.value.cover = "请选择 5 MB 以内有效的 JPG、PNG 或 WebP 图片";
    } finally {
      loading.value = false;
    }
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify("联系方式已复制");
    } catch {
      notify("复制失败，请手动复制");
    }
  }
  return {
    f,
    defaults,
    grid,
    detail,
    draft,
    errors,
    list,
    edit,
    editing,
    update,
    submit,
    upload,
    copy,
    loading,
    invalid,
  };
}
