'use client';

import { useSyncExternalStore, type ReactNode } from 'react';

const subscribe = () => () => {};

/**
 * Renders its children only in the browser. Pages that read localStorage while
 * rendering need this: the server has no saved data, so its HTML would not match
 * and React would report a hydration error.
 */
export default function ClientOnly({ children }: { children: ReactNode }) {
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  return isClient ? children : <div className="flex-1" aria-busy="true" />;
}
