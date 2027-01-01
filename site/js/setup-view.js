export function showSetupView(root, name, focusElement) {
  for (const panel of root.querySelectorAll('.setup-panel')) {
    panel.hidden = panel.id !== 'setup-' + name;
  }

  const steps = ['connect', 'station', 'ready'];
  const active = steps.indexOf(name === 'alternative' ? 'connect' : name);
  for (const step of root.querySelectorAll('.setup-step')) {
    const index = steps.findIndex(value => step.id === 'step-' + value);
    if (index < 0) continue;
    if (index === active) {
      step.setAttribute('aria-current', 'step');
    } else {
      step.removeAttribute('aria-current');
    }
    step.classList.toggle('past', index < active);
  }

  focusElement?.focus();
}
