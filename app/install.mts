import { el } from './dom.mts';
import { round } from './round.mts';

let installEvent: any = null;
const standalone = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const ios = /iPhone|iPod/.test(navigator.userAgent);
const firefox = /Android.*Firefox\//.test(navigator.userAgent);
const phone: boolean = (navigator as any).userAgentData?.mobile
  ?? (ios || /Android.*Mobile/.test(navigator.userAgent) || matchMedia('(pointer: coarse) and (max-width: 599px)').matches);

export function offerInstall(): void {
  const text = !phone || standalone() ? null
    : installEvent ? 'Lägg Malmödle på hemskärmen, så är nästa omgång ett tryck bort.'
    : ios ? 'Lägg Malmödle på hemskärmen: tryck på Dela och välj Lägg till på hemskärmen.'
    : firefox ? 'Lägg Malmödle på hemskärmen: öppna menyn ⋮ och välj Lägg till på startskärmen.'
    : null;
  el('install').hidden = !text;
  el('installtext').textContent = text ?? '';
  el('installbutton').hidden = !installEvent;
}

async function install(): Promise<void> {
  const event = installEvent;
  if (!event) return;
  installEvent = null;
  offerInstall();
  try {
    await event.prompt();
    await event.userChoice;
  } catch {}
  offerInstall();
}

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  if (round.phase === 'end') offerInstall();
});
addEventListener('appinstalled', () => {
  installEvent = null;
  if (round.phase === 'end') offerInstall();
});
el('installbutton').addEventListener('click', install);
