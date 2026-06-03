'use client';

export function ConnectionBanner({
  connected,
  error,
}: {
  connected: boolean;
  error: string | null;
}) {
  if (connected) {
    return (
      <span className='flex items-center gap-1.5 text-xs text-emerald-400'>
        <span className='h-2 w-2 rounded-full bg-emerald-400' />
        live
      </span>
    );
  }
  if (error === 'not_found') {
    return <span className='text-xs text-red-400'>room not found</span>;
  }
  return (
    <span className='flex items-center gap-1.5 text-xs text-amber-400'>
      <span className='h-2 w-2 animate-pulse rounded-full bg-amber-400' />
      reconnecting…
    </span>
  );
}
