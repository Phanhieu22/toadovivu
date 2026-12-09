export function EditorSkeleton() {
  return (
    <div className="min-h-screen bg-white">
      <div className="h-14 border-b border-stone-200" />
      <div className="mx-auto max-w-[740px] animate-pulse px-4 pt-8">
        <div className="aspect-[16/6] rounded-2xl bg-stone-100" />
        <div className="mt-8 h-8 w-48 rounded-full bg-stone-100" />
        <div className="mt-6 h-12 w-3/4 rounded-lg bg-stone-100" />
        <div className="mt-6 h-24 rounded-xl bg-stone-100" />
      </div>
    </div>
  );
}
