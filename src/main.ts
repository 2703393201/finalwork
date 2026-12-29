import { createApp } from "vue";
import { createRouter, createWebHashHistory } from "vue-router";
import Schedule from "./views/Schedule.vue";
import Rooms from "./views/Rooms.vue";
import Books from "./views/Books.vue";
import App from "./App.vue";
import "./style.css";
const routes = [
  { path: "/", name: "课程表", component: Schedule },
  { path: "/rooms", name: "自习室", component: Rooms },
  { path: "/books", name: "二手书", component: Books },
];
createApp(App)
  .use(createRouter({ history: createWebHashHistory(), routes }))
  .mount("#app");
