import React, { useRef, useState, useEffect } from 'react';
import { motion, MotionValue, useScroll, useSpring, useTransform } from 'framer-motion';
import { Icons } from '../../constants';
import { MouseSpotlight, LaserSeparator } from './LandingUtils';
import { OptimizedPicture } from '../ui/OptimizedPicture';
import { LazyAutoPlayVideo } from '../ui/LazyAutoPlayVideo';

const KREATHIEF_SHOWCASE_FONTS: Array<{ family: string; color: string }> = [
  { family: 'Kreathief001', color: '#e6ff00' },
  { family: 'Kreathief002', color: '#a855f7' },
  { family: 'Kreathief003', color: '#06b6d4' },
  { family: 'Kreathief004', color: '#ec4899' },
  { family: 'Kreathief005', color: '#10b981' },
  { family: 'Kreathief006', color: '#f97316' },
  { family: 'Kreathief007', color: '#3b82f6' },
  { family: 'Kreathief009', color: '#f43f5e' },
  { family: 'Kreathief010', color: '#eab308' },
  { family: 'Kreathief014', color: '#c084fc' },
  { family: 'Kreathief015', color: '#22d3ee' },
  { family: 'Kreathief016', color: '#fb7185' },
  { family: 'Kreathief017', color: '#34d399' },
  { family: 'Kreathief018', color: '#fbbf24' },
  { family: 'Kreathief019', color: '#818cf8' },
  { family: 'Kreathief020', color: '#f472b6' },
  { family: 'Kreathief021', color: '#38bdf8' },
  { family: 'Kreathief022', color: '#a3e635' },
  { family: 'Kreathief023', color: '#fb923c' },
  { family: 'Kreathief024', color: '#e879f9' },
  { family: 'Kreathief025', color: '#2dd4bf' },
  { family: 'Kreathief026', color: '#facc15' },
  { family: 'Kreathief027', color: '#c084fc' },
  { family: 'Kreathief028', color: '#22d3ee' },
  { family: 'Kreathief029', color: '#fb7185' },
  { family: 'Kreathief030', color: '#34d399' },
  { family: 'Kreathief031', color: '#fbbf24' },
  { family: 'Kreathief032', color: '#818cf8' },
  { family: 'Kreathief033', color: '#f472b6' },
  { family: 'Kreathief034', color: '#e6ff00' },
];

interface ScrollBoldCharProps {
  char: string;
  progress: MotionValue<number>;
  range: [number, number];
}

const ScrollBoldChar: React.FC<ScrollBoldCharProps> = ({ char, progress, range }) => {
  const fontWeight = useTransform(progress, range, [300, 900]);
  const color = useTransform(progress, range, ['#52525b', '#ffffff']);

  return (
    <motion.span style={{ fontWeight, color }} className="inline-block">
      {char}
    </motion.span>
  );
};

interface ScrollBoldLineProps {
  text: string;
  progress: MotionValue<number>;
  start: number;
  end: number;
}

const ScrollBoldLine: React.FC<ScrollBoldLineProps> = ({ text, progress, start, end }) => {
  const words = text.split(' ');
  const totalChars = text.length;
  let runningIndex = 0;

  return (
    <span className="block">
      {words.map((word, wordIdx) => {
        const wordStartIndex = runningIndex;
        runningIndex += word.length + 1;
        return (
          <React.Fragment key={`${word}-${wordIdx}`}>
            <span className="inline-block whitespace-nowrap">
              {word.split('').map((char, charIdx) => {
                const idx = wordStartIndex + charIdx;
                const charStart = start + (idx / Math.max(1, totalChars)) * (end - start);
                const charEnd = Math.min(end, charStart + (end - start) * 0.25);
                return (
                  <ScrollBoldChar
                    key={`${wordIdx}-${charIdx}`}
                    char={char}
                    progress={progress}
                    range={[charStart, charEnd]}
                  />
                );
              })}
            </span>
            {wordIdx < words.length - 1 ? ' ' : null}
          </React.Fragment>
        );
      })}
    </span>
  );
};

interface StudioAsset {
  id: string;
  title: string;
  category: string;
  content: React.ReactNode;
}

