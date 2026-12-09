# @kanoza/react-video-player

React wrapper for the [Kanoza](https://github.com/RahulSolanki1487/kanoza-video-player#readme) video player: typed props and `on…` event callbacks. Marked `'use client'`, so it works in the Next.js App Router.

```sh
npm install @kanoza/react-video-player
# only for the formats you play (a bundler needs them installed even if a page never plays them):
npm install hls.js@~1.7.4 shaka-player@~5.3.0
```

```tsx
import { Player } from '@kanoza/react-video-player';

<Player items={items} theme="auto" hideThumbnails autoplayNext onError={(e) => console.log(e.detail.code)} />;
```

Load Bootstrap 5.3 on the page for the default look, or set the `--kanoza-*` CSS variables. Guide and API: <https://github.com/RahulSolanki1487/kanoza-video-player#readme>

Apache-2.0
