<script setup lang="ts">
import type { Book } from "../models/data";
defineProps<{ book: Book }>();
</script>
<template>
  <div class="cover">
    <img v-if="book.cover" :src="book.cover" :alt="book.name" />
    <div
      v-else
      :style="{
        '--ink': ['#2855a5', '#127b78', '#a25832', '#704e98', '#315277'][
          book.name.charCodeAt(0) % 5
        ],
      }"
    >
      <small>学 术 · 教 材</small>{{ book.name
      }}<small>{{ book.author }}</small>
    </div>
  </div>
</template>
