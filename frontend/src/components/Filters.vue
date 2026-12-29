<script setup lang="ts">
import { ref, onUnmounted } from "vue";
import { SlidersHorizontal } from "@lucide/vue";
import Modal from "./Modal.vue";
defineProps<{ count: number; invalid: boolean }>();
const query = matchMedia("(max-width: 825px)");
const mobile = ref(query.matches),
  open = ref(false);
function resize() {
  mobile.value = query.matches;
  open.value = false;
}
query.addEventListener("change", resize);
onUnmounted(() => query.removeEventListener("change", resize));
</script>
<template>
  <section v-if="!mobile" class="panel filters"><slot /></section>
  <div v-else class="flex gap-2">
    <slot name="quick" /><button class="btn" @click="open = true">
      <SlidersHorizontal />筛选
    </button>
    <Modal v-if="open" title="筛选条件" @close="open = false"
      ><div class="filters !p-0">
        <slot /><em v-if="invalid" class="col-span-2">请检查起止范围</em
        ><button
          class="btn primary col-span-2 w-full"
          :disabled="invalid"
          @click="open = false"
        >
          查看 {{ count }} 条结果
        </button>
      </div></Modal
    >
  </div>
</template>
