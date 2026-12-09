# @kanoza/player

An adaptive video player as a web component: `<kanoza-player>`. Plays MP4/WebM, HLS and DASH (including live), with a folder playlist, captions, quality and speed menus, keyboard shortcuts, and theming through CSS variables that fall back to Bootstrap 5.3. Works in plain HTML and any framework.

```sh
npm install @kanoza/player
# only for the formats you play (loaded on demand, never for plain MP4/WebM):
npm install hls.js@~1.7.4 shaka-player@~5.3.0
```

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css">
<script type="module">
  import '@kanoza/player/define';
  document.querySelector('kanoza-player').items = [
    { id: '1', title: 'Intro', src: 'https://example.com/intro.mp4' },
    { id: '2', title: 'Live', src: 'https://example.com/stream.m3u8' },
  ];
</script>
<kanoza-player heading="My videos" theme="auto"></kanoza-player>
```

Framework wrappers: [`@kanoza/react-video-player`](https://www.npmjs.com/package/@kanoza/react-video-player), [`@kanoza/vue-video-player`](https://www.npmjs.com/package/@kanoza/vue-video-player), [`@kanoza/angular-video-player`](https://www.npmjs.com/package/@kanoza/angular-video-player). All four packages are versioned together.

Full guide, theming, the folder-playlist backend and the `kanoza-stats` analytics event: <https://github.com/RahulSolanki1487/kanoza-video-player#readme>

Apache-2.0
