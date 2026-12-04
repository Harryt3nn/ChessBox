/*apps/desktop/src/squirrelStartup.ts*/

import { spawn } from "child_process";
import path from "path";

// The Windows installer (Squirrel) launches the app with one of these flags while it installs,
// updates or uninstalls it. The app has to make or remove its shortcuts and quit straight away,
// or the installer opens the app window several times and the Start menu shortcut never appears.
// Done by hand rather than with electron-squirrel-startup to avoid a dependency for ~20 lines.
// Returns true when the app was started by the installer and must not open a window.
export function handleSquirrelEvent(quit: () => void): boolean {
  if (process.platform !== "win32") return false;

  const updateExe = path.resolve(path.dirname(process.execPath), "..", "Update.exe");
  const exeName = path.basename(process.execPath);
  const runUpdate = (arg: string) => {
    // the installer waits for this process, so quit only once Update.exe has finished
    spawn(updateExe, [arg], { detached: true }).on("close", quit).on("error", quit);
  };

  switch (process.argv[1]) {
    case "--squirrel-install":
    case "--squirrel-updated":
      runUpdate(`--createShortcut=${exeName}`);
      return true;
    case "--squirrel-uninstall":
      runUpdate(`--removeShortcut=${exeName}`);
      return true;
    case "--squirrel-obsolete":
      quit();
      return true;
    default:
      return false;
  }
}
