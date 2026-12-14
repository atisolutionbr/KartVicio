import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Download, Share, EllipsisVertical, PlusSquare, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel,
} from '@/components/ui/alert-dialog';

const INSTALLED_KEY = 'kartvicio:pwa-installed';
const DISMISS_KEY = 'kartvicio:pwa-install-dismissed';
const DISMISS_TTL = 30 * 24 * 60 * 60 * 1000;
const InstallContext = createContext(null);

function isStandalone() {
  return navigator.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches;
}

function hasInstalled() {
  if (isStandalone()) return true;
  try { return localStorage.getItem(INSTALLED_KEY) === '1'; } catch { return false; }
}

function recentlyDismissed() {
  try {
    const last = Number(sessionStorage.getItem(DISMISS_KEY) || localStorage.getItem(DISMISS_KEY));
    return last > 0 && Date.now() - last < DISMISS_TTL;
  } catch { return false; }
}

const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const android = /Android/i.test(navigator.userAgent);

function InstallationSteps() {
  const steps = ios ? [
    [Share, <>No Safari, toque em <b>Compartilhar</b>. Se necessário, abra o menu de três pontos.</>],
    [PlusSquare, <>Escolha <b>Adicionar à Tela de Início</b>.</>],
    [Check, <>Se aparecer, ative <b>Abrir como App da Web</b>. Toque em <b>Adicionar</b>.</>],
  ] : android ? [
    [EllipsisVertical, <>No Chrome, abra o menu de três pontos.</>],
    [PlusSquare, <>Escolha <b>Instalar e criar atalho</b> ou <b>Adicionar à tela inicial</b>.</>],
    [Check, <>Toque em <b>Instalar</b> e confirme.</>],
  ] : [
    [Download, <>Abra o KartVicio no Chrome ou Edge e clique no ícone de instalação na barra de endereço.</>],
    [Check, <>Selecione <b>Instalar</b> e confirme.</>],
  ];
  return (
    <ol className="space-y-3 text-left text-lg leading-snug text-slate-800">
      {steps.map(([Icon, label], index) => (
        <li key={index} className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100">
            <Icon aria-hidden="true" size={20} />
          </span>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}

// A dismissal only silences automatic invitations. Installation stays available by choice.
export function InstallPwaButton({ className }) {
  const install = useContext(InstallContext);
  if (!install) return null;
  return (
    <Button type="button" variant="ghost" onClick={install} className={className}>
      <Download aria-hidden="true" /> Instalar KartVicio
    </Button>
  );
}

export default function InstallPwaPrompt({ children }) {
  const [installed, setInstalled] = useState(hasInstalled);
  const [view, setView] = useState(null);
  const [nativeReady, setNativeReady] = useState(false);
  const deferred = useRef(null);
  const silenced = useRef(false);

  function markInstalled() {
    silenced.current = true;
    deferred.current = null;
    setView(null);
    setInstalled(true);
    try {
      localStorage.setItem(INSTALLED_KEY, '1');
      localStorage.removeItem(DISMISS_KEY);
      sessionStorage.removeItem(DISMISS_KEY);
    } catch { /* Standalone mode also works without storage. */ }
  }

  useEffect(() => {
    if (installed) return;
    const standalone = window.matchMedia('(display-mode: standalone)');
    const offer = () => {
      if (!silenced.current && !hasInstalled() && !recentlyDismissed()) {
        setView(current => current || 'offer');
      }
    };
    const onBeforeInstall = event => {
      if (hasInstalled()) return;
      event.preventDefault();
      deferred.current = event;
      setNativeReady(true);
      offer();
    };
    const sync = () => { if (hasInstalled()) markInstalled(); };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', markInstalled);
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    standalone.addEventListener('change', sync);
    const timer = (ios || android) ? window.setTimeout(offer, 1500) : undefined;
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', markInstalled);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', sync);
      standalone.removeEventListener('change', sync);
    };
  }, [installed]);

  function dismiss() {
    setView(null);
    silenced.current = true;
    try {
      const now = String(Date.now());
      sessionStorage.setItem(DISMISS_KEY, now);
      localStorage.setItem(DISMISS_KEY, now);
    } catch { /* Keep the dismissal for the current page. */ }
  }

  async function install() {
    const event = deferred.current;
    silenced.current = true;
    if (!event) {
      setView('steps');
      return;
    }
    deferred.current = null;
    setNativeReady(false);
    setView(null);
    try {
      const result = await event.prompt();
      const choice = result ?? await event.userChoice;
      if (choice?.outcome === 'dismissed') dismiss();
      // Only appinstalled or a standalone launch confirms installation.
    } catch {
      if (!hasInstalled()) setView('steps');
    }
  }

  const steps = view === 'steps';
  const canInstall = !installed && (nativeReady || ios || android || view === 'steps');
  return (
    <InstallContext.Provider value={canInstall ? install : null}>
      {children}
      <AlertDialog open={Boolean(view)} onOpenChange={open => { if (!open) dismiss(); }}>
        <AlertDialogContent className="max-w-[30rem] gap-5 rounded-2xl border-0 bg-white p-7">
          <AlertDialogHeader className="items-center text-center sm:text-center">
            <img src="/pwa/kartvicio-192.png" alt="KartVicio" width="88" height="88" className="mb-2 rounded-2xl shadow-sm" />
            <AlertDialogTitle className="!px-0 text-2xl font-extrabold text-slate-900">
              {steps ? 'Como instalar o KartVicio' : 'Instale o KartVicio'}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-lg leading-snug text-slate-600">
              {steps ? 'Siga estes passos no navegador.' : 'Abra o ranking e os resultados direto pelo ícone do KartVicio.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {steps && <InstallationSteps />}
          <AlertDialogFooter className="flex-row flex-wrap gap-3 sm:space-x-0">
            <AlertDialogCancel className="mt-0 h-14 flex-1 rounded-xl text-lg text-slate-700">
              {steps ? 'Entendi' : 'Agora não'}
            </AlertDialogCancel>
            {(!steps || nativeReady) && (
              <Button type="button" onClick={install} className="h-14 flex-1 rounded-xl bg-amber-400 text-lg font-bold text-slate-950 hover:bg-amber-300">
                <Download aria-hidden="true" /> Instalar
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </InstallContext.Provider>
  );
}
