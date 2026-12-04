/**
 * Cross-platform Windows packaging entry point.
 *
 * The NSIS installer and the single-file portable build both require running a
 * freshly compiled Windows stub to emit the uninstaller, so electron-builder
 * needs Wine when the host is Linux/macOS. Stamping the app icon and version
 * resources into Hafez.exe needs Wine for the same reason.
 *
 * Strategy:
 *  - Windows host, or Wine available -> build the configured targets
 *    (NSIS installer + portable EXE) with executable stamping enabled.
 *  - Otherwise -> build the unpacked app plus a portable ZIP archive, which
 *    needs no Wine, and explain what is missing for the installer.
 */
import { spawnSync } from 'node:child_process';

const isWindows = process.platform === 'win32';
const hasWine = spawnSync('wine', ['--version'], { stdio: 'ignore' }).status === 0;
const canBuildWindowsExe = isWindows || hasWine;

const args = ['electron-builder', '--x64', '--publish', 'never'];

if (canBuildWindowsExe) {
  args.push('--win');
} else {
  console.warn(
    '\n[package] Wine not found on this host.\n' +
      '[package] The NSIS installer and the single-file portable EXE need Wine to run the\n' +
      '[package] generated Windows stub. Building the unpacked app and a portable ZIP instead.\n' +
      '[package] Run `npm run package` on Windows (or a host with Wine) for the full set.\n',
  );
  args.push('--win', 'zip', '-c.win.signAndEditExecutable=false');
}

const result = spawnSync('npx', args, { stdio: 'inherit', shell: isWindows });
process.exit(result.status ?? 1);
