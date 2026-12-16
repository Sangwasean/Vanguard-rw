'use client';

import { useSyncExternalStore } from 'react';
import type { GameBoard } from './api-events';

/**
 * One shared ticker for every match clock on the page, so several clocks never drift apart or start extra timers.
 */
let currentTime = 0;
let timer: number | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (timer === undefined) {
    currentTime = Date.now();
    timer = window.setInterval(() => {
      currentTime = Date.now();
      listeners.forEach((notify) => notify());
    }, 250);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

/** The current time in milliseconds, updated four times a second. 0 during server rendering. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, () => currentTime, () => 0);
}

/** mm:ss */
export function clockLabel(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60).toString().padStart(2, '0')}:${(safe % 60).toString().padStart(2, '0')}`;
}

/**
 * Seconds left in the period right now. The API sends the reading at `clockStartedAt` (its own "now"), so a running
 * clock counts down from there. Null for sports without a clock.
 */
export function liveSeconds(board: Pick<GameBoard, 'status' | 'clockStartedAt' | 'secondsRemaining'>, now: number): number | null {
  if (board.secondsRemaining === null) return null;
  if (board.status !== 'RUNNING' || !board.clockStartedAt || now === 0) return board.secondsRemaining;
  return Math.max(0, board.secondsRemaining - Math.floor((now - new Date(board.clockStartedAt).getTime()) / 1000));
}

/**
 * Re-anchors a running clock to this device's time of arrival. The API reports seconds left "as of now"; counting
 * from the phone's own clock instead of the server's timestamp keeps a phone with a wrong time from showing a wrong
 * countdown.
 */
export function withLocalClock<Board extends Pick<GameBoard, 'status' | 'clockStartedAt'>>(board: Board): Board {
  return { ...board, clockStartedAt: board.status === 'RUNNING' ? new Date().toISOString() : null };
}

/** "H1", "Q3", "S5": the short label of one period. */
export const periodTag = (rules: Pick<GameBoard['rules'], 'periodShort'>, period: number) => `${rules.periodShort}${period}`;
