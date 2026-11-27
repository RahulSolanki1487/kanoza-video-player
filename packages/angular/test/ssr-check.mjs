// Plain-Node SSR check against the built package (no bundler, no browser globals).
// Run after `npm run build`: node test/ssr-check.mjs
import '@angular/compiler';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';
import assert from 'node:assert/strict';
import { KinoraPlayerComponent } from '../dist/fesm2022/kinora-angular.mjs';

assert.equal(typeof globalThis.document, 'undefined', 'test must start with no document');

class AppComponent {}
Component({
  selector: 'app-root',
  standalone: true,
  imports: [KinoraPlayerComponent],
  template: '<kinora-video [items]="[{ id: \'a\', src: \'https://x/a.mp4\' }]" heading="SSR"></kinora-video>',
})(AppComponent);

const config = { providers: [provideZonelessChangeDetection(), provideServerRendering()] };
const html = await renderApplication((context) => bootstrapApplication(AppComponent, config, context), {
  document: '<html><body><app-root></app-root></body></html>',
});
assert.ok(html.includes('<kinora-video'), 'wrapper host element is rendered');
assert.ok(!html.includes('<kinora-player'), 'the custom element is created only in the browser');
console.log('Angular SSR OK');
