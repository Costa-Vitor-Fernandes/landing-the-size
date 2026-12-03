import { useEffect, useState } from "react";
import { Icon } from "./Icons";

const DEMO_URL = "https://the-size-picker.vercel.app/teste?categoria=Cal%C3%A7a";

export function DemoLauncher({
  className = "",
  label = "Ver demonstração",
}: {
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/70 p-3 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Demonstração do provador virtual uSize"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-cream shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
              <div>
                <p className="font-display text-sm font-bold">Demonstração do provador</p>
                <p className="text-xs text-ink/50">Escolha uma categoria e veja a recomendação em ação.</p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={DEMO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-ink/60 hover:bg-ink/5 sm:inline-flex"
                >
                  Abrir em nova aba
                  <Icon name="external" className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid h-9 w-9 place-items-center rounded-full bg-ink text-cream"
                  aria-label="Fechar demonstração"
                >
                  <Icon name="close" className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              src={DEMO_URL}
              title="Provador virtual uSize"
              className="h-full w-full flex-1 bg-white"
              allow="clipboard-write"
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
