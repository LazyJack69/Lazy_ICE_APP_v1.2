import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DevicesIcon, LaptopIcon, SmartphoneIcon, SpeakerIcon, TvIcon } from './icons';
import { useEngine } from '../engine/EngineProvider';
import { hexWithAlpha } from '../utils/color';

export interface SpotifyDevicePickerProps {
  dominantColor: string;
  buttonSizePx?: number;
  iconSizePx?: number;
  onOpenChange?: (open: boolean) => void;
  popoverPortalRef?: React.RefObject<HTMLElement | null>;
  tabIndex?: number;
}

function renderDeviceTypeIcon(deviceType: string, className?: string) {
  const normalized = deviceType.trim().toLowerCase();
  if (normalized === 'computer') {
    return <LaptopIcon size={16} className={className} />;
  }
  if (normalized === 'smartphone') {
    return <SmartphoneIcon size={16} className={className} />;
  }
  if (normalized === 'tv') {
    return <TvIcon size={16} className={className} />;
  }
  return <SpeakerIcon size={16} className={className} />;
}

export const SpotifyDevicePicker: React.FC<SpotifyDevicePickerProps> = ({
  dominantColor,
  buttonSizePx = 32,
  iconSizePx = 15,
  onOpenChange,
  popoverPortalRef,
  tabIndex,
}) => {
  const {
    spotifyAuth,
    devices,
    devicesLoading,
    transferringDeviceId,
    loadDevices,
    transferDevice,
  } = useEngine();

  const [open, setOpen] = useState(false);
  const [portalRightOffset, setPortalRightOffset] = useState<number>(12);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!open || !popoverPortalRef?.current || !containerRef.current) return;
    const portalRect = popoverPortalRef.current.getBoundingClientRect();
    const btnRect = containerRef.current.getBoundingClientRect();
    const rightPx = Math.max(0, Math.round(portalRect.right - btnRect.right));
    setPortalRightOffset(rightPx);
  }, [open, popoverPortalRef]);

  const setOpenState = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  // Close when Spotify disconnects
  useEffect(() => {
    if (!spotifyAuth.connected && open) {
      setOpen(false);
      onOpenChange?.(false);
    }
  }, [spotifyAuth.connected, open, onOpenChange]);

  // Close on click outside or Escape
  useEffect(() => {
    if (!open) return;

    const onMouseDown = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const inBtn = containerRef.current?.contains(target) ?? false;
      const inMenu = menuRef.current?.contains(target) ?? false;
      if (!inBtn && !inMenu) {
        setOpen(false);
        onOpenChange?.(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        onOpenChange?.(false);
      }
    };

    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onOpenChange]);

  if (!spotifyAuth.connected) {
    return null;
  }

  const activeDevice = devices.find((d) => d.active) ?? null;
  const isRemoteActive = Boolean(
    activeDevice && activeDevice.deviceType.trim().toLowerCase() !== 'computer'
  );
  const tooltip = isRemoteActive && activeDevice
    ? `Lecture sur ${activeDevice.name}`
    : 'Appareils Spotify';

  const handleToggle = () => {
    const next = !open;
    setOpenState(next);
    if (next) {
      loadDevices();
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        tabIndex={tabIndex}
        onClick={handleToggle}
        aria-label={tooltip}
        title={tooltip}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex shrink-0 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
          open && !isRemoteActive
            ? 'border-white/25 bg-white/18 text-white'
            : isRemoteActive
              ? 'border-transparent hover:brightness-110'
              : 'border-white/12 bg-white/[0.08] text-white/75 hover:bg-white/[0.15] hover:text-white'
        }`}
        style={{
          width: `${buttonSizePx}px`,
          height: `${buttonSizePx}px`,
          ...(isRemoteActive
            ? {
                color: dominantColor,
                backgroundColor: hexWithAlpha(dominantColor, 0.18),
                borderColor: hexWithAlpha(dominantColor, 0.42),
              }
            : {}),
        }}
      >
        <DevicesIcon size={iconSizePx} />
      </button>

      {open && (() => {
        const menuNode = (
          <div
            ref={menuRef}
            role="menu"
            aria-label="Appareils Spotify"
            style={popoverPortalRef?.current ? { right: `${portalRightOffset}px` } : undefined}
            className={`absolute bottom-full z-50 mb-3 w-[264px] overflow-hidden rounded-[16px] border border-white/15 bg-[#101218]/92 p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.65)] backdrop-blur-2xl ${
              popoverPortalRef?.current ? '' : 'right-0'
            }`}
          >
            <div className="px-2.5 pt-1.5 pb-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-white/45">
              Appareils
            </div>

          {devicesLoading && devices.length === 0 ? (
            <div className="space-y-1.5 px-1.5 py-1.5" aria-label="Chargement des appareils">
              <div className="lazyice-shimmer-1 h-11 rounded-[10px] bg-white/10" />
              <div className="lazyice-shimmer-2 h-11 rounded-[10px] bg-white/10" />
            </div>
          ) : devices.length === 0 ? (
            <p className="px-2.5 py-3 text-[12.5px] leading-snug text-white/55">
              Aucun appareil : ouvre Spotify sur un appareil
            </p>
          ) : (
            <div className="space-y-0.5">
              {devices.map((device) => {
                const isTransferring = transferringDeviceId === device.id;
                const isDisabled = device.active || Boolean(transferringDeviceId);

                return (
                  <button
                    key={device.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={device.active}
                    disabled={isDisabled}
                    onClick={() => {
                      if (!device.active) {
                        transferDevice(device.id);
                      }
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/35 ${
                      device.active
                        ? 'cursor-default bg-white/[0.1]'
                        : transferringDeviceId
                          ? 'cursor-wait opacity-70'
                          : 'cursor-pointer hover:bg-white/[0.08]'
                    }`}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.06]"
                      style={{
                        color: device.active ? dominantColor : 'rgba(255,255,255,0.7)',
                      }}
                    >
                      {isTransferring ? (
                        <span
                          aria-label="Transfert en cours"
                          className="h-3.5 w-3.5 animate-spin rounded-full border-[1.75px] border-white/25 border-t-white"
                        />
                      ) : (
                        renderDeviceTypeIcon(device.deviceType)
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div
                        className="truncate text-[12.5px] font-medium leading-tight"
                        style={{
                          color: device.active ? dominantColor : 'rgba(255,255,255,0.9)',
                        }}
                      >
                        {device.name}
                      </div>

                      {device.active && (
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-white/60">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]"
                            style={{ boxShadow: '0 0 6px #34D399' }}
                          />
                          <span>En lecture</span>
                        </div>
                      )}

                      {device.volume !== null && (
                        <div className="mt-1.5 h-[2.5px] w-full overflow-hidden rounded-full bg-white/15">
                          <div
                            className="h-full rounded-full transition-[width] duration-200"
                            style={{
                              width: `${Math.min(100, Math.max(0, device.volume))}%`,
                              backgroundColor: device.active
                                ? dominantColor
                                : 'rgba(255,255,255,0.45)',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        );
        return popoverPortalRef?.current
          ? createPortal(menuNode, popoverPortalRef.current)
          : menuNode;
      })()}
    </div>
  );
};
