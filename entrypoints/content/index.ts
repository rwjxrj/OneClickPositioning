import { defineContentScript } from 'wxt/utils/define-content-script';
import { browser } from 'wxt/browser';
import { ACK, MESSAGE_TYPES, type ExtensionMessage } from '@/lib/messages';
import { DEFAULT_SETTINGS, getSettings, matchesShortcut, subscribeSettings } from '@/lib/settings';
import { ElementPicker } from './picker';

declare global {
  interface Window {
    __ocpLoaded?: boolean;
  }
}

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  runAt: 'document_idle',

  main() {
    if (window.__ocpLoaded) return;
    window.__ocpLoaded = true;

    const frameToken = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const picker = new ElementPicker(frameToken);
    let pageShortcut = DEFAULT_SETTINGS.pageShortcut;

    void getSettings().then((settings) => {
      pageShortcut = settings.pageShortcut;
      picker.applySettings(settings);
    });

    subscribeSettings((settings) => {
      pageShortcut = settings.pageShortcut;
      picker.applySettings(settings);
    });

    document.addEventListener(
      'keydown',
      (event) => {
        if (event.getModifierState('AltGraph')) return;
        if (!pageShortcut || !matchesShortcut(event, pageShortcut)) return;
        event.preventDefault();
        event.stopPropagation();
        void browser.runtime
          .sendMessage({ type: MESSAGE_TYPES.toggleTab } satisfies ExtensionMessage)
          .catch(() => undefined);
      },
      true,
    );

    picker.onEnded = () => {
      void browser.runtime
        .sendMessage({ type: MESSAGE_TYPES.ended, frame: frameToken } satisfies ExtensionMessage)
        .catch(() => undefined);
    };

    browser.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
      if (message?.type === MESSAGE_TYPES.start) {
        picker.start();
        sendResponse(ACK);
      } else if (message?.type === MESSAGE_TYPES.stop) {
        if (message.exceptFrame !== frameToken) picker.stop();
        sendResponse(ACK);
      }
      return false;
    });
  },
});
