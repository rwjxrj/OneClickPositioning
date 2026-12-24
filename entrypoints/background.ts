import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { ACK, MESSAGE_TYPES, type ExtensionMessage } from '@/lib/messages';

export default defineBackground(() => {
  const activeTabs = new Set<number>();

  const broadcast = (tabId: number, message: ExtensionMessage): Promise<unknown> =>
    browser.tabs.sendMessage(tabId, message).catch(() => undefined);

  async function injectContentScript(tabId: number): Promise<boolean> {
    try {
      await browser.scripting.executeScript({
        target: { tabId, allFrames: true },
        files: ['/content-scripts/content.js'],
      });
      return true;
    } catch {
      return false;
    }
  }

  async function startPicking(tabId: number): Promise<boolean> {
    let reply = await broadcast(tabId, { type: MESSAGE_TYPES.start });
    if (reply !== ACK) {
      if (!(await injectContentScript(tabId))) return false;
      reply = await broadcast(tabId, { type: MESSAGE_TYPES.start });
      if (reply !== ACK) return false;
    }
    activeTabs.add(tabId);
    return true;
  }

  async function stopPicking(tabId: number): Promise<void> {
    activeTabs.delete(tabId);
    await broadcast(tabId, { type: MESSAGE_TYPES.stop });
  }

  async function toggle(tabId: number | undefined): Promise<boolean> {
    if (tabId === undefined) return false;
    if (activeTabs.has(tabId)) {
      await stopPicking(tabId);
      return true;
    }
    return startPicking(tabId);
  }

  browser.commands?.onCommand.addListener((command, tab) => {
    if (command === 'pick-element') void toggle(tab?.id);
  });

  browser.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
    if (message?.type === MESSAGE_TYPES.ended) {
      const tabId = sender.tab?.id;
      if (tabId === undefined) return false;
      activeTabs.delete(tabId);
      void broadcast(tabId, { type: MESSAGE_TYPES.stop, exceptFrame: message.frame });
      return false;
    }

    if (message?.type === MESSAGE_TYPES.startTab) {
      void (async () => {
        let targetTabId = message.tabId;
        if (targetTabId === undefined) {
          const [active] = await browser.tabs.query({ active: true, currentWindow: true });
          targetTabId = active?.id;
        }
        sendResponse(targetTabId !== undefined ? await startPicking(targetTabId) : false);
      })();
      return true;
    }

    if (message?.type === MESSAGE_TYPES.toggleTab) {
      void toggle(sender.tab?.id);
      return false;
    }

    if (message?.type === MESSAGE_TYPES.captureTab) {
      void (async () => {
        try {
          const windowId = sender.tab?.windowId;
          const dataUrl =
            windowId !== undefined
              ? await browser.tabs.captureVisibleTab(windowId, { format: 'png' })
              : await browser.tabs.captureVisibleTab({ format: 'png' });
          sendResponse(dataUrl ?? null);
        } catch {
          sendResponse(null);
        }
      })();
      return true;
    }

    return false;
  });

  browser.tabs.onRemoved.addListener((tabId) => activeTabs.delete(tabId));
  browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === 'loading') activeTabs.delete(tabId);
  });
});
