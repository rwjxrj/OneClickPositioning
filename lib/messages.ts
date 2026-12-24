export const MESSAGE_TYPES = {
  start: 'ocp:start',
  stop: 'ocp:stop',
  ended: 'ocp:ended',
  startTab: 'ocp:start-tab',
  toggleTab: 'ocp:toggle-tab',
  captureTab: 'ocp:capture-tab',
} as const;

/** Reply a content script sends back so the background knows it's alive. */
export const ACK = 'ocp:ack';

export type ExtensionMessage =
  /** Background → content: activate the element picker in this frame. */
  | { type: typeof MESSAGE_TYPES.start }
  /**
   * Background → content: tear down picker UI.
   * `exceptFrame` is the token of the frame that owns the current selection —
   * that frame keeps its popover open while every other frame cleans up.
   */
  | { type: typeof MESSAGE_TYPES.stop; exceptFrame?: string }
  /** Content → background: this frame finished picking (selected or cancelled). */
  | { type: typeof MESSAGE_TYPES.ended; frame: string }
  /** Popup → background: start picking on the active (or given) tab. */
  | { type: typeof MESSAGE_TYPES.startTab; tabId?: number }
  /** Content → background: toggle picking via in-page hotkey across all frames. */
  | { type: typeof MESSAGE_TYPES.toggleTab }
  /** Content → background: capture the visible viewport of the sender tab as a PNG data URL. */
  | { type: typeof MESSAGE_TYPES.captureTab };
