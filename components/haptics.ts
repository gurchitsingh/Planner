/**
 * A light tick when a button is tapped.
 * Android has navigator.vibrate. An iPhone does not, but it ticks when a finger flips Apple's own switch control. So as the finger
 * lifts, an unseen switch is put under it inside the button: the tap flips the switch and then reaches the button as usual.
 * Buttons that send a form are left alone, because the switch would keep the form from being sent. An iPad has no motor for this.
 */
export function startHaptics(): () => void {
  const iphone = /iPhone/.test(navigator.userAgent) && 'switch' in HTMLInputElement.prototype;
  if (!iphone && !navigator.vibrate) return () => {};
  const lift = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    const b = (e.target as Element).closest?.('button');
    if (!b || b.disabled || (b.form && b.type === 'submit')) return;
    if (!iphone) { navigator.vibrate(8); return; }
    const label = document.createElement('label'), flip = document.createElement('input');
    label.className = 'haptic';
    label.setAttribute('aria-hidden', 'true');
    flip.type = 'checkbox';
    flip.tabIndex = -1;
    flip.setAttribute('switch', '');
    flip.addEventListener('click', (x) => x.stopPropagation()); // the button must hear one tap, not two
    label.append(flip);
    b.append(label);
    setTimeout(() => label.remove(), 400);
  };
  document.addEventListener('pointerup', lift, true);
  return () => document.removeEventListener('pointerup', lift, true);
}
