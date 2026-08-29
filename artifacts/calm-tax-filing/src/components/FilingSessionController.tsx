import React, { useEffect, useRef, useState } from 'react';
import { Clock3, RefreshCw, AlertTriangle, ArrowRight } from 'lucide-react';

export interface FilingSessionControllerProps {
  slotExpiresAt?: number | null;
  onSlotExpired?: () => void;
  onSimulateTraffic?: () => void;
  onExitToDashboard?: () => void;
  showBanner?: boolean;
}

export function FilingSessionController({
  slotExpiresAt,
  onSlotExpired,
  onSimulateTraffic,
  onExitToDashboard,
  showBanner = true
}: FilingSessionControllerProps) {
  const [slotSecondsLeft, setSlotSecondsLeft] = useState<number>(() => {
    if (!slotExpiresAt) return 600;
    return Math.max(0, Math.round((slotExpiresAt - Date.now()) / 1000));
  });

  const [showTimeoutDialog, setShowTimeoutDialog] = useState(false);
  const [timeoutReason, setTimeoutReason] = useState<'time' | 'inactivity'>('time');
  const lastActivityRef = useRef(Date.now());
  const inactiveTimeoutRef = useRef(false);

  // 10-Minute Active Slot Countdown
  useEffect(() => {
    if (!slotExpiresAt) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.round((slotExpiresAt - Date.now()) / 1000));
      setSlotSecondsLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [slotExpiresAt]);

  // 1-Minute Inactivity Detection inside filing session
  useEffect(() => {
    if (!slotExpiresAt) return;
    const handleActivity = () => {
      lastActivityRef.current = Date.now();
    };

    window.addEventListener('mousemove', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('click', handleActivity, { passive: true });
    window.addEventListener('scroll', handleActivity, { passive: true });
    window.addEventListener('touchstart', handleActivity, { passive: true });

    const interval = window.setInterval(() => {
      if (inactiveTimeoutRef.current || showTimeoutDialog) return;
      if (Date.now() - lastActivityRef.current >= 60000) {
        inactiveTimeoutRef.current = true;
        setTimeoutReason('inactivity');
        setShowTimeoutDialog(true);
      }
    }, 1000);

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('click', handleActivity);
      window.removeEventListener('scroll', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.clearInterval(interval);
    };
  }, [slotExpiresAt, showTimeoutDialog]);

  // 10-Minute Timeout expiration
  useEffect(() => {
    if (slotExpiresAt && slotSecondsLeft === 0 && !showTimeoutDialog) {
      setTimeoutReason('time');
      setShowTimeoutDialog(true);
    }
  }, [slotExpiresAt, slotSecondsLeft, showTimeoutDialog]);

  return (
    <>
      {/* 10-Minute Active Filing Session Banner */}
      {showBanner && slotExpiresAt && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border p-4 shadow-xs bg-card border-primary/25 animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Clock3 size={16} />
            </span>
            <div>
              <p className="text-xs font-bold text-foreground">Active 10-Minute Filing Session</p>
              <p className="text-[10px] text-muted-foreground">
                Session expires in {Math.floor(slotSecondsLeft / 60)}m {slotSecondsLeft % 60}s · Progress auto-saved locally
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-primary/10 text-primary border border-primary/20">
              {String(Math.floor(slotSecondsLeft / 60)).padStart(2, '0')}:{String(slotSecondsLeft % 60).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowTimeoutDialog(true);
                setTimeoutReason('time');
              }}
              className="text-[11px] text-muted-foreground hover:text-foreground underline px-2 py-1 cursor-pointer"
            >
              Skip Slot / End Session
            </button>
          </div>
        </div>
      )}

      {/* Session Expired / 1-Minute Inactivity Modal */}
      {showTimeoutDialog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-3xl border bg-card p-6 md:p-8 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Clock3 size={24} />
              </span>
              <div>
                <h3 className="text-lg font-bold text-foreground">
                  {timeoutReason === 'inactivity' ? 'Session Inactive' : 'Sorry, your time is over'}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {timeoutReason === 'inactivity' ? 'Disconnected due to 1 minute of inactivity' : '10-minute session slot expired'}
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">
              {timeoutReason === 'inactivity'
                ? 'You were inactive for over 1 minute so we closed your session to free up the slot for other taxpayers.'
                : 'Your 10-minute simulated filing window has concluded.'} Don't worry - your draft return progress is <strong>100% saved and encrypted</strong> locally on this device.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowTimeoutDialog(false);
                  onExitToDashboard?.();
                }}
                className="flex-1 rounded-xl border bg-secondary/50 hover:bg-secondary py-3 text-xs font-bold text-foreground transition-all cursor-pointer text-center"
              >
                Return to Dashboard
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowTimeoutDialog(false);
                  onSimulateTraffic?.();
                }}
                className="flex-1 rounded-xl bg-primary hover:opacity-90 py-3 text-xs font-bold text-primary-foreground shadow-md transition-all cursor-pointer text-center"
              >
                Re-enter Waiting Room
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
