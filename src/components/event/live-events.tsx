'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { SeaEvent } from '@/lib/events';

/** 지금 열린 행사 — 한국어 화면의 투어 상세와 예약 양식이 읽는다. 날마다 달라지므로 레이아웃이 아니라 화면마다 내려 준다. */
const Live = createContext<SeaEvent[]>([]);
export const LiveEvents = ({ events, children }: { events: SeaEvent[]; children: ReactNode }) => <Live.Provider value={events}>{children}</Live.Provider>;
export const useLiveEvents = (): SeaEvent[] => useContext(Live);
