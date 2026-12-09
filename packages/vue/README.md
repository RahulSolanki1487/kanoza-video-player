# @kanoza/vue-video-player

Vue 3 wrapper for the [Kanoza](https://github.com/RahulSolanki1487/kanoza-video-player#readme) video player: props, camelCase events and `v-model:page`.

```sh
npm install @kanoza/vue-video-player
# only for the formats you play (a bundler needs them installed even if a page never plays them):
npm install hls.js@~1.7.4 shaka-player@~5.3.0
```

```vue
<script setup>
import { ref } from 'vue';
import { KanozaPlayer } from '@kanoza/vue-video-player';
const page = ref(1);
</script>
<template><KanozaPlayer :items="items" v-model:page="page" theme="auto" @select="onSelect" /></template>
```

Load Bootstrap 5.3 on the page for the default look, or set the `--kanoza-*` CSS variables. Guide and API: <https://github.com/RahulSolanki1487/kanoza-video-player#readme>

Apache-2.0
