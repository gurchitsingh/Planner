export function startHaptics(): () => void {
  // Changing the tap target during pointerup can cancel the click in Safari.
  if (!navigator.vibrate) return () => {};
  const lift = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    const b = (e.target as Element).closest?.('button');
    if (!b || b.disabled || (b.form && b.type === 'submit')) return;
    navigator.vibrate(8);
  };
  document.addEventListener('pointerup', lift, true);
  return () => document.removeEventListener('pointerup', lift, true);
}
