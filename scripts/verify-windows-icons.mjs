export function verifyWindowsIcons(bundle) {
  const icon = 'icons/icon.ico';
  if (!Array.isArray(bundle?.icon) || !bundle.icon.includes(icon)) {
    throw new Error(`Add ${icon} to bundle.icon`);
  }

  for (const setting of ['installerIcon', 'uninstallerIcon']) {
    if (bundle.windows?.nsis?.[setting] !== icon) {
      throw new Error(`Set bundle.windows.nsis.${setting} to ${icon}`);
    }
  }
}
