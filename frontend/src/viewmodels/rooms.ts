import { ref, computed } from "vue";
import { data, today, save } from "./store";
import {
  rooms,
  minutes,
  status,
  periods,
  end,
  type Room,
} from "../models/data";
export function useRooms() {
  const defaults = () => ({
    day: today.value,
    a: 1,
    b: 2,
    custom: false,
    start: "08:00",
    stop: "09:40",
    building: "",
    power: false,
    q: "",
    free: true,
    sort: "seats" as "seats" | "dorm" | "library",
  });
  const f = ref(defaults()),
    matrix = ref(false),
    detail = ref<Room>();
  const range = computed(() => {
    const v = f.value;
    return v.custom
      ? [minutes(v.start), minutes(v.stop)]
      : [minutes(periods[v.a - 1]), minutes(end(v.b))];
  });
  const invalid = computed(() => !(range.value[0] < range.value[1]));
  const state = (r: Room) =>
    status(r, f.value.day, range.value[0], range.value[1]);
  const fav = (r: Room) => data.value.favorites.includes(r.id);
  function toggle(r: Room) {
    save(
      {
        favorites: fav(r)
          ? data.value.favorites.filter((id) => id !== r.id)
          : [...data.value.favorites, r.id],
      },
      fav(r) ? "已取消收藏" : "已收藏",
    );
  }
  const list = computed(() => {
    const v = f.value;
    return rooms
      .filter(
        (r) =>
          (!v.building || v.building === r.building) &&
          (!v.power || r.power) &&
          r.id.includes(v.q.trim()) &&
          (matrix.value || !v.free || state(r) === "空闲"),
      )
      .sort(
        (a, b) =>
          Number(fav(b)) - Number(fav(a)) ||
          (v.sort === "seats" ? b.seats - a.seats : a[v.sort] - b[v.sort]),
      );
  });
  const groups = computed(() => {
    const g: Record<string, Room[]> = {};
    for (const r of list.value)
      (g[r.building + " · " + r.floor + " 层"] ??= []).push(r);
    return g;
  });
  return {
    f,
    defaults,
    matrix,
    detail,
    state,
    fav,
    toggle,
    list,
    groups,
    invalid,
  };
}
