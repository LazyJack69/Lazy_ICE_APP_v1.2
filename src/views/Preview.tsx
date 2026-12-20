import React, { useEffect, useRef, useState } from 'react';
import { Logo } from '../components/Logo';
import { ToastContainer } from '../components/ToastContainer';
import { useEngine } from '../engine/EngineProvider';
import { withComputedVideoEnabled } from '../engine/settingsStorage';
import { getDominantColor, hexWithAlpha } from '../utils/color';
import { AppView } from './App';
import { Desktop } from './Desktop';
import { Halo } from './Halo';
import { Lyrics } from './Lyrics';
import { Main } from './Main';
import { Player } from './Player';
import { Settings } from './Settings';

const VIRTUAL_WIDTH = 1440;
const VIRTUAL_HEIGHT = 810;

export const Preview: React.FC = () => {
  const {
    playing,
    palette,
    settings,
    spotifyAuth,
    activeSource,
    engineMode,
    statusDisplay,
    setEngineMode,
    sendCommand,
    updateSettings,
    setMockSpotifyConnected,
    simulateMockError,
  } = useEngine();

  const frameRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [simulateNativeGlass, setSimulateNativeGlass] = useState<boolean>(false);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;

    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScale(w / VIRTUAL_WIDTH);
      }
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    window.addEventListener('resize', updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, []);

  const dominantColor = getDominantColor(palette);

  const statusDotColor =
    statusDisplay.kind === 'connected'
      ? '#34D399'
      : statusDisplay.kind === 'demo'
        ? '#60A5FA'
        : '#FBBF24';

  const isRealSelected = engineMode === 'real' || (engineMode === 'auto' && activeSource === 'real');
  const isAppMode = settings.mode === 'app';
  const isGlassMode = settings.mode === 'glass';
  const isMiniMode = settings.mode === 'mini';

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#030304] px-6 py-6 text-white">
      {/* 16:9 Simulated Desktop Screen Frame */}
      <div
        ref={frameRef}
        className="relative aspect-video w-full max-w-[1260px] overflow-hidden rounded-[22px] border border-white/10 bg-[#050608] shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
      >
        {/* Scaled 1440x810 Virtual Desktop */}
        <div
          className="relative origin-top-left"
          style={{
            width: `${VIRTUAL_WIDTH}px`,
            height: `${VIRTUAL_HEIGHT}px`,
            transform: `scale(${scale})`,
          }}
        >
          {/* Dark Abstract Nocturnal Desktop Wallpaper */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background: `
                radial-gradient(ellipse 75% 65% at 20% 25%, rgba(28, 36, 56, 0.55) 0%, transparent 65%),
                radial-gradient(ellipse 65% 60% at 80% 75%, rgba(36, 26, 48, 0.45) 0%, transparent 65%),
                radial-gradient(circle at 50% 50%, ${hexWithAlpha(dominantColor, 0.08)} 0%, transparent 55%),
                linear-gradient(160deg, #07080d 0%, #040406 50%, #08090e 100%)
              `,
            }}
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35"
            style={{
              backgroundImage:
                'radial-gradient(circle at 68% 24%, rgba(255,255,255,0.035) 0%, transparent 40%), radial-gradient(circle at 30% 78%, rgba(255,255,255,0.025) 0%, transparent 45%)',
            }}
          />

          {simulateNativeGlass && isGlassMode && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `
                  radial-gradient(ellipse 55% 60% at 22% 30%, rgba(72, 132, 255, 0.42) 0%, transparent 65%),
                  radial-gradient(ellipse 52% 55% at 76% 24%, rgba(236, 98, 165, 0.34) 0%, transparent 62%),
                  radial-gradient(ellipse 60% 55% at 62% 80%, rgba(45, 212, 191, 0.32) 0%, transparent 65%),
                  radial-gradient(circle at 35% 78%, rgba(167, 139, 250, 0.34) 0%, transparent 55%),
                  linear-gradient(145deg, #10182b 0%, #0d111d 52%, #191326 100%)
                `,
              }}
            />
          )}

          {isAppMode ? (
            <div className="absolute inset-0">
              <AppView
                embedded
                virtualWidth={VIRTUAL_WIDTH}
                virtualHeight={VIRTUAL_HEIGHT}
              />
            </div>
          ) : (
            <>
              <Desktop embedded virtualWidth={VIRTUAL_WIDTH} virtualHeight={VIRTUAL_HEIGHT} />

              <Halo embedded />

              {isGlassMode ? (
            <div className="absolute inset-0 flex items-center justify-center p-10">
              <div
                className={`relative h-[660px] w-[1120px] ${
                  simulateNativeGlass
                    ? 'overflow-hidden rounded-[28px] shadow-[0_32px_90px_rgba(0,0,0,0.68),0_8px_28px_rgba(0,0,0,0.4)]'
                    : ''
                }`}
              >
                {simulateNativeGlass && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backdropFilter: 'blur(42px) saturate(180%)',
                      WebkitBackdropFilter: 'blur(42px) saturate(180%)',
                    }}
                  />
                )}
                <Main
                  embedded
                  nativeGlass={simulateNativeGlass}
                  onOpenSettings={() => setSettingsOpen((prev) => !prev)}
                />
              </div>
            </div>
          ) : (
            <>
              <ToastContainer className="absolute inset-x-0 top-10 z-40 px-4" />
              <div className="pointer-events-none absolute bottom-10 left-1/2 w-[560px] -translate-x-1/2">
                <Lyrics embedded />
              </div>
              <div className="absolute bottom-9 left-9">
                <Player embedded />
              </div>
            </>
          )}
            </>
          )}

          {/* Settings panel bottom-right */}
          <div
            className={`absolute right-9 bottom-9 z-40 origin-bottom-right transition-all duration-300 ease-out ${
              settingsOpen
                ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
                : 'pointer-events-none translate-y-4 scale-95 opacity-0'
            }`}
            aria-hidden={!settingsOpen}
          >
            <Settings embedded />
          </div>
        </div>
      </div>

      {/* Dev Toolbar below the 16:9 screen frame */}
      <div className="mt-4 flex w-full max-w-[1260px] flex-wrap items-center justify-between gap-2.5 rounded-[18px] border border-white/[0.08] bg-[#141418]/75 px-4 py-2.5 backdrop-blur-xl">
        {/* Left: Brand + Standalone Window Links */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Logo size={20} />
            <span className="text-[13px] font-semibold tracking-tight text-white/90">
              Lazy Ice
            </span>
          </div>

          <nav
            className="hidden items-center gap-3 text-[12px] text-white/50 xl:flex"
            aria-label="Fenêtres individuelles"
          >
            <a href="#/app" className="transition-colors hover:text-white">
              Application
            </a>
            <a href="#/main" className="transition-colors hover:text-white">
              Principal
            </a>
            <a href="#/halo" className="transition-colors hover:text-white">
              Halo
            </a>
            <a href="#/player" className="transition-colors hover:text-white">
              Lecteur
            </a>
            <a href="#/lyrics" className="transition-colors hover:text-white">
              Paroles
            </a>
            <a href="#/settings" className="transition-colors hover:text-white">
              Réglages
            </a>
          </nav>
        </div>

        {/* Center/Right: Dev Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Mode switch */}
          <div
            role="group"
            aria-label="Mode d'affichage"
            className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.04] p-0.5"
          >
            <button
              type="button"
              onClick={() => updateSettings((prev) => withComputedVideoEnabled({ ...prev, mode: 'app' }))}
              className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[11.5px] transition-all duration-200 ${
                isAppMode ? 'bg-white/15 font-medium text-white' : 'text-white/55 hover:text-white/85'
              }`}
            >
              Application
            </button>
            <button
              type="button"
              onClick={() => updateSettings((prev) => withComputedVideoEnabled({ ...prev, mode: 'glass' }))}
              className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[11.5px] transition-all duration-200 ${
                isGlassMode ? 'bg-white/15 font-medium text-white' : 'text-white/55 hover:text-white/85'
              }`}
            >
              Lecteur en verre
            </button>
            <button
              type="button"
              onClick={() => updateSettings((prev) => withComputedVideoEnabled({ ...prev, mode: 'mini' }))}
              className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2.5 py-1 text-[11.5px] transition-all duration-200 ${
                isMiniMode ? 'bg-white/15 font-medium text-white' : 'text-white/55 hover:text-white/85'
              }`}
            >
              Mini-lecteur
            </button>
          </div>

          <button
            type="button"
            onClick={() => sendCommand('toggle')}
            className="cursor-pointer whitespace-nowrap rounded-[10px] border border-white/10 bg-white/[0.07] px-2.5 py-1.5 text-[11.5px] font-medium text-white/90 transition-all hover:bg-white/[0.12] active:scale-[0.97]"
          >
            {playing ? 'Pause' : 'Lecture'}
          </button>

          <button
            type="button"
            onClick={() => sendCommand('next')}
            className="cursor-pointer whitespace-nowrap rounded-[10px] border border-white/10 bg-white/[0.07] px-2.5 py-1.5 text-[11.5px] font-medium text-white/90 transition-all hover:bg-white/[0.12] active:scale-[0.97]"
          >
            Suivant
          </button>

          <button
            type="button"
            onClick={() => setMockSpotifyConnected(!spotifyAuth.connected)}
            className={`cursor-pointer whitespace-nowrap rounded-[10px] border px-2.5 py-1.5 text-[11.5px] font-medium transition-all active:scale-[0.97] ${
              spotifyAuth.connected
                ? 'border-emerald-400/30 bg-emerald-400/12 text-emerald-300 hover:bg-emerald-400/18'
                : 'border-white/10 bg-white/[0.07] text-white/75 hover:bg-white/[0.12]'
            }`}
          >
            {spotifyAuth.connected ? 'Spotify connecté' : 'Spotify déconnecté'}
          </button>

          <button
            type="button"
            onClick={simulateMockError}
            className="cursor-pointer whitespace-nowrap rounded-[10px] border border-amber-400/25 bg-amber-400/10 px-2.5 py-1.5 text-[11.5px] font-medium text-amber-300 transition-all hover:bg-amber-400/18 active:scale-[0.97]"
          >
            Simuler une erreur
          </button>

          <button
            type="button"
            onClick={() => setSimulateNativeGlass((prev) => !prev)}
            aria-pressed={simulateNativeGlass}
            className={`cursor-pointer whitespace-nowrap rounded-[10px] border px-2.5 py-1.5 text-[11.5px] font-medium transition-all active:scale-[0.97] ${
              simulateNativeGlass
                ? 'border-sky-400/35 bg-sky-400/15 text-sky-200 hover:bg-sky-400/22'
                : 'border-white/10 bg-white/[0.07] text-white/80 hover:bg-white/[0.12]'
            }`}
          >
            Simuler le flou Windows
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-pressed={settingsOpen}
            className={`cursor-pointer whitespace-nowrap rounded-[10px] border px-2.5 py-1.5 text-[11.5px] font-medium transition-all active:scale-[0.97] ${
              settingsOpen
                ? 'border-white/25 bg-white/18 text-white'
                : 'border-white/10 bg-white/[0.07] text-white/85 hover:bg-white/[0.12]'
            }`}
          >
            Réglages
          </button>

          {/* Toggle Moteur réel / Démo */}
          <div
            role="group"
            aria-label="Source du moteur"
            className="inline-flex rounded-[10px] border border-white/10 bg-white/[0.04] p-0.5"
          >
            <button
              type="button"
              onClick={() => setEngineMode('real')}
              className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1 text-[11.5px] transition-all ${
                isRealSelected ? 'bg-white/15 font-medium text-white' : 'text-white/55 hover:text-white/85'
              }`}
            >
              Moteur réel
            </button>
            <button
              type="button"
              onClick={() => setEngineMode('demo')}
              className={`cursor-pointer whitespace-nowrap rounded-[8px] px-2 py-1 text-[11.5px] transition-all ${
                !isRealSelected ? 'bg-white/15 font-medium text-white' : 'text-white/55 hover:text-white/85'
              }`}
            >
              Démo
            </button>
          </div>

          <div className="flex items-center gap-1.5 pl-1">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: statusDotColor,
                boxShadow: `0 0 8px ${statusDotColor}`,
              }}
            />
            <span className="whitespace-nowrap text-[11.5px] text-white/65">
              {statusDisplay.label}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
