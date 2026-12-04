/*apps/desktop/src/squirrelStartup.test.ts*/

import { EventEmitter } from 'events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const spawn = vi.fn();
vi.mock('child_process', () => ({ spawn: (...args: unknown[]) => spawn(...args) }));

import { handleSquirrelEvent } from './squirrelStartup';

const realPlatform = process.platform;
const realArgv = process.argv;

function startWith(flag: string | undefined, platform: NodeJS.Platform = 'win32') {
  Object.defineProperty(process, 'platform', { value: platform });
  process.argv = flag ? ['ChessBox.exe', flag] : ['ChessBox.exe'];
}

// a fake Update.exe that the test finishes by emitting close or error
function fakeUpdateExe() {
  const child = new EventEmitter();
  spawn.mockReturnValue(child);
  return child;
}

beforeEach(() => spawn.mockReset());
afterEach(() => {
  Object.defineProperty(process, 'platform', { value: realPlatform });
  process.argv = realArgv;
});

describe('handleSquirrelEvent', () => {
  it('makes the shortcut on install and quits only once Update.exe is done', () => {
    const child = fakeUpdateExe();
    const quit = vi.fn();
    startWith('--squirrel-install');

    expect(handleSquirrelEvent(quit)).toBe(true);
    expect(spawn.mock.calls[0][1]).toEqual([expect.stringMatching(/^--createShortcut=/)]);
    expect(quit).not.toHaveBeenCalled();

    child.emit('close');
    expect(quit).toHaveBeenCalledOnce();
  });

  it('remakes the shortcut after an update', () => {
    fakeUpdateExe();
    startWith('--squirrel-updated');
    expect(handleSquirrelEvent(vi.fn())).toBe(true);
    expect(spawn.mock.calls[0][1]).toEqual([expect.stringMatching(/^--createShortcut=/)]);
  });

  it('removes the shortcut on uninstall', () => {
    fakeUpdateExe();
    startWith('--squirrel-uninstall');
    expect(handleSquirrelEvent(vi.fn())).toBe(true);
    expect(spawn.mock.calls[0][1]).toEqual([expect.stringMatching(/^--removeShortcut=/)]);
  });

  it('still quits if Update.exe cannot be started', () => {
    const child = fakeUpdateExe();
    const quit = vi.fn();
    startWith('--squirrel-install');
    handleSquirrelEvent(quit);
    child.emit('error', new Error('ENOENT'));
    expect(quit).toHaveBeenCalledOnce();
  });

  it('quits straight away for an obsolete version', () => {
    const quit = vi.fn();
    startWith('--squirrel-obsolete');
    expect(handleSquirrelEvent(quit)).toBe(true);
    expect(quit).toHaveBeenCalledOnce();
    expect(spawn).not.toHaveBeenCalled();
  });

  it('leaves a normal launch alone', () => {
    const quit = vi.fn();
    startWith(undefined);
    expect(handleSquirrelEvent(quit)).toBe(false);
    expect(quit).not.toHaveBeenCalled();
  });

  it('ignores the flags off Windows', () => {
    startWith('--squirrel-install', 'linux');
    expect(handleSquirrelEvent(vi.fn())).toBe(false);
    expect(spawn).not.toHaveBeenCalled();
  });
});
