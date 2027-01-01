import assert from 'node:assert/strict';
import {verifyWindowsIcons} from './verify-windows-icons.mjs';

const icon = 'icons/icon.ico';

function validBundle() {
  return {
    icon: ['icons/32x32.png', icon],
    windows: {nsis: {installerIcon: icon, uninstallerIcon: icon}},
  };
}

function assertInvalid(bundle, setting) {
  assert.throws(() => verifyWindowsIcons(bundle), error =>
    error.message.includes(setting) && error.message.includes(icon)
  );
}

assert.doesNotThrow(() => verifyWindowsIcons(validBundle()));
assertInvalid({icon: [icon]}, 'bundle.windows.nsis.installerIcon');

for (const setting of ['installerIcon', 'uninstallerIcon']) {
  const missing = validBundle();
  delete missing.windows.nsis[setting];
  assertInvalid(missing, `bundle.windows.nsis.${setting}`);

  const wrong = validBundle();
  wrong.windows.nsis[setting] = 'icons/other.ico';
  assertInvalid(wrong, `bundle.windows.nsis.${setting}`);
}

const missingIcon = validBundle();
missingIcon.icon = ['icons/32x32.png'];
assertInvalid(missingIcon, 'bundle.icon');
