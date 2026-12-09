import Image from "next/image";
import logoFull from "../../public/brand/logo.png";

type LogoProps = {
  /** "sm" sticky header, "md" footer, "lg" language wheel. */
  size?: "sm" | "md" | "lg";
  className?: string;
};

/**
 * The printed sticker as artwork: the pill plus the “empowered by” cat badge, on
 * every page. `logo.png` is the original flat-background JPG from the project
 * root with the grey lifted out, so it sits on the dark theme without a box.
 */
export function Logo({ size = "sm", className = "" }: LogoProps) {
  // Heights are per breakpoint because the header row is the tight one: at 320px
  // the artwork takes 140 of the 305px available and the language chips get 125.
  const height =
    size === "lg"
      ? "h-[92px] min-[380px]:h-[110px] sm:h-[147px]"
      : size === "md"
        ? "h-14"
        : "h-[42px] min-[360px]:h-[52px] min-[390px]:h-[60px] sm:h-20";

  // Width follows height through the artwork's ratio (1200:376), so `sizes` can
  // state it outright. The numbers MUST be the rendered widths (h × 3.19): with
  // them understated the browser picked a variant smaller than the slot and the
  // sticker came out soft on every phone — e.g. 102px served into a 141px box.
  // Without `sizes` at all next/image offers only the 1200w and 3840w variants
  // and a phone downloads 35 KB where 13 KB would do; the logo is the LCP
  // element on every page.
  const sizes =
    size === "lg"
      ? "(max-width: 380px) 294px, (max-width: 640px) 351px, 470px"
      : size === "md"
        ? "179px"
        : "(max-width: 359px) 134px, (max-width: 389px) 166px, (max-width: 639px) 191px, 256px";

  return (
    <Image
      src={logoFull}
      alt="#baza_de_tratament"
      className={`w-auto max-w-full shrink-0 select-none object-contain ${height} ${className}`}
      sizes={sizes}
      // Above the fold on every page: the header lockup and the picker artwork
      // are both the first thing painted, and on mobile they are the LCP element.
      priority={size === "sm" || size === "lg"}
    />
  );
}