const ROW_1_STUDIO_ASSETS: StudioAsset[] = [
  {
    id: 'ball-chrome',
    title: 'Chrome Mercury Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r1_ball1" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="25%" stopColor="#e2e8f0" />
            <stop offset="55%" stopColor="#64748b" />
            <stop offset="85%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#020617" />
          </radialGradient>
          <linearGradient id="r1_rim1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r1_ball1)" />
        <circle cx="24" cy="24" r="18" stroke="url(#r1_rim1)" strokeWidth="1" />
        <ellipse cx="18" cy="16" rx="6" ry="3.5" fill="#ffffff" fillOpacity="0.75" transform="rotate(-25 18 16)" />
      </svg>
    ),
  },
  {
    id: 'y2k-star-4pt',
    title: 'Chrome Flare Star',
    category: 'Y2K Star',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <linearGradient id="r1_y2k_star" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#c084fc" />
            <stop offset="70%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        <path
          d="M24 4 C24 16, 26 22, 44 24 C26 26, 24 32, 24 44 C24 32, 22 26, 4 24 C22 22, 24 16, 24 4 Z"
          fill="url(#r1_y2k_star)"
          stroke="#ffffff"
          strokeWidth="0.8"
        />
        <circle cx="24" cy="24" r="2.5" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'ball-liquid-gold',
    title: 'Liquid Gold Orb',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r1_gold_ball" cx="30%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="25%" stopColor="#f59e0b" />
            <stop offset="60%" stopColor="#b45309" />
            <stop offset="90%" stopColor="#451a03" />
            <stop offset="100%" stopColor="#1c0a00" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r1_gold_ball)" />
        <circle cx="24" cy="24" r="18" stroke="#fef08a" strokeWidth="0.8" strokeOpacity="0.6" />
        <ellipse cx="17" cy="15" rx="5.5" ry="3" fill="#ffffff" fillOpacity="0.85" transform="rotate(-30 17 15)" />
      </svg>
    ),
  },
  {
    id: 'y2k-acid-cross',
    title: 'Cyber Cross Badge',
    category: 'Y2K Acid',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <path d="M20 6 H28 V18 H40 V26 H28 V38 H20 V26 H8 V18 H20 Z" fill="#181824" stroke="#a855f7" strokeWidth="2" />
        <path d="M22 10 H26 V20 H36 V24 H26 V34 H22 V24 H12 V20 H22 Z" fill="#e6ff00" />
        <circle cx="24" cy="22" r="2" fill="#000000" />
      </svg>
    ),
  },
  {
    id: 'ball-emerald-glass',
    title: 'Emerald Refraction Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r1_emerald_ball" cx="32%" cy="26%" r="70%">
            <stop offset="0%" stopColor="#a7f3d0" />
            <stop offset="30%" stopColor="#10b981" />
            <stop offset="65%" stopColor="#047857" />
            <stop offset="90%" stopColor="#064e3b" />
            <stop offset="100%" stopColor="#022c22" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r1_emerald_ball)" />
        <ellipse cx="18" cy="16" rx="5" ry="2.8" fill="#ffffff" fillOpacity="0.8" transform="rotate(-20 18 16)" />
        <path d="M12 32 C16 38, 30 38, 35 30" stroke="#34d399" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
      </svg>
    ),
  },
  {
    id: 'y2k-chrome-ring',
    title: 'Planetary Torus',
    category: 'Y2K Torus',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <linearGradient id="r1_ring_grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#ec4899" />
            <stop offset="100%" stopColor="#facc15" />
          </linearGradient>
        </defs>
        <ellipse
          cx="24"
          cy="24"
          rx="19"
          ry="8"
          stroke="url(#r1_ring_grad)"
          strokeWidth="3"
          transform="rotate(-25 24 24)"
        />
        <circle cx="24" cy="24" r="7" fill="#0f172a" stroke="#ffffff" strokeWidth="1" />
      </svg>
    ),
  },
  {
    id: 'ball-amethyst',
    title: 'Amethyst Crystal Orb',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r1_amethyst_ball" cx="30%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#f3e8ff" />
            <stop offset="28%" stopColor="#c084fc" />
            <stop offset="60%" stopColor="#7e22ce" />
            <stop offset="88%" stopColor="#3b0764" />
            <stop offset="100%" stopColor="#1e0038" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r1_amethyst_ball)" />
        <ellipse cx="17" cy="15" rx="5.5" ry="3.2" fill="#ffffff" fillOpacity="0.8" transform="rotate(-25 17 15)" />
      </svg>
    ),
  },
  {
    id: 'asset-club-3d',
    title: '3D Chrome Club',
    category: '3D Asset',
    content: (
      <img
        src="/images/downloads/club.png"
        alt="3D Chrome Club"
        className="w-full h-full object-contain p-1.5"
        loading="lazy"
      />
    ),
  },
  {
    id: 'ball-iridescent-pearl',
    title: 'Iridescent Pearl Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r1_pearl_ball" cx="35%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="25%" stopColor="#fed7aa" />
            <stop offset="55%" stopColor="#f472b6" />
            <stop offset="78%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#312e81" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r1_pearl_ball)" />
        <ellipse cx="18" cy="15" rx="5" ry="2.8" fill="#ffffff" fillOpacity="0.9" transform="rotate(-30 18 15)" />
      </svg>
    ),
  },
  {
    id: 'asset-spray-paint',
    title: '3D Spray Paint Can',
    category: '3D Asset',
    content: (
      <img
        src="/images/downloads/spray_paint_bottles.webp"
        alt="3D Spray Paint Can"
        className="w-full h-full object-contain p-1.5"
        loading="lazy"
      />
    ),
  },
  {
    id: 'ball-obsidian-rim',
    title: 'Obsidian Violet Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r1_obsidian_ball" cx="30%" cy="26%" r="70%">
            <stop offset="0%" stopColor="#71717a" />
            <stop offset="22%" stopColor="#27272a" />
            <stop offset="60%" stopColor="#09090b" />
            <stop offset="100%" stopColor="#000000" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r1_obsidian_ball)" />
        <circle cx="24" cy="24" r="18" stroke="#a855f7" strokeWidth="1.2" strokeOpacity="0.75" />
        <ellipse cx="18" cy="15" rx="4.5" ry="2.4" fill="#ffffff" fillOpacity="0.65" transform="rotate(-25 18 15)" />
      </svg>
    ),
  },
  {
    id: 'y2k-liquid-blob',
    title: 'Molten Chrome Blob',
    category: 'Y2K Chrome',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <linearGradient id="r1_blob_grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="35%" stopColor="#94a3b8" />
            <stop offset="70%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        <path
          d="M22 8 C33 7, 41 15, 39 25 C37 35, 30 41, 20 40 C10 39, 6 31, 8 20 C10 10, 14 9, 22 8 Z"
          fill="url(#r1_blob_grad)"
          stroke="#ffffff"
          strokeWidth="0.8"
        />
        <circle cx="18" cy="16" r="3" fill="#ffffff" fillOpacity="0.8" />
      </svg>
    ),
  },
  {
    id: 'ball-ruby-glow',
    title: 'Luminous Ruby Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r1_ruby_ball" cx="30%" cy="26%" r="68%">
            <stop offset="0%" stopColor="#fecdd3" />
            <stop offset="25%" stopColor="#f43f5e" />
            <stop offset="60%" stopColor="#be123c" />
            <stop offset="90%" stopColor="#4c0519" />
            <stop offset="100%" stopColor="#1f0209" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r1_ruby_ball)" />
        <ellipse cx="17" cy="15" rx="5" ry="2.7" fill="#ffffff" fillOpacity="0.85" transform="rotate(-25 17 15)" />
      </svg>
    ),
  },
  {
    id: 'asset-barrel-3d',
    title: '3D Industrial Barrel',
    category: '3D Prop',
    content: (
      <img
        src="/images/downloads/barrel_01.webp"
        alt="3D Industrial Barrel"
        className="w-full h-full object-contain p-1.5"
        loading="lazy"
      />
    ),
  },
  {
    id: 'ball-plasma-cyan',
    title: 'Electric Cyan Plasma',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r1_cyan_ball" cx="32%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#cffafe" />
            <stop offset="28%" stopColor="#22d3ee" />
            <stop offset="60%" stopColor="#0891b2" />
            <stop offset="90%" stopColor="#164e63" />
            <stop offset="100%" stopColor="#082f49" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r1_cyan_ball)" />
        <circle cx="24" cy="24" r="18" stroke="#67e8f9" strokeWidth="0.8" />
        <ellipse cx="18" cy="15" rx="5.2" ry="2.9" fill="#ffffff" fillOpacity="0.85" transform="rotate(-25 18 15)" />
      </svg>
    ),
  },
  {
    id: 'y2k-sparkle-8pt',
    title: '8-Point Chrome Sparkle',
    category: 'Y2K Flare',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <path
          d="M24 6 L26 19 L39 21 L28 26 L32 39 L22 30 L13 37 L17 25 L7 20 L20 18 Z"
          fill="#38bdf8"
          stroke="#ffffff"
          strokeWidth="1"
        />
        <circle cx="24" cy="24" r="2.5" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'ball-carbon-matte',
    title: 'Matte Carbon Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r1_carbon_ball" cx="28%" cy="26%" r="72%">
            <stop offset="0%" stopColor="#52525b" />
            <stop offset="40%" stopColor="#27272a" />
            <stop offset="75%" stopColor="#18181b" />
            <stop offset="100%" stopColor="#09090b" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r1_carbon_ball)" />
        <circle cx="24" cy="24" r="18" stroke="#3f3f46" strokeWidth="1" />
        <ellipse cx="17" cy="15" rx="4.5" ry="2.2" fill="#a1a1aa" fillOpacity="0.5" transform="rotate(-25 17 15)" />
      </svg>
    ),
  },
  {
    id: 'asset-duck-3d',
    title: '3D Rubber Duck',
    category: '3D Asset',
    content: (
      <img
        src="/images/downloads/rubber_duck_toy.webp"
        alt="3D Rubber Duck Toy"
        className="w-full h-full object-contain p-1.5"
        loading="lazy"
      />
    ),
  },
  {
    id: 'asset-bgremover',
    title: 'Precision Cutout Asset',
    category: 'AI Asset',
    content: (
      <img
        src="/images/downloads/bgremover_tool.webp"
        alt="Precision Cutout Asset"
        className="w-full h-full object-contain p-1.5"
        loading="lazy"
      />
    ),
  },
  {
    id: 'unsplash-cyber-neon',
    title: 'Cyberpunk Neon Street',
    category: 'Unsplash',
    content: (
      <img
        src="https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=128&auto=format&fit=crop&q=80"
        alt="Cyberpunk neon lighting"
        className="w-full h-full object-cover"
        loading="lazy"
      />
    ),
  },
];

