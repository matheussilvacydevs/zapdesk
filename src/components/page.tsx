export function PageShell({ children }: { children: React.ReactNode }) {
  return <div className="h-full overflow-y-auto p-4 scroll-thin md:p-6"><div className="mx-auto max-w-6xl">{children}</div></div>;
}
