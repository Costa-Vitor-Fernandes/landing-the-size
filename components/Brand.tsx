import Image from "next/image";
import Link from "next/link";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5" aria-label="uSize — início">
      <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-lime transition-transform duration-300 group-hover:-rotate-6">
        <Image
          src="/uSizeSymbol.png"
          alt=""
          width={22}
          height={22}
          className="h-[22px] w-[22px] object-contain"
          priority
        />
      </span>
      <span
        className={`font-display text-[26px] font-extrabold leading-none tracking-[-0.04em] ${
          light ? "text-cream" : "text-ink"
        }`}
      >
        uSize
      </span>
    </Link>
  );
}