const ROW_2_STUDIO_ASSETS: StudioAsset[] = [
  {
    id: 'y2k-tribal-crest',
    title: 'Tribal Cyber Crest',
    category: 'Y2K Crest',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <path
          d="M24 6 C28 14, 38 18, 42 24 C36 28, 30 36, 24 42 C18 36, 12 28, 6 24 C10 18, 20 14, 24 6 Z"
          fill="#1e1b4b"
          stroke="#c084fc"
          strokeWidth="1.5"
        />
        <circle cx="24" cy="24" r="4" fill="#a855f7" />
        <circle cx="24" cy="24" r="2" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'ball-silver-mirror',
    title: 'Silver Mirror Ball',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r2_silver_ball" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="35%" stopColor="#cbd5e1" />
            <stop offset="70%" stopColor="#475569" />
            <stop offset="95%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#020617" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r2_silver_ball)" />
        <circle cx="24" cy="24" r="18" stroke="#f1f5f9" strokeWidth="0.8" />
        <ellipse cx="18" cy="16" rx="6" ry="3.2" fill="#ffffff" fillOpacity="0.8" transform="rotate(-25 18 16)" />
      </svg>
    ),
  },
  {
    id: 'asset-club-cyan',
    title: '3D Cyan Club',
    category: '3D Asset',
    content: (
      <img
        src="/images/downloads/club_1.png"
        alt="3D Cyan Club"
        className="w-full h-full object-contain p-1.5"
        loading="lazy"
      />
    ),
  },
  {
    id: 'ball-plasma-magenta',
    title: 'Radiant Magenta Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r2_magenta_ball" cx="30%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#fdf4ff" />
            <stop offset="25%" stopColor="#f472b6" />
            <stop offset="60%" stopColor="#db2777" />
            <stop offset="90%" stopColor="#831843" />
            <stop offset="100%" stopColor="#500724" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r2_magenta_ball)" />
        <ellipse cx="17" cy="15" rx="5" ry="2.7" fill="#ffffff" fillOpacity="0.85" transform="rotate(-25 17 15)" />
      </svg>
    ),
  },
  {
    id: 'y2k-twin-orbit',
    title: 'Twin Ring Orbit Star',
    category: 'Y2K Emblem',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <ellipse cx="24" cy="24" rx="19" ry="6" stroke="#22d3ee" strokeWidth="1.2" transform="rotate(30 24 24)" />
        <ellipse cx="24" cy="24" rx="19" ry="6" stroke="#f472b6" strokeWidth="1.2" transform="rotate(-30 24 24)" />
        <circle cx="24" cy="24" r="5" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'ball-frosted-glass',
    title: 'Frosted Translucent Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r2_frost_ball" cx="36%" cy="32%" r="64%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="35%" stopColor="#e0e7ff" stopOpacity="0.7" />
            <stop offset="70%" stopColor="#6366f1" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0.8" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r2_frost_ball)" />
        <circle cx="24" cy="24" r="18" stroke="#ffffff" strokeWidth="1" strokeOpacity="0.6" />
        <ellipse cx="18" cy="16" rx="5.5" ry="3" fill="#ffffff" fillOpacity="0.75" transform="rotate(-25 18 16)" />
      </svg>
    ),
  },
  {
    id: 'asset-hatchet-3d',
    title: '3D Steel Hatchet',
    category: '3D Prop',
    content: (
      <img
        src="/images/downloads/hatchet.webp"
        alt="3D Steel Hatchet"
        className="w-full h-full object-contain p-1.5"
        loading="lazy"
      />
    ),
  },
  {
    id: 'ball-bronze-metallic',
    title: 'Anodized Bronze Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r2_bronze_ball" cx="32%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#fed7aa" />
            <stop offset="28%" stopColor="#d97706" />
            <stop offset="62%" stopColor="#92400e" />
            <stop offset="90%" stopColor="#451a03" />
            <stop offset="100%" stopColor="#1c0701" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r2_bronze_ball)" />
        <ellipse cx="18" cy="15" rx="5" ry="2.7" fill="#ffffff" fillOpacity="0.8" transform="rotate(-25 18 15)" />
      </svg>
    ),
  },
  {
    id: 'y2k-brutal-spike',
    title: '4-Spike Chrome Compass',
    category: 'Y2K Spike',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <polygon
          points="24,4 27,21 44,24 27,27 24,44 21,27 4,24 21,21"
          fill="#e2e8f0"
          stroke="#38bdf8"
          strokeWidth="1"
        />
        <circle cx="24" cy="24" r="3" fill="#0f172a" />
      </svg>
    ),
  },
  {
    id: 'ball-neon-lime',
    title: 'Acid Lime Energy Orb',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r2_lime_ball" cx="30%" cy="26%" r="68%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="28%" stopColor="#a3e635" />
            <stop offset="60%" stopColor="#65a30d" />
            <stop offset="90%" stopColor="#365314" />
            <stop offset="100%" stopColor="#142106" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r2_lime_ball)" />
        <circle cx="24" cy="24" r="18" stroke="#d9f99d" strokeWidth="0.8" />
        <ellipse cx="17" cy="15" rx="5" ry="2.7" fill="#ffffff" fillOpacity="0.85" transform="rotate(-25 17 15)" />
      </svg>
    ),
  },
  {
    id: 'asset-club-gold',
    title: '3D Molten Club',
    category: '3D Asset',
    content: (
      <img
        src="/images/downloads/club_2.png"
        alt="3D Molten Club"
        className="w-full h-full object-contain p-1.5"
        loading="lazy"
      />
    ),
  },
  {
    id: 'ball-abyss-blue',
    title: 'Deep Abyss Cobalt Orb',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r2_abyss_ball" cx="30%" cy="26%" r="70%">
            <stop offset="0%" stopColor="#bfdbfe" />
            <stop offset="28%" stopColor="#3b82f6" />
            <stop offset="62%" stopColor="#1d4ed8" />
            <stop offset="90%" stopColor="#172554" />
            <stop offset="100%" stopColor="#080e22" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r2_abyss_ball)" />
        <ellipse cx="17" cy="15" rx="5" ry="2.7" fill="#ffffff" fillOpacity="0.85" transform="rotate(-25 17 15)" />
      </svg>
    ),
  },
  {
    id: 'y2k-chrome-flower',
    title: 'Metallic Cyber Flower',
    category: 'Y2K Flower',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <circle cx="24" cy="14" r="6" fill="#64748b" opacity="0.7" />
        <circle cx="33" cy="19" r="6" fill="#64748b" opacity="0.7" />
        <circle cx="33" cy="29" r="6" fill="#64748b" opacity="0.7" />
        <circle cx="24" cy="34" r="6" fill="#64748b" opacity="0.7" />
        <circle cx="15" cy="29" r="6" fill="#64748b" opacity="0.7" />
        <circle cx="15" cy="19" r="6" fill="#64748b" opacity="0.7" />
        <circle cx="24" cy="24" r="5" fill="#ffffff" stroke="#38bdf8" strokeWidth="1" />
      </svg>
    ),
  },
  {
    id: 'ball-prism-dispersion',
    title: 'Chromatic Prism Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r2_prism_ball" cx="32%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="25%" stopColor="#a5f3fc" />
            <stop offset="50%" stopColor="#c4b5fd" />
            <stop offset="75%" stopColor="#fbcfe8" />
            <stop offset="100%" stopColor="#312e81" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r2_prism_ball)" />
        <ellipse cx="18" cy="15" rx="5" ry="2.8" fill="#ffffff" fillOpacity="0.9" transform="rotate(-30 18 15)" />
      </svg>
    ),
  },
  {
    id: 'asset-swapper',
    title: 'Generative Swap Asset',
    category: 'AI Asset',
    content: (
      <img
        src="/images/downloads/swapper_tool.webp"
        alt="Generative Swap Asset"
        className="w-full h-full object-contain p-1.5"
        loading="lazy"
      />
    ),
  },
  {
    id: 'ball-sunset-gold',
    title: 'Sunset Metallic Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r2_sunset_ball" cx="32%" cy="26%" r="70%">
            <stop offset="0%" stopColor="#fef3c7" />
            <stop offset="26%" stopColor="#f59e0b" />
            <stop offset="58%" stopColor="#ea580c" />
            <stop offset="85%" stopColor="#991b1b" />
            <stop offset="100%" stopColor="#450a0a" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r2_sunset_ball)" />
        <ellipse cx="18" cy="15" rx="5" ry="2.7" fill="#ffffff" fillOpacity="0.85" transform="rotate(-25 18 15)" />
      </svg>
    ),
  },
  {
    id: 'y2k-glass-capsule',
    title: 'Pill Capsule Geometry',
    category: 'Y2K Capsule',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <rect x="14" y="10" width="20" height="28" rx="10" fill="#1e1e2e" stroke="#06b6d4" strokeWidth="1.5" />
        <line x1="14" y1="24" x2="34" y2="24" stroke="#ffffff" strokeWidth="1.5" />
        <circle cx="24" cy="17" r="3" fill="#22d3ee" />
        <circle cx="24" cy="31" r="3" fill="#ec4899" />
      </svg>
    ),
  },
  {
    id: 'asset-upscaler',
    title: 'Super-Resolution Asset',
    category: 'AI Asset',
    content: (
      <img
        src="/images/downloads/upscaler_tool.webp"
        alt="Super-Resolution Asset"
        className="w-full h-full object-contain p-1.5"
        loading="lazy"
      />
    ),
  },
  {
    id: 'ball-supernova-glow',
    title: 'Supernova Plasma Sphere',
    category: '3D Ball',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <defs>
          <radialGradient id="r2_supernova_ball" cx="30%" cy="26%" r="68%">
            <stop offset="0%" stopColor="#fff1f2" />
            <stop offset="22%" stopColor="#fda4af" />
            <stop offset="55%" stopColor="#e11d48" />
            <stop offset="88%" stopColor="#881337" />
            <stop offset="100%" stopColor="#4c0519" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="18" fill="url(#r2_supernova_ball)" />
        <circle cx="24" cy="24" r="18" stroke="#f43f5e" strokeWidth="1" strokeOpacity="0.8" />
        <ellipse cx="17" cy="15" rx="5" ry="2.7" fill="#ffffff" fillOpacity="0.9" transform="rotate(-25 17 15)" />
      </svg>
    ),
  },
  {
    id: 'y2k-acid-diamond',
    title: 'Chrome Faceted Diamond',
    category: 'Y2K Diamond',
    content: (
      <svg viewBox="0 0 48 48" className="w-9 h-9" fill="none">
        <polygon points="24,6 40,24 24,42 8,24" fill="#0f172a" stroke="#a855f7" strokeWidth="1.8" />
        <polygon points="24,12 34,24 24,36 14,24" fill="#2dd4bf" stroke="#ffffff" strokeWidth="1" />
        <circle cx="24" cy="24" r="2.5" fill="#ffffff" />
      </svg>
    ),
  },
];

