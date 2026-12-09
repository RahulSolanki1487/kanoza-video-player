<script setup lang="ts">
import { KanozaPlayer, type PlaylistItem } from '@kanoza/vue-video-player';
import { computed, ref } from 'vue';
import { API_URL, FOLDER, liveItems, vodItems } from './demo-data';

const initial = new URLSearchParams(location.search).get('mode');
const mode = ref<'static' | 'live' | 'folder'>(initial === 'folder' || initial === 'live' ? initial : 'static');
const theme = ref<'light' | 'dark' | 'auto'>('light');
const thumbs = ref(true);
const page = ref(1);
const last = ref('');

const items = computed(() => (mode.value === 'live' ? liveItems : vodItems));
const heading = computed(() => (mode.value === 'folder' ? 'Onboarding videos' : mode.value === 'live' ? 'Live streams' : 'Demo videos'));
const onSelect = (e: CustomEvent) => { last.value = `select: ${(e.detail.item as PlaylistItem).title}`; };
const onError = (e: CustomEvent) => { last.value = `error: ${e.detail.code}`; };
</script>

<template>
  <div class="container py-4" :data-bs-theme="theme === 'auto' ? undefined : theme">
    <div class="d-flex gap-3 align-items-center mb-3 flex-wrap">
      <h1 class="h4 mb-0 me-auto">Kanoza demo (Vue)</h1>
      <select v-model="mode" class="form-select form-select-sm w-auto" aria-label="Playlist source">
        <option value="static">Local array</option><option value="live">Live streams</option><option value="folder">Folder (API)</option>
      </select>
      <select v-model="theme" class="form-select form-select-sm w-auto" aria-label="Theme">
        <option value="light">Light</option><option value="dark">Dark</option><option value="auto">Auto</option>
      </select>
      <div class="form-check mb-0">
        <input id="thumbs" v-model="thumbs" class="form-check-input" type="checkbox" />
        <label class="form-check-label" for="thumbs">Thumbnails</label>
      </div>
    </div>
    <KanozaPlayer
      :key="mode"
      v-model:page="page"
      v-bind="mode === 'folder' ? { folder: FOLDER, providerUrl: API_URL } : { items }"
      :heading="heading"
      :theme="theme"
      :hide-thumbnails="!thumbs"
      :autoplay-next="true"
      @select="onSelect"
      @error="onError"
    />
    <p class="text-body-secondary small mt-3 mb-0">Last event: {{ last || '–' }} · page {{ page }}</p>
  </div>
</template>
