// Plain-Node SSR check against the built package (no bundler, no browser globals).
// Run after `npm run build`: node test/ssr-check.mjs
import '@angular/compiler';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';
import assert from 'node:assert/strict';
import { KanozaPlayerComponent } from '../dist/fesm2022/kanoza-angular-video-player.mjs';

assert.equal(typeof globalThis.document, 'undefined', 'test must start with no document');

class AppComponent {}
Component({
  selector: 'app-root',
  standalone: true,
  imports: [KanozaPlayerComponent],
  template: '<kanoza-video [items]="[{ id: \'a\', src: \'https://x/a.mp4\' }]" heading="SSR"></kanoza-video>',
})(AppComponent);

const config = { providers: [provideZonelessChangeDetection(), provideServerRendering()] };
const html = await renderApplication((context) => bootstrapApplication(AppComponent, config, context), {
  document: '<html><body><app-root></app-root></body></html>',
});
assert.ok(html.includes('<kanoza-video'), 'wrapper host element is rendered');
assert.ok(!html.includes('<kanoza-player'), 'the custom element is created only in the browser');
console.log('Angular SSR OK');
