export function PageShell({ children }: { children: React.ReactNode }) {
  return <div className="h-full overflow-y-auto p-6 scroll-thin"><div className="mx-auto max-w-6xl">{children}</div></div>;
}
