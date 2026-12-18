"use client";

import React from "react";

export type MatiMood =
  | "welcome"
  | "happy"
  | "thinking"
  | "alert"
  | "care"
  | "remember";

interface MatiMascotProps {
  mood?: MatiMood;
  size?: number;
  className?: string;
  showBackdrop?: boolean;
  label?: string;
}

/**
 * Mati (মাটি) — Original cute paddy plant AI mascot wearing a Bengali gamcha scarf.
 */
export function MatiMascot({
  mood = "welcome",
  size = 84,
  className = "",
  showBackdrop = true,
  label = "মাটি — কৃষকের এআই বন্ধু",
}: MatiMascotProps) {
  const isAlert = mood === "alert";
  const isThinking = mood === "thinking";
  const isCare = mood === "care";
  const isRemember = mood === "remember";

  const backdropFill = isAlert
    ? "#FFF1E6"
    : isThinking
      ? "#EEF4F0"
      : isCare
        ? "#FFF7DA"
        : "#E8F3EA";

  const ringStroke = isAlert
    ? "#E58B4F"
    : isCare || isRemember
      ? "#E8C34C"
      : "#BBD9C2";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      role="img"
      aria-label={label}
      className={`shrink-0 ${className}`}
    >
      {showBackdrop && (
        <>
          <circle cx="60" cy="60" r="56" fill={backdropFill} stroke={ringStroke} strokeWidth="3" />
          {/* Subtle sun halo behind Mati */}
          <circle cx="88" cy="28" r="10" fill={isAlert ? "#F59E0B" : "#F2C94C"} opacity="0.45" />
          <circle cx="24" cy="36" r="3" fill="#2E8555" opacity="0.25" />
        </>
      )}

      <g className={mood === "welcome" || mood === "happy" ? "mati-float" : ""}>
        {/* Golden drooping paddy grain panicles (ধানের শিষ) behind head */}
        <path
          d="M54 36 C42 20, 26 22, 18 35"
          stroke="#C89B1D"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <ellipse cx="36" cy="25" rx="4.2" ry="2.2" transform="rotate(-22 36 25)" fill="#F2C94C" stroke="#B68A12" strokeWidth="0.9" />
        <ellipse cx="29" cy="27" rx="4.2" ry="2.2" transform="rotate(-38 29 27)" fill="#F6D86B" stroke="#B68A12" strokeWidth="0.9" />
        <ellipse cx="23" cy="31" rx="4" ry="2.1" transform="rotate(-55 23 31)" fill="#F2C94C" stroke="#B68A12" strokeWidth="0.9" />

        <path
          d="M66 36 C78 20, 94 22, 102 35"
          stroke="#C89B1D"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <ellipse cx="84" cy="25" rx="4.2" ry="2.2" transform="rotate(22 84 25)" fill="#F2C94C" stroke="#B68A12" strokeWidth="0.9" />
        <ellipse cx="91" cy="27" rx="4.2" ry="2.2" transform="rotate(38 91 27)" fill="#F6D86B" stroke="#B68A12" strokeWidth="0.9" />
        <ellipse cx="97" cy="31" rx="4" ry="2.1" transform="rotate(55 97 31)" fill="#F2C94C" stroke="#B68A12" strokeWidth="0.9" />

        {/* Back crown paddy leaves */}
        <path
          d="M60 40 C50 22, 42 15, 36 16 C44 26, 48 36, 55 44 Z"
          fill="#2E8555"
          stroke="#14452F"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M60 40 C70 22, 78 15, 84 16 C76 26, 72 36, 65 44 Z"
          fill="#1E6B45"
          stroke="#14452F"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Center tall sprout leaf */}
        <path
          d="M60 39 C54 20, 56 10, 60 8 C64 10, 66 20, 60 39 Z"
          fill="#3E9E63"
          stroke="#14452F"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Cute waving left leaf arm */}
        <g className={mood === "welcome" ? "mati-wave" : ""}>
          <path
            d="M42 73 C28 70, 20 60, 20 54 C28 56, 36 62, 45 70 Z"
            fill="#2E8555"
            stroke="#14452F"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>

        {/* Right leaf arm (slightly lifted in remember/care mood) */}
        <path
          d={
            isRemember || isAlert
              ? "M78 72 C92 66, 98 54, 96 48 C88 52, 82 60, 74 69 Z"
              : "M78 75 C92 78, 100 72, 100 66 C92 65, 84 68, 75 73 Z"
          }
          fill="#2E8555"
          stroke="#14452F"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Fertile dark soil mound base */}
        <path
          d="M34 101 C36 90, 48 86, 60 86 C72 86, 84 90, 86 101 C86 104, 74 107, 60 107 C46 107, 34 104, 34 101 Z"
          fill="#6B4A35"
          stroke="#462F21"
          strokeWidth="1.8"
        />
        <ellipse cx="50" cy="96" rx="3" ry="1.8" fill="#8B6349" opacity="0.7" />
        <ellipse cx="70" cy="98" rx="3.4" ry="1.8" fill="#543826" opacity="0.6" />
        <ellipse cx="60" cy="92" rx="2.2" ry="1.2" fill="#9A7052" opacity="0.65" />

        {/* Lower sturdy stem */}
        <path
          d="M52 72 L68 72 L70 91 C63 93, 57 93, 50 91 Z"
          fill="#2E8555"
          stroke="#14452F"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Mati's rounded paddy-leaf head */}
        <path
          d="M35 58 C35 42, 46 34, 60 34 C74 34, 85 42, 85 58 C85 71, 75 78, 60 78 C45 78, 35 71, 35 58 Z"
          fill="#3E9E63"
          stroke="#14452F"
          strokeWidth="2.2"
        />
        {/* Soft inner face highlight */}
        <ellipse cx="60" cy="56" rx="19" ry="15" fill="#5BB579" opacity="0.55" />

        {/* Cute leaf eyebrow / forehead shine */}
        <path d="M47 43 C51 39, 57 38, 60 38" stroke="#9EE0B2" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />

        {/* Expressive Eyes */}
        {isAlert ? (
          <>
            <path d="M45 50 L53 47" stroke="#14452F" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M75 50 L67 47" stroke="#14452F" strokeWidth="2.2" strokeLinecap="round" />
            <ellipse cx="50" cy="55" rx="4.2" ry="4.6" fill="#14452F" />
            <ellipse cx="70" cy="55" rx="4.2" ry="4.6" fill="#14452F" />
            <circle cx="51.5" cy="53.4" r="1.6" fill="#FFFFFF" />
            <circle cx="71.5" cy="53.4" r="1.6" fill="#FFFFFF" />
          </>
        ) : isThinking ? (
          <>
            <ellipse cx="50" cy="55" rx="4" ry="4.2" fill="#14452F" />
            <ellipse cx="70" cy="55" rx="4" ry="4.2" fill="#14452F" />
            <circle cx="51.8" cy="53.6" r="1.5" fill="#FFFFFF" />
            <circle cx="71.8" cy="53.6" r="1.5" fill="#FFFFFF" />
            <path d="M46 47 C49 46, 52 46, 54 47.5" stroke="#14452F" strokeWidth="1.8" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx="50" cy="55" rx="4.3" ry="4.8" fill="#14452F" />
            <ellipse cx="70" cy="55" rx="4.3" ry="4.8" fill="#14452F" />
            <circle cx="51.6" cy="53.2" r="1.7" fill="#FFFFFF" />
            <circle cx="71.6" cy="53.2" r="1.7" fill="#FFFFFF" />
            <circle cx="48.5" cy="57" r="0.8" fill="#FFFFFF" opacity="0.7" />
            <circle cx="68.5" cy="57" r="0.8" fill="#FFFFFF" opacity="0.7" />
          </>
        )}

        {/* Warm rosy cheeks */}
        <ellipse cx="42.5" cy="61.5" rx="3.4" ry="2" fill="#F29E8A" opacity="0.65" />
        <ellipse cx="77.5" cy="61.5" rx="3.4" ry="2" fill="#F29E8A" opacity="0.65" />

        {/* Expressive Mouth */}
        {isAlert ? (
          <path d="M55 66 C57 63, 63 63, 65 66" stroke="#14452F" strokeWidth="2.1" strokeLinecap="round" fill="none" />
        ) : isThinking ? (
          <path d="M55 64.5 Q60 63.5 64.5 65" stroke="#14452F" strokeWidth="2" strokeLinecap="round" fill="none" />
        ) : (
          <path d="M53.5 63.5 C56.5 68.5, 63.5 68.5, 66.5 63.5" stroke="#14452F" strokeWidth="2.1" strokeLinecap="round" fill="none" />
        )}

        {/* Traditional Bengali Gamcha Scarf (গামছা) */}
        <path
          d="M42 74 C49 79.5, 71 79.5, 78 74 L76 82.5 C69 86.5, 51 86.5, 44 82.5 Z"
          fill="#C24136"
          stroke="#7E231C"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Gamcha cream & harvest-yellow woven checks */}
        <path d="M47 76.8 L47 83.2 M55 78.2 L55 84.8 M65 78.2 L65 84.8 M73 76.8 L73 83.2" stroke="#FAF7F0" strokeWidth="1.7" />
        <path d="M43.5 79.2 C51 83.2, 69 83.2, 76.5 79.2" stroke="#F2C94C" strokeWidth="1.4" opacity="0.95" />
        {/* Gamcha knot & fluttering tail */}
        <path
          d="M72 80 L81 91 L73 94 L68 83 Z"
          fill="#C24136"
          stroke="#7E231C"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M71.5 85.5 L77.5 88.5" stroke="#FAF7F0" strokeWidth="1.6" />
        <path d="M73 89.2 L79 91.5" stroke="#F2C94C" strokeWidth="1.4" />
        <circle cx="71" cy="81" r="3.4" fill="#B1342A" stroke="#7E231C" strokeWidth="1.4" />
        <circle cx="71" cy="81" r="1.2" fill="#FAF7F0" />

        {/* Mood indicator badges */}
        {isAlert && (
          <g transform="translate(86, 16)">
            <circle cx="10" cy="10" r="10" fill="#D97706" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M10 5.5 L10 11" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
            <circle cx="10" cy="14.5" r="1.3" fill="#FFFFFF" />
          </g>
        )}
        {isRemember && (
          <g transform="translate(86, 16)">
            <circle cx="10" cy="10" r="10" fill="#14452F" stroke="#F2C94C" strokeWidth="2" />
            <path d="M6.5 10 L9 12.5 L13.8 7.5" stroke="#F2C94C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        {isCare && (
          <g transform="translate(86, 16)">
            <circle cx="10" cy="10" r="10" fill="#1E6B45" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M10 5.5 L10 14.5 M5.5 10 L14.5 10" stroke="#FFF5CC" strokeWidth="2.3" strokeLinecap="round" />
          </g>
        )}
        {isThinking && (
          <g transform="translate(86, 16)">
            <circle cx="6" cy="15" r="2.2" fill="#1E6B45" />
            <circle cx="11" cy="10" r="3" fill="#1E6B45" />
            <circle cx="17" cy="4" r="3.6" fill="#14452F" />
          </g>
        )}
      </g>
    </svg>
  );
}
