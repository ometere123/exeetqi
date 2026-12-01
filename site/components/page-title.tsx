export function PageTitle({ folio, children, lede, kicker }: { folio: string; children: React.ReactNode; lede?: string; kicker?: string }) {
  return (
    <div className="grid gap-x-6 gap-y-6 border-b-2 border-ink pb-10 pt-10 md:grid-cols-12 md:pt-16">
      <p className="label text-[11px] text-ink-2 md:col-span-12">{kicker ?? "Exeetqi"} · Folio {folio}</p>
      <h1 className="display text-[clamp(56px,10.5vw,152px)] md:col-span-10">{children}</h1>
      {lede && <p className="max-w-2xl text-[19px] leading-snug text-ink-2 md:col-span-7 md:col-start-1">{lede}</p>}
    </div>
  );
}
