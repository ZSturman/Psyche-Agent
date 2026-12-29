'use client';

import dynamic from 'next/dynamic';

const ChatExperience = dynamic(() => import('@/components/chat/ChatExperience'), {
  ssr: false,
  loading: () => (
    <div className="flex flex-1 flex-col items-center justify-center px-4">
      <div className="flex w-full min-w-0 flex-col items-center gap-6">
        <div className="h-5 w-32 rounded-lg bg-muted" />
        <div className="h-3 w-24 rounded bg-muted" />
        <div className="flex w-full items-center justify-center gap-4 overflow-hidden py-4">
          <div className="h-36 w-40 rounded-2xl bg-muted opacity-40" />
          <div className="h-44 w-56 rounded-2xl bg-muted" />
          <div className="h-36 w-40 rounded-2xl bg-muted opacity-40" />
        </div>
        <div className="h-12 w-full max-w-xl rounded-2xl bg-muted" />
      </div>
    </div>
  ),
});

export default function HomeChatPage() {
  return <ChatExperience />;
}

