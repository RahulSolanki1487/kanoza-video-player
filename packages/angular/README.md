# @kanoza/angular-video-player

Angular standalone component for the [Kanoza](https://github.com/RahulSolanki1487/kanoza-video-player#readme) video player: `@Input`s, `@Output`s, `[(page)]`, and playback work that runs outside Angular's change detection. Server-side rendering safe.

```sh
npm install @kanoza/angular-video-player
# only for the formats you play:
npm install hls.js@~1.7.4 shaka-player@~5.3.0
```

```ts
import { KanozaPlayerComponent } from '@kanoza/angular-video-player';
// template: <kanoza-video [items]="items" [(page)]="page" theme="auto" (kanozaSelect)="onSelect($event)" />
```

Load Bootstrap 5.3 on the page for the default look, or set the `--kanoza-*` CSS variables. Guide and API: <https://github.com/RahulSolanki1487/kanoza-video-player#readme>

Apache-2.0
