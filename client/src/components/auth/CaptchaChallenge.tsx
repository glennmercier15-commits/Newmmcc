import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

const CAPTCHA_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeCaptcha() {
  return Array.from({ length: 5 }, () => CAPTCHA_CHARS[Math.floor(Math.random() * CAPTCHA_CHARS.length)]).join("");
}

export function useCaptcha() {
  const [code, setCode] = useState(makeCaptcha);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => {
    setCode(makeCaptcha());
    setTick((value) => value + 1);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 250);
    return () => window.clearInterval(timer);
  }, []);

  return { code, tick, refresh };
}

export function CaptchaChallenge({
  code,
  tick,
  value,
  onChange,
  onRefresh,
  disabled,
  variant = "default",
}: {
  code: string;
  tick: number;
  value: string;
  onChange: (value: string) => void;
  onRefresh: () => void;
  disabled?: boolean;
  variant?: "default" | "wireframe" | "comic";
}) {
  const width = 128;
  const height = 44;
  const cellWidth = width / code.length;
  const isWireframe = variant === "wireframe";
  const isComic = variant === "comic";
  const isLight = isWireframe || isComic;

  return (
    <div
      className={
        isComic
          ? "flex items-center gap-2 border-[2.5px] border-black bg-[#efefef] p-1.5"
          : isWireframe
          ? "flex items-center gap-2 rounded-md border border-neutral-300 bg-neutral-50 p-1.5"
          : "spider-captcha"
      }
      aria-label="Human verification"
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Verification code"
        className={
          isComic
            ? "shrink-0 border-2 border-black bg-white"
            : isWireframe
            ? "shrink-0 rounded border border-neutral-200"
            : undefined
        }
      >
        <rect
          width={width}
          height={height}
          rx={isComic ? "0" : isWireframe ? "4" : "7"}
          fill={isLight ? "#ffffff" : "#202020"}
        />
        {Array.from({ length: 5 }, (_, index) => (
          <line
            key={`line-${index}-${tick}`}
            x1={randomInt(0, width)}
            y1={randomInt(0, height)}
            x2={randomInt(0, width)}
            y2={randomInt(0, height)}
            stroke={isComic ? "#e62429" : isWireframe ? "#a3a3a3" : "#8e3035"}
            strokeWidth={isComic ? "1.3" : "1"}
            opacity={isLight ? ".5" : ".6"}
          />
        ))}
        {code.split("").map((character, index) => {
          const x = cellWidth * index + cellWidth / 2 + randomInt(-2, 2);
          const y = height / 2 + randomInt(-3, 3);
          const rotation = randomInt(-16, 16);
          return (
            <text
              key={`${character}-${index}`}
              x={x}
              y={y}
              dominantBaseline="middle"
              textAnchor="middle"
              fontSize={randomInt(20, 26)}
              fill={isLight ? "#111111" : "#f5f5f5"}
              fontWeight="800"
              fontFamily={isComic ? "Plus Jakarta Sans, sans-serif" : "Inter, system-ui, sans-serif"}
              transform={`rotate(${rotation},${x},${y})`}
            >
              {character}
            </text>
          );
        })}
      </svg>
      <input
        className={
          isComic
            ? "h-10 w-full min-w-0 border-2 border-black bg-white px-2.5 text-sm font-semibold text-black placeholder:font-normal placeholder:text-neutral-500 focus:border-[#00a6f4] focus:outline-none disabled:opacity-60"
            : isWireframe
            ? "h-10 w-full min-w-0 rounded border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-900 disabled:opacity-50"
            : "spider-captcha-input"
        }
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={isComic ? "Code" : "Enter code"}
        autoComplete="off"
        aria-label="Enter the verification code"
        disabled={disabled}
        data-testid="input-captcha"
      />
      <button
        className={
          isComic
            ? "grid h-10 w-10 shrink-0 place-items-center border-2 border-black bg-[#ffe000] text-black shadow-[2px_2px_0_#000] transition-transform hover:-translate-x-px hover:-translate-y-px active:translate-x-px active:translate-y-px focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
            : isWireframe
            ? "grid h-9 w-9 shrink-0 place-items-center rounded border border-neutral-300 bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            : "spider-captcha-refresh"
        }
        type="button"
        onClick={onRefresh}
        aria-label="Refresh verification code"
        data-testid="btn-refresh-captcha"
      >
        <RefreshCw className={isLight ? "h-4 w-4" : undefined} aria-hidden="true" />
      </button>
    </div>
  );
}
