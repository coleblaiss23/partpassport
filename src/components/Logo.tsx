/** SerialAV mark — top-down aircraft silhouette with serial-hash accent. */

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" fill="var(--pp-contrast)" />
      <path
        fill="var(--pp-amber)"
        d="
          M16 4.2
          C16.85 4.2 17.4 4.65 17.55 5.35
          L18.35 10.4
          L26.8 14.1
          C27.4 14.35 27.65 14.85 27.5 15.35
          C27.35 15.8 26.9 16.05 26.4 16.05
          L18.5 15.6
          L17.7 23.4
          L20.9 25
          C21.35 25.2 21.55 25.65 21.45 26.1
          C21.3 26.55 20.85 26.8 20.4 26.8
          L16.35 26.35
          L11.6 26.8
          C11.15 26.8 10.7 26.55 10.55 26.1
          C10.45 25.65 10.65 25.2 11.1 25
          L14.3 23.4
          L13.5 15.6
          L5.6 16.05
          C5.1 16.05 4.65 15.8 4.5 15.35
          C4.35 14.85 4.6 14.35 5.2 14.1
          L13.65 10.4
          L14.45 5.35
          C14.6 4.65 15.15 4.2 16 4.2
          Z
        "
      />
      {/* Serial ticks — reads as “tracked serial” without clutter */}
      <path
        stroke="var(--pp-contrast-fg)"
        strokeWidth="1.2"
        strokeLinecap="square"
        d="M7 28.5h4M13 28.5h2M17 28.5h8"
        opacity="0.85"
      />
    </svg>
  );
}

export default function Logo({
  showWordmark = true,
  size = 28,
}: {
  showWordmark?: boolean;
  size?: number;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 text-pp-text">
      <LogoMark size={size} />
      {showWordmark ? (
        <span className="font-sans text-[1.25rem] font-semibold leading-none tracking-[-0.035em]">
          Serial<span className="text-pp-amber">AV</span>
        </span>
      ) : null}
    </span>
  );
}
