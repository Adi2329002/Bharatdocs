"use client";

import { ReactNode } from "react";

export function Room({ children, roomId }: { children: ReactNode; roomId: string }) {

  return (
      authEndpoint={async (room) => fetchAuth({ roomId: room })}
    >
      <RoomProvider id={roomId} initialPresence={{ cursor: null }}>
        <ClientSideSuspense fallback={<div>Loading collaboration...</div>}>
          {children}
        </ClientSideSuspense>
      </RoomProvider>
  );
}