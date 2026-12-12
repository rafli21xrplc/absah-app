'use client';

import { useCallback, useEffect, useState } from 'react';
import { clockOffset } from './session-clock';

/**
 * The server's clock for a page that decides things by the time of day (UIX-01 A2). `onResponse` goes to `api(..., { onResponse })`:
 * it keeps server time minus device time from the Date header of the answer. `deviceMs` moves every `everyMs` so the page looks at
 * the clock again; add `offsetMs` to get server time (`homeNow`). Without a Date header the offset stays 0 (the device clock).
 */
export function useServerClock(everyMs = 30_000) {
  const [offsetMs, setOffsetMs] = useState(0);
  const [deviceMs, setDeviceMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setDeviceMs(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  const onResponse = useCallback((res: Response) => {
    const o = clockOffset(res.headers.get('date'), Date.now());
    if (o !== null) setOffsetMs(o);
  }, []);
  return { deviceMs, offsetMs, onResponse };
}
