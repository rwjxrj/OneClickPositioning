import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: '.',
  manifest: {
    name: 'OneClickPositioning',
    description: 'Precision UI context grabber: pick any element on a page and copy a ready-to-paste prompt or component locator.',
    permissions: ['scripting', 'activeTab', 'clipboardWrite', 'storage'],
    action: {
      default_title: 'OneClickPositioning — open control center (Alt+Shift+E to pick)',
    },
    commands: {
      'pick-element': {
        suggested_key: { default: 'Alt+Shift+E' },
        description: 'Pick an element on the current page',
      },
    },
  },
});
