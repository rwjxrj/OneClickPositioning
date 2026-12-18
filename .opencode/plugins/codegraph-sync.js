// OpenCode v2 project plugin: keeps the CodeGraph index fresh during live edits.
// Triggers a debounced `codegraph sync` after file-mutating tools complete.
import { execFile } from "node:child_process"
import { existsSync } from "node:fs"
import { join } from "node:path"

const MUTATING_TOOLS = new Set([
  "edit",
  "write",
  "apply_patch",
  "patch",
  "multi_edit",
  "hashline_edit",
  "shell",
  "bash",
])
const DEBOUNCE_MS = 2000

export default {
  id: "agentgrab.codegraph-sync",
  async setup(ctx) {
    const root = ctx.location.directory
    if (!existsSync(join(root, ".codegraph"))) return

    let timer
    let running = false
    let pending = false

    const finish = () => {
      running = false
      if (pending) {
        pending = false
        run()
      }
    }
    const run = () => {
      running = true
      execFile(
        "codegraph",
        ["sync", root, "-q"],
        { cwd: root, windowsHide: true, shell: process.platform === "win32" },
        finish,
      )
    }
    const schedule = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = undefined
        if (running) pending = true
        else run()
      }, DEBOUNCE_MS)
    }

    const registration = await ctx.tool.hook("execute.after", (event) => {
      if (event.status !== "completed") return
      if (!MUTATING_TOOLS.has(event.tool)) return
      schedule()
    })

    return async () => {
      if (timer) clearTimeout(timer)
      await registration.dispose()
    }
  },
}