export const Features: React.FC = () => {
  const [activeFontIndex, setActiveFontIndex] = useState(0);
  const [isMultiModelVideoLoaded, setIsMultiModelVideoLoaded] = useState(false);
  const [isMagicEraseVideoLoaded, setIsMagicEraseVideoLoaded] = useState(false);
  const [isCutoutVideoLoaded, setIsCutoutVideoLoaded] = useState(false);
  const [isOutpaintVideoLoaded, setIsOutpaintVideoLoaded] = useState(false);
  const [isCollabVideoLoaded, setIsCollabVideoLoaded] = useState(false);
  const headingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof document !== 'undefined' && document.fonts?.load) {
      KREATHIEF_SHOWCASE_FONTS.forEach((f) => {
        document.fonts.load(`36px "${f.family}"`, 'KREATHIEF').catch(() => {});
      });
    }
    const interval = setInterval(() => {
      setActiveFontIndex((prev) => (prev + 1) % KREATHIEF_SHOWCASE_FONTS.length);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const currentShowcaseFont = KREATHIEF_SHOWCASE_FONTS[activeFontIndex];
  const { scrollYProgress } = useScroll({
    target: headingRef,
    offset: ['start 85%', 'center 42%'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 24,
    restDelta: 0.001,
  });

  return (
    <section id="features" className="py-36 relative bg-[#08080d]">
      <LaserSeparator className="absolute top-0 inset-x-0" />

      <div className="max-w-[1400px] mx-auto px-6">
        {/* Section Header */}
        <div ref={headingRef} className="mb-28 text-center flex flex-col items-center">
          <h2 className="text-5xl sm:text-6xl md:text-8xl mb-6 tracking-tighter text-balance leading-[0.94]">
            <ScrollBoldLine text="Built for those who" progress={smoothProgress} start={0} end={0.5} />
            <ScrollBoldLine text="refuse creative compromise." progress={smoothProgress} start={0.4} end={1} />
          </h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.15 }}
            className="text-lg sm:text-xl text-neutral-400 max-w-3xl mx-auto font-normal leading-relaxed text-balance"
          >
            The fluidity of AI generation meets the rigorous mathematical precision of professional vector engines. Zero
            context-switching. Infinite possibilities.
          </motion.p>
        </div>

        {/* CATEGORY 1: GENERATIVE AI SUITE */}
        <div className="mb-32">
          <div className="flex items-center gap-3 mb-10">
            <span className="w-2.5 h-2.5 rounded-full bg-neutral-500 shadow-[0_0_12px_rgba(168,85,247,0.8)]" />
            <span className="text-xs font-mono uppercase tracking-[0.25em] text-neutral-400 font-bold">
              01 // Generative AI Engines
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 auto-rows-[440px]">
            {/* Bento Card 1: Multi-Model Image Synthesis */}
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="col-span-1 md:col-span-8 rounded-[36px] bg-[#0e0e16] border border-white/10 hover:border-neutral-500/30 transition-all duration-700 overflow-hidden relative group isolate"
            >
              {/* Full-bleed live Dashboard model-switching video */}
              <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden rounded-[36px]">
                <img
                  src="/images/multi-model-synthesis-poster.webp"
                  alt="Kreathief Dashboard switching between AI image models"
                  width={1280}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-1000"
                />
                <LazyAutoPlayVideo
                  webmSrc="/videos/multi-model-synthesis.webm"
                  mp4Src="/videos/multi-model-synthesis.mp4"
                  poster="/images/multi-model-synthesis-poster.webp"
                  onReady={() => setIsMultiModelVideoLoaded(true)}
                  className={`absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.02] transition-opacity duration-1000 ${
                    isMultiModelVideoLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0e0e16]/85 via-[#0e0e16]/30 to-transparent" />
              </div>

              <MouseSpotlight
                color="rgba(168, 85, 247, 0.12)"
                radius={650}
                className="relative z-10 h-full flex flex-col justify-between p-8 sm:p-12"
              >
                <div className="relative z-10 max-w-sm">
                  <h3 className="text-2xl sm:text-4xl font-black text-white tracking-tight mb-3 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                    Multi-Model Image Synthesis
                  </h3>
                  <p className="text-neutral-200 text-sm sm:text-base leading-relaxed drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)]">
                    Direct access to state-of-the-art visual models directly within an infinite canvas. Generate
                    hyper-detailed compositions with exact style adherence.
                  </p>
                </div>

                <div className="relative z-10 w-full max-w-lg bg-black/80 backdrop-blur-xl border border-white/15 rounded-2xl p-3 flex items-center gap-3 shadow-2xl">
                  <div className="w-7 h-7 rounded-lg bg-neutral-500/20 flex items-center justify-center text-neutral-300 shrink-0">
                    <Icons.Magic className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-mono text-neutral-300 truncate">
                    "cinematic arena, chiaroscuro lighting, haute couture samurai..."
                  </span>
                  <span className="ml-auto text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold shrink-0">
                    RENDERED
                  </span>
                </div>
              </MouseSpotlight>
            </motion.div>

            {/* Bento Card 2: Neural Magic Erase */}
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="col-span-1 md:col-span-4 rounded-[36px] bg-[#0e0e16] border border-white/10 hover:border-neutral-500/30 transition-all duration-700 overflow-hidden relative group isolate"
            >
              {/* Full-bleed media reaching all edges and rounded corners with no black tint */}
              <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden rounded-[36px]">
                <OptimizedPicture
                  src="/images/landing_feature_magic_erase.webp"
                  avifSrc="/images/landing_feature_magic_erase.avif"
                  alt="Neural Magic Erase"
                  width={400}
                  height={440}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-1000"
                />
                <LazyAutoPlayVideo
                  webmSrc="/videos/neural-magic-erase.webm"
                  mp4Src="/videos/neural-magic-erase.mp4"
                  poster="/images/landing_feature_magic_erase.webp"
                  onReady={() => setIsMagicEraseVideoLoaded(true)}
                  className={`absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-opacity duration-1000 ${
                    isMagicEraseVideoLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </div>

              <MouseSpotlight
                color="rgba(236, 72, 153, 0.12)"
                className="h-full flex flex-col justify-between p-8 relative z-10"
              >
                <div className="relative z-10">
                  <h3 className="text-2xl font-black text-white tracking-tight mb-2 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                    Neural Magic Erase
                  </h3>
                  <p className="text-neutral-100 text-xs sm:text-sm leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                    Brush away unwanted elements, photobombers, and artifacts. The neural network rebuilds the scene's
                    geometry effortlessly.
                  </p>
                </div>
              </MouseSpotlight>
            </motion.div>

            {/* Bento Card 3: Instant Subject Cutout */}
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="col-span-1 md:col-span-4 rounded-[36px] bg-[#0e0e16] border border-white/10 hover:border-cyan-500/40 transition-all duration-700 overflow-hidden relative group isolate"
            >
              {/* Full-bleed media covering the entire box edges and rounded corners */}
              <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden rounded-[36px]">
                {/* Fallback image that stays if internet is slow or before video loads */}
                <OptimizedPicture
                  src="/images/feature_cutout_mockup_1772615585150.webp"
                  avifSrc="/images/feature_cutout_mockup_1772615585150.avif"
                  alt="Alpha Masking & Cutout"
                  width={400}
                  height={440}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-1000"
                />

                {/* Video loaded & played lazily once near viewport */}
                <LazyAutoPlayVideo
                  webmSrc="/videos/alpha-masking-cutout.webm"
                  mp4Src="/videos/alpha-masking-cutout.mp4"
                  poster="/images/feature_cutout_mockup_1772615585150.webp"
                  onReady={() => setIsCutoutVideoLoaded(true)}
                  className={`absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-opacity duration-1000 ${
                    isCutoutVideoLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />

                {/* Subtle soft gradient at the bottom so text is readable while video pops */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent pointer-events-none" />
              </div>

              <MouseSpotlight
                color="rgba(34, 211, 238, 0.12)"
                className="h-full flex flex-col justify-end p-8 relative z-10"
              >
                <div className="relative z-10">
                  <h3 className="text-2xl font-black text-white tracking-tight mb-2 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                    Alpha Masking & Cutout
                  </h3>
                  <p className="text-neutral-200 text-xs sm:text-sm leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                    Zero-effort matting of complex organic edges, fabrics, and fine details with studio-grade alpha
                    channels.
                  </p>
                </div>
              </MouseSpotlight>
            </motion.div>

            {/* Bento Card 4: Generative Fill & Outpainting */}
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="col-span-1 md:col-span-8 rounded-[36px] bg-[#0e0e16] border border-white/10 hover:border-purple-500/40 transition-all duration-700 overflow-hidden relative group isolate"
            >
              {/* Right-side video + fallback image container */}
              <div className="absolute top-0 right-0 w-full sm:w-[60%] h-full pointer-events-none overflow-hidden rounded-r-[36px]">
                <OptimizedPicture
                  src="/images/feature_gen_fill_pro.webp"
                  avifSrc="/images/feature_gen_fill_pro.avif"
                  alt="Generative Outpainting Canvas"
                  width={700}
                  height={440}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-center filter brightness-90 group-hover:scale-105 transition-transform duration-1000"
                />
                <LazyAutoPlayVideo
                  webmSrc="/videos/outpainting-expansion.webm"
                  mp4Src="/videos/outpainting-expansion.mp4"
                  poster="/images/feature_gen_fill_pro.webp"
                  onReady={() => setIsOutpaintVideoLoaded(true)}
                  className={`absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-opacity duration-1000 ${
                    isOutpaintVideoLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0e0e16] via-[#0e0e16]/30 to-transparent pointer-events-none" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0e0e16]/50 via-transparent to-transparent pointer-events-none" />
              </div>

              <MouseSpotlight
                color="rgba(168, 85, 247, 0.12)"
                radius={650}
                className="h-full flex flex-col justify-between p-8 sm:p-12 relative z-10"
              >
                <div className="relative z-10 max-w-md">
                  <h3 className="text-2xl sm:text-4xl font-black text-white tracking-tight mb-3 drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
                    Outpainting & Canvas Expansion
                  </h3>
                  <p className="text-neutral-300 text-sm sm:text-base leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                    Expand any image beyond its original boundaries. Turn a portrait square into a cinematic 16:9 banner
                    with contextual narrative harmony.
                  </p>
                </div>
              </MouseSpotlight>
            </motion.div>
          </div>
        </div>

        {/* CATEGORY 2: VECTOR & STUDIO TOOLS */}
        <div className="mb-32">
          <div className="flex items-center gap-3 mb-10">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.8)]" />
            <span className="text-xs font-mono uppercase tracking-[0.25em] text-cyan-400 font-bold">
              02 // Mathematical Vector Engine
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 auto-rows-[440px]">
            {/* Vector & Raster Unified Canvas */}
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="col-span-1 md:col-span-8 rounded-[36px] bg-[#0e0e16] border border-white/10 hover:border-cyan-500/40 transition-all duration-700 overflow-hidden relative group isolate"
            >
              {/* Full-bleed background video covering the entire box, all edges, and rounded corners */}
              <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden rounded-[36px]">
                <OptimizedPicture
                  src="/images/poster_subpixel_bezier.webp"
                  avifSrc="/images/poster_subpixel_bezier.avif"
                  alt="Sub-Pixel Bezier Vector Engine"
                  width={900}
                  height={440}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <LazyAutoPlayVideo
                  webmSrc="/videos/subpixel-bezier.webm"
                  mp4Src="/videos/subpixel-bezier.mp4"
                  poster="/images/poster_subpixel_bezier.webp"
                  className="relative w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-1000"
                />
                {/* Barest minimum scrim so the video pops at maximum brightness */}
                <div className="absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-transparent pointer-events-none" />
              </div>

              <MouseSpotlight
                color="rgba(34, 211, 238, 0.15)"
                radius={650}
                className="h-full flex flex-col justify-between p-8 sm:p-12 relative z-10"
              >
                <div className="relative z-10 max-w-md">
                  <h3 className="text-2xl sm:text-4xl font-black text-white tracking-tight mb-3 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                    Sub-Pixel Bézier Precision
                  </h3>
                  <p className="text-neutral-200 text-sm sm:text-base leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                    Full pen tool, Boolean operations, non-destructive path modifiers, and infinite zoom capability
                    alongside photorealistic raster rendering.
                  </p>
                </div>
              </MouseSpotlight>
            </motion.div>

            {/* Smart Typography */}
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="col-span-1 md:col-span-4 rounded-[36px] bg-[#0e0e16] border border-white/10 hover:border-indigo-500/30 transition-all duration-700 overflow-hidden relative group"
            >
              <MouseSpotlight color="rgba(99, 102, 241, 0.12)" className="h-full flex flex-col justify-between p-8">
                <div>
                  <h3 className="text-2xl font-black text-white tracking-tight mb-3">Type-on-Path & Variable Fonts</h3>
                  <p className="text-neutral-400 text-sm leading-relaxed mb-6">
                    Connect curves to typography, convert text into editable vectors in one shortcut, and fine-tune
                    ligatures.
                  </p>
                </div>

                <div
                  style={{
                    fontFamily: `'${currentShowcaseFont.family}', sans-serif`,
                    color: currentShowcaseFont.color,
                    textShadow: `0 0 24px ${currentShowcaseFont.color}40`,
                  }}
                  className="w-full pt-3 mt-2 translate-y-[2px] text-center text-[36px] sm:text-[42px] tracking-tight select-none transition-colors duration-300 min-h-[80px] flex items-center justify-center relative"
                >
                  KREATHIEF
                  {/* Pre-render all 19 Kreathief fonts in the DOM so every font is downloaded & rasterized ahead of cycling */}
                  <div
                    aria-hidden="true"
                    className="sr-only pointer-events-none select-none opacity-0 h-0 overflow-hidden"
                  >
                    {KREATHIEF_SHOWCASE_FONTS.map((f) => (
                      <span key={f.family} style={{ fontFamily: `'${f.family}'` }}>
                        KREATHIEF
                      </span>
                    ))}
                  </div>
                </div>
              </MouseSpotlight>
            </motion.div>

            {/* Brand Kits */}
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="col-span-1 md:col-span-4 rounded-[36px] bg-[#0e0e16] border border-white/10 hover:border-neutral-500/30 transition-all duration-700 overflow-hidden relative group"
            >
              <MouseSpotlight color="rgba(236, 72, 153, 0.12)" className="h-full flex flex-col justify-between p-8">
                <div>
                  <h3 className="text-2xl font-black text-white tracking-tight mb-3">Live Brand Kits</h3>
                  <p className="text-neutral-400 text-sm leading-relaxed">
                    Lock hex codes, logo safe zones, and typography scales across every campaign. Auto-enforce brand
                    consistency with one click.
                  </p>
                </div>

                <div className="flex gap-2 my-4">
                  {['#7c3aed', '#ec4899', '#06b6d4', '#10b981'].map((c, i) => (
                    <div
                      key={i}
                      className="flex-1 h-12 rounded-xl border border-white/15"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </MouseSpotlight>
            </motion.div>

            {/* Real-time Multiplayer */}
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="col-span-1 md:col-span-8 rounded-[36px] bg-[#0e0e16] border border-white/10 hover:border-emerald-500/40 transition-all duration-700 overflow-hidden relative group isolate"
            >
              {/* Ambient atmospheric lighting behind shrunk video */}
              <div className="absolute -right-12 top-1/2 -translate-y-1/2 w-80 h-80 bg-emerald-500/10 rounded-full blur-[90px] pointer-events-none" />

              {/* Shrunk right-side media container */}
              <div className="absolute top-0 right-0 w-full sm:w-[56%] h-full pointer-events-none overflow-hidden rounded-r-[36px]">
                {/* Fallback image that stays if internet is slow or before video loads */}
                <OptimizedPicture
                  src="/images/feature_collab_pro.webp"
                  avifSrc="/images/feature_collab_pro.avif"
                  alt="Multiplayer Collaboration Live"
                  width={700}
                  height={440}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-1000"
                />

                {/* Video loaded & played lazily once near viewport */}
                <LazyAutoPlayVideo
                  webmSrc="/videos/multiplayer-collab.webm"
                  mp4Src="/videos/multiplayer-collab.mp4?v=2"
                  poster="/images/feature_collab_pro.webp"
                  onReady={() => setIsCollabVideoLoaded(true)}
                  className={`absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-opacity duration-1000 ${
                    isCollabVideoLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />

                {/* Light subtle tint so the video is crisp and pops while smoothly blending into the card */}
                <div className="absolute inset-0 bg-gradient-to-r from-[#0e0e16] via-[#0e0e16]/25 to-transparent pointer-events-none" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0e0e16]/40 via-transparent to-transparent pointer-events-none" />
              </div>

              <MouseSpotlight
                color="rgba(16, 185, 129, 0.15)"
                radius={650}
                className="h-full flex flex-col justify-between p-8 sm:p-12 relative z-10"
              >
                <div className="relative z-10 max-w-md">
                  <h3 className="text-2xl sm:text-4xl font-black text-white tracking-tight mb-3 drop-shadow-[0_4px_16px_rgba(0,0,0,1)]">
                    Multiplayer Without Conflict
                  </h3>
                  <p className="text-neutral-200 text-sm sm:text-base leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                    Work live with 50+ designers on the exact same artboard. Live cursor paths, instant layer locks, and
                    millisecond sync without version mess.
                  </p>
                </div>

                <div className="relative z-10 flex items-center gap-3">
                  <div className="flex -space-x-2">
                    <img
                      src="/images/avatar_1_1772614969136.webp"
                      alt="Collaborator 1"
                      width="32"
                      height="32"
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-8 rounded-full border-2 border-black object-cover shadow-md"
                    />
                    <img
                      src="/images/avatar_2_1772614992003.webp"
                      alt="Collaborator 2"
                      width="32"
                      height="32"
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-8 rounded-full border-2 border-black object-cover shadow-md"
                    />
                    <img
                      src="/images/avatar_3_1772615019487.webp"
                      alt="Collaborator 3"
                      width="32"
                      height="32"
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-8 rounded-full border-2 border-black object-cover shadow-md"
                    />
                  </div>
                  <span className="text-xs font-mono text-emerald-400 font-bold drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                    3 Teammates Active Right Now
                  </span>
                </div>
              </MouseSpotlight>
            </motion.div>
          </div>
        </div>

        {/* CATEGORY 3: ASSETS & ECOSYSTEM */}
        <div>
          <div className="flex items-center gap-3 mb-10">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.8)]" />
            <span className="text-xs font-mono uppercase tracking-[0.25em] text-amber-400 font-bold">
              03 // Resource Vault & Production Pipeline
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="rounded-[32px] bg-[#0e0e16] border border-white/10 hover:border-amber-500/30 transition-all duration-700 p-8 flex flex-col justify-between group overflow-hidden relative"
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-300">
                <Icons.Grid className="w-6 h-6" />
              </div>
              <div className="my-auto py-2">
                <h4 className="text-2xl font-black text-white tracking-tight mb-2">11M+ Studio Assets</h4>
                <p className="text-neutral-400 text-sm leading-relaxed mb-4">
                  Direct royalty-free access to 3D icons, vector motifs, video loops, and Unsplash library built-in.
                </p>

                {/* The 2 Infinite Moving Grid Tracks (Right-to-Left and Left-to-Right) */}
                <div className="relative overflow-hidden rounded-xl py-1 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
                  {/* Track 1: Moving Right to Left */}
                  <div className="flex overflow-hidden py-1">
                    <motion.div
                      animate={{ x: ['0%', '-50%'] }}
                      transition={{ repeat: Infinity, ease: 'linear', duration: 34 }}
                      className="flex gap-2.5 shrink-0"
                    >
                      {ROW_1_STUDIO_ASSETS.concat(ROW_1_STUDIO_ASSETS).map((asset, idx) => (
                        <div
                          key={`row1-${asset.id}-${idx}`}
                          title={`${asset.title} (${asset.category})`}
                          className="w-11 h-11 rounded-xl bg-[#12121d]/90 border border-white/10 hover:border-amber-400/60 flex items-center justify-center shadow-md transition-transform hover:scale-110 shrink-0 overflow-hidden relative"
                        >
                          {asset.content}
                        </div>
                      ))}
                    </motion.div>
                  </div>

                  {/* Track 2: Moving Opposite (Left to Right) */}
                  <div className="flex overflow-hidden py-1">
                    <motion.div
                      animate={{ x: ['-50%', '0%'] }}
                      transition={{ repeat: Infinity, ease: 'linear', duration: 38 }}
                      className="flex gap-2.5 shrink-0"
                    >
                      {ROW_2_STUDIO_ASSETS.concat(ROW_2_STUDIO_ASSETS).map((asset, idx) => (
                        <div
                          key={`row2-${asset.id}-${idx}`}
                          title={`${asset.title} (${asset.category})`}
                          className="w-11 h-11 rounded-xl bg-[#12121d]/90 border border-white/10 hover:border-purple-400/60 flex items-center justify-center shadow-md transition-transform hover:scale-110 shrink-0 overflow-hidden relative"
                        >
                          {asset.content}
                        </div>
                      ))}
                    </motion.div>
                  </div>
                </div>
              </div>
              <div className="text-xs font-mono text-amber-400/90 font-bold uppercase tracking-wider">
                Commercial License Included
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="rounded-[32px] bg-[#0e0e16] border border-white/10 hover:border-neutral-500/30 transition-all duration-700 overflow-hidden flex flex-col justify-between group"
            >
              <div className="w-full h-44 relative overflow-hidden border-b border-white/10">
                <img
                  src="/images/landing_cmyk_proofing.webp?v=2"
                  alt="True CMYK Proofing with 300 DPI PDF/X-1a export"
                  width={1200}
                  height={675}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                />
              </div>
              <div className="p-8 flex flex-col justify-between flex-1 gap-5">
                <div className="w-11 h-11 rounded-2xl bg-neutral-500/10 border border-neutral-500/20 flex items-center justify-center text-neutral-300">
                  <Icons.Filter className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-2xl font-black text-white tracking-tight mb-2">True CMYK Proofing</h4>
                  <p className="text-neutral-400 text-sm leading-relaxed">
                    Live color-space emulation with 300 DPI PDF/X-1a exports. What you see on screen is what prints.
                  </p>
                </div>
                <div className="text-xs font-mono text-neutral-400/90 font-bold uppercase tracking-wider">
                  ISO 12647 Calibrated
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="rounded-[32px] bg-[#0e0e16] border border-white/10 hover:border-indigo-500/30 transition-all duration-700 overflow-hidden flex flex-col justify-between group"
            >
              <div className="w-full h-44 relative overflow-hidden border-b border-white/10">
                <img
                  src="/images/landing_photoshop_abr_psd.webp?v=2"
                  alt="Photoshop .ABR brush libraries and layered .PSD import"
                  width={1200}
                  height={675}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                />
              </div>
              <div className="p-8 flex flex-col justify-between flex-1 gap-5">
                <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-neutral-300">
                  <Icons.Brush className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-2xl font-black text-white tracking-tight mb-2">Photoshop .ABR & PSD</h4>
                  <p className="text-neutral-400 text-sm leading-relaxed">
                    Drag and drop your existing Photoshop brush libraries and layered PSD files without converting
                    anything.
                  </p>
                </div>
                <div className="text-xs font-mono text-indigo-400/90 font-bold uppercase tracking-wider">
                  100% Layer Fidelity
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};
