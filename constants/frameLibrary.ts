export type FrameSubcategory = 'retro' | 'letters' | 'numbers' | 'trending';

export interface FramePreset {
  id: string;
  name: string;
  subcategory: FrameSubcategory;
  pathData: string;
  viewBox: string;
  keywords: string[];
  aspectWidth?: number;
  aspectHeight?: number;
}

export const FRAME_LIBRARY: FramePreset[] = [
  // --- RETRO & ORNATE FRAMES ---
  {
    id: 'frame-retro-oval',
    name: 'Baroque Oval Frame',
    subcategory: 'retro',
    pathData:
      'M 50,4 C 60,2 68,6 75,13 C 83,20 89,33 90,50 C 89,67 83,80 75,87 C 68,94 60,98 50,96 C 40,98 32,94 25,87 C 17,80 11,67 10,50 C 11,33 17,20 25,13 C 32,6 40,2 50,4 Z',
    viewBox: '0 0 100 100',
    keywords: ['retro', 'oval', 'mirror', 'vintage', 'baroque', 'frame'],
    aspectWidth: 260,
    aspectHeight: 340,
  },
  {
    id: 'frame-retro-arch',
    name: 'Arch Window Frame',
    subcategory: 'retro',
    pathData: 'M 10,98 V 48 A 40,40 0 0,1 90,48 V 98 Z',
    viewBox: '0 0 100 100',
    keywords: ['arch', 'window', 'retro', 'editorial', 'frame'],
    aspectWidth: 260,
    aspectHeight: 340,
  },
  {
    id: 'frame-retro-scalloped',
    name: 'Scalloped Crest Frame',
    subcategory: 'retro',
    pathData:
      'M 50,2 C 58,2 63,8 70,8 C 77,8 82,14 86,20 C 90,26 94,32 94,40 C 98,46 98,54 94,60 C 94,68 90,74 86,80 C 82,86 77,92 70,92 C 63,92 58,98 50,98 C 42,98 37,92 30,92 C 23,92 18,86 14,80 C 10,74 6,68 6,60 C 2,54 2,46 6,40 C 6,32 10,26 14,20 C 18,14 23,8 30,8 C 37,8 42,2 50,2 Z',
    viewBox: '0 0 100 100',
    keywords: ['scalloped', 'vintage', 'retro', 'crest', 'ornate', 'frame'],
    aspectWidth: 280,
    aspectHeight: 280,
  },
  {
    id: 'frame-retro-ticket',
    name: 'Vintage Ticket Frame',
    subcategory: 'retro',
    pathData: 'M 8,16 H 92 V 38 A 12,12 0 0,0 92,62 V 84 H 8 V 62 A 12,12 0 0,0 8,38 Z',
    viewBox: '0 0 100 100',
    keywords: ['ticket', 'retro', 'cinema', 'stub', 'vintage', 'frame'],
    aspectWidth: 340,
    aspectHeight: 220,
  },
  {
    id: 'frame-retro-filigree-rect',
    name: 'Ornate Mirror Frame',
    subcategory: 'retro',
    pathData:
      'M 20,6 Q 50,0 80,6 Q 94,10 94,24 Q 100,50 94,76 Q 94,90 80,94 Q 50,100 20,94 Q 6,90 6,76 Q 0,50 6,24 Q 6,10 20,6 Z',
    viewBox: '0 0 100 100',
    keywords: ['ornate', 'mirror', 'retro', 'antique', 'frame'],
    aspectWidth: 280,
    aspectHeight: 320,
  },
  {
    id: 'frame-retro-polaroid',
    name: 'Polaroid Window Frame',
    subcategory: 'retro',
    pathData: 'M 8,8 H 92 V 78 H 8 Z',
    viewBox: '0 0 100 100',
    keywords: ['polaroid', 'photo', 'retro', 'instant', 'frame'],
    aspectWidth: 280,
    aspectHeight: 320,
  },

  // --- TRENDING ORGANIC & MODERN FRAMES ---
  {
    id: 'frame-trending-cloud',
    name: 'Cloud Frame',
    subcategory: 'trending',
    pathData: 'M 25,82 H 76 A 18,18 0 0,0 78,46 A 24,24 0 0,0 32,38 A 20,20 0 0,0 25,82 Z',
    viewBox: '0 0 100 100',
    keywords: ['cloud', 'trending', 'soft', 'sky', 'frame'],
    aspectWidth: 320,
    aspectHeight: 240,
  },
  {
    id: 'frame-trending-pebble',
    name: 'Organic Pebble Frame',
    subcategory: 'trending',
    pathData: 'M 46,6 C 72,4 94,20 94,48 C 94,78 72,96 44,94 C 18,92 4,72 6,46 C 8,18 22,8 46,6 Z',
    viewBox: '0 0 100 100',
    keywords: ['pebble', 'blob', 'organic', 'trending', 'frame'],
    aspectWidth: 280,
    aspectHeight: 280,
  },
  {
    id: 'frame-trending-squircle',
    name: 'Squircle Frame',
    subcategory: 'trending',
    pathData: 'M 50,4 C 84,4 96,16 96,50 C 96,84 84,96 50,96 C 16,96 4,84 4,50 C 4,16 16,4 50,4 Z',
    viewBox: '0 0 100 100',
    keywords: ['squircle', 'app', 'modern', 'trending', 'frame'],
    aspectWidth: 280,
    aspectHeight: 280,
  },
  {
    id: 'frame-trending-pill',
    name: 'Capsule Pill Frame',
    subcategory: 'trending',
    pathData:
      'M 28,6 H 72 A 24,24 0 0,1 96,30 V 70 A 24,24 0 0,1 72,94 H 28 A 24,24 0 0,1 4,70 V 30 A 24,24 0 0,1 28,6 Z',
    viewBox: '0 0 100 100',
    keywords: ['pill', 'capsule', 'trending', 'rounded', 'frame'],
    aspectWidth: 240,
    aspectHeight: 340,
  },
  {
    id: 'frame-trending-starburst',
    name: 'Sticker Burst Frame',
    subcategory: 'trending',
    pathData:
      'M 50,2 L 61,16 L 79,10 L 81,28 L 98,35 L 89,50 L 98,65 L 81,72 L 79,90 L 61,84 L 50,98 L 39,84 L 21,90 L 19,72 L 2,65 L 11,50 L 2,35 L 19,28 L 21,10 L 39,16 Z',
    viewBox: '0 0 100 100',
    keywords: ['burst', 'star', 'badge', 'sticker', 'trending', 'frame'],
    aspectWidth: 280,
    aspectHeight: 280,
  },
  {
    id: 'frame-trending-smartphone',
    name: 'Smartphone Screen Frame',
    subcategory: 'trending',
    pathData:
      'M 22,4 H 78 A 14,14 0 0,1 92,18 V 82 A 14,14 0 0,1 78,96 H 22 A 14,14 0 0,1 8,82 V 18 A 14,14 0 0,1 22,4 Z',
    viewBox: '0 0 100 100',
    keywords: ['phone', 'mobile', 'mockup', 'trending', 'frame'],
    aspectWidth: 220,
    aspectHeight: 380,
  },

  // --- LETTER PHOTO FRAMES (A-Z) ---
  {
    id: 'frame-letter-A',
    name: 'Letter A Frame',
    subcategory: 'letters',
    pathData: 'M 38,8 H 62 L 90,92 H 68 L 62,72 H 38 L 32,92 H 10 Z M 43,54 H 57 L 50,30 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'a', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-B',
    name: 'Letter B Frame',
    subcategory: 'letters',
    pathData:
      'M 16,8 H 58 C 76,8 84,18 84,30 C 84,40 78,46 70,48 C 80,51 88,59 88,71 C 88,84 78,92 58,92 H 16 Z M 38,25 V 41 H 54 C 60,41 63,38 63,33 C 63,28 60,25 54,25 Z M 38,57 V 75 H 56 C 63,75 66,71 66,66 C 66,60 63,57 56,57 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'b', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-C',
    name: 'Letter C Frame',
    subcategory: 'letters',
    pathData:
      'M 86,28 C 78,15 66,8 50,8 C 26,8 10,25 10,50 C 10,75 26,92 50,92 C 66,92 78,85 86,72 L 68,61 C 63,69 57,72 50,72 C 38,72 32,63 32,50 C 32,37 38,28 50,28 C 57,28 63,31 68,39 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'c', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-D',
    name: 'Letter D Frame',
    subcategory: 'letters',
    pathData:
      'M 16,8 H 52 C 76,8 90,24 90,50 C 90,76 76,92 52,92 H 16 Z M 38,27 V 73 H 51 C 62,73 68,64 68,50 C 68,36 62,27 51,27 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'd', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-E',
    name: 'Letter E Frame',
    subcategory: 'letters',
    pathData: 'M 18,8 H 84 V 26 H 40 V 41 H 76 V 59 H 40 V 74 H 84 V 92 H 18 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'e', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-F',
    name: 'Letter F Frame',
    subcategory: 'letters',
    pathData: 'M 20,8 H 84 V 26 H 42 V 43 H 76 V 61 H 42 V 92 H 20 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'f', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-G',
    name: 'Letter G Frame',
    subcategory: 'letters',
    pathData:
      'M 86,28 C 78,15 66,8 50,8 C 25,8 10,25 10,50 C 10,75 25,92 50,92 C 74,92 88,78 88,54 V 46 H 50 V 62 H 67 C 65,69 59,73 50,73 C 38,73 32,64 32,50 C 32,36 38,27 50,27 C 58,27 64,31 68,38 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'g', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-H',
    name: 'Letter H Frame',
    subcategory: 'letters',
    pathData: 'M 14,8 H 36 V 40 H 64 V 8 H 86 V 92 H 64 V 59 H 36 V 92 H 14 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'h', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-I',
    name: 'Letter I Frame',
    subcategory: 'letters',
    pathData: 'M 24,8 H 76 V 26 H 61 V 74 H 76 V 92 H 24 V 74 H 39 V 26 H 24 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'i', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-J',
    name: 'Letter J Frame',
    subcategory: 'letters',
    pathData:
      'M 34,8 H 80 V 64 C 80,82 68,92 48,92 C 30,92 18,82 16,66 L 37,62 C 38,70 42,73 48,73 C 55,73 58,69 58,61 V 26 H 34 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'j', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-K',
    name: 'Letter K Frame',
    subcategory: 'letters',
    pathData: 'M 16,8 H 38 V 42 L 66,8 H 90 L 58,48 L 92,92 H 66 L 38,56 V 92 H 16 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'k', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-L',
    name: 'Letter L Frame',
    subcategory: 'letters',
    pathData: 'M 20,8 H 42 V 73 H 84 V 92 H 20 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'l', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-M',
    name: 'Letter M Frame',
    subcategory: 'letters',
    pathData: 'M 10,8 H 34 L 50,48 L 66,8 H 90 V 92 H 70 V 42 L 56,74 H 44 L 30,42 V 92 H 10 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'm', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-N',
    name: 'Letter N Frame',
    subcategory: 'letters',
    pathData: 'M 14,8 H 36 L 64,56 V 8 H 86 V 92 H 64 L 36,44 V 92 H 14 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'n', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-O',
    name: 'Letter O Frame',
    subcategory: 'letters',
    pathData:
      'M 50,8 C 75,8 90,25 90,50 C 90,75 75,92 50,92 C 25,92 10,75 10,50 C 10,25 25,8 50,8 Z M 50,27 C 38,27 32,36 32,50 C 32,64 38,73 50,73 C 62,73 68,64 68,50 C 68,36 62,27 50,27 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'o', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-P',
    name: 'Letter P Frame',
    subcategory: 'letters',
    pathData:
      'M 18,8 H 58 C 78,8 88,20 88,36 C 88,52 78,64 58,64 H 40 V 92 H 18 Z M 40,26 V 46 H 55 C 62,46 66,42 66,36 C 66,30 62,26 55,26 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'p', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-Q',
    name: 'Letter Q Frame',
    subcategory: 'letters',
    pathData:
      'M 50,8 C 75,8 90,25 90,50 C 90,64 85,76 76,83 L 90,94 H 68 L 60,88 C 57,89 53,90 50,90 C 25,90 10,73 10,49 C 10,25 25,8 50,8 Z M 50,26 C 38,26 32,35 32,49 C 32,63 38,72 50,72 C 62,72 68,63 68,49 C 68,35 62,26 50,26 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'q', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-R',
    name: 'Letter R Frame',
    subcategory: 'letters',
    pathData:
      'M 16,8 H 58 C 78,8 88,19 88,35 C 88,47 81,56 70,60 L 90,92 H 65 L 49,64 H 38 V 92 H 16 Z M 38,26 V 46 H 55 C 62,46 66,42 66,36 C 66,30 62,26 55,26 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'r', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-S',
    name: 'Letter S Frame',
    subcategory: 'letters',
    pathData:
      'M 82,25 C 74,13 62,8 48,8 C 28,8 14,19 14,34 C 14,50 26,56 46,59 C 60,62 64,64 64,69 C 64,74 58,76 50,76 C 39,76 32,71 27,64 L 12,77 C 21,88 34,93 50,93 C 73,93 86,82 86,66 C 86,51 74,44 54,40 C 40,38 36,36 36,31 C 36,27 41,24 49,24 C 58,24 64,28 69,35 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 's', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-T',
    name: 'Letter T Frame',
    subcategory: 'letters',
    pathData: 'M 10,8 H 90 V 27 H 61 V 92 H 39 V 27 H 10 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 't', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-U',
    name: 'Letter U Frame',
    subcategory: 'letters',
    pathData:
      'M 14,8 H 36 V 58 C 36,68 41,73 50,73 C 59,73 64,68 64,58 V 8 H 86 V 59 C 86,81 72,92 50,92 C 28,92 14,81 14,59 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'u', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-V',
    name: 'Letter V Frame',
    subcategory: 'letters',
    pathData: 'M 10,8 H 34 L 50,64 L 66,8 H 90 L 62,92 H 38 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'v', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-W',
    name: 'Letter W Frame',
    subcategory: 'letters',
    pathData: 'M 6,8 H 26 L 36,60 L 45,22 H 55 L 64,60 L 74,8 H 94 L 76,92 H 56 L 50,58 L 44,92 H 24 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'w', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-X',
    name: 'Letter X Frame',
    subcategory: 'letters',
    pathData: 'M 12,8 H 36 L 50,34 L 64,8 H 88 L 62,50 L 90,92 H 66 L 50,65 L 34,92 H 10 L 38,50 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'x', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-Y',
    name: 'Letter Y Frame',
    subcategory: 'letters',
    pathData: 'M 10,8 H 35 L 50,38 L 65,8 H 90 L 61,58 V 92 H 39 V 58 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'y', 'alphabet', 'typography', 'frame'],
  },
  {
    id: 'frame-letter-Z',
    name: 'Letter Z Frame',
    subcategory: 'letters',
    pathData: 'M 14,8 H 86 V 26 L 42,74 H 86 V 92 H 14 V 74 L 58,26 H 14 Z',
    viewBox: '0 0 100 100',
    keywords: ['letter', 'z', 'alphabet', 'typography', 'frame'],
  },

  // --- NUMBER PHOTO FRAMES (0-9) ---
  {
    id: 'frame-number-0',
    name: 'Number 0 Frame',
    subcategory: 'numbers',
    pathData:
      'M 50,8 C 74,8 88,24 88,50 C 88,76 74,92 50,92 C 26,92 12,76 12,50 C 12,24 26,8 50,8 Z M 50,26 C 39,26 34,35 34,50 C 34,65 39,74 50,74 C 61,74 66,65 66,50 C 66,35 61,26 50,26 Z',
    viewBox: '0 0 100 100',
    keywords: ['number', '0', 'zero', 'digit', 'frame'],
  },
  {
    id: 'frame-number-1',
    name: 'Number 1 Frame',
    subcategory: 'numbers',
    pathData: 'M 42,8 H 64 V 74 H 82 V 92 H 20 V 74 H 41 V 30 L 22,38 L 16,21 Z',
    viewBox: '0 0 100 100',
    keywords: ['number', '1', 'one', 'digit', 'frame'],
  },
  {
    id: 'frame-number-2',
    name: 'Number 2 Frame',
    subcategory: 'numbers',
    pathData:
      'M 16,34 C 16,18 30,8 51,8 C 72,8 84,18 84,33 C 84,45 77,54 62,64 L 46,74 H 85 V 92 H 15 V 74 L 50,50 C 59,44 62,39 62,34 C 62,28 57,25 50,25 C 42,25 37,29 36,37 Z',
    viewBox: '0 0 100 100',
    keywords: ['number', '2', 'two', 'digit', 'frame'],
  },
  {
    id: 'frame-number-3',
    name: 'Number 3 Frame',
    subcategory: 'numbers',
    pathData:
      'M 18,22 C 25,12 37,8 52,8 C 72,8 84,17 84,30 C 84,39 78,46 69,49 C 80,52 87,60 87,70 C 87,84 74,93 51,93 C 34,93 22,87 14,76 L 30,64 C 35,71 42,74 51,74 C 60,74 65,70 65,65 C 65,59 60,56 49,56 H 39 V 41 H 49 C 58,41 62,38 62,33 C 62,28 58,25 50,25 C 42,25 37,28 32,33 Z',
    viewBox: '0 0 100 100',
    keywords: ['number', '3', 'three', 'digit', 'frame'],
  },
  {
    id: 'frame-number-4',
    name: 'Number 4 Frame',
    subcategory: 'numbers',
    pathData: 'M 54,8 H 76 V 58 H 90 V 75 H 76 V 92 H 55 V 75 H 12 V 58 Z M 55,58 V 33 L 34,58 Z',
    viewBox: '0 0 100 100',
    keywords: ['number', '4', 'four', 'digit', 'frame'],
  },
  {
    id: 'frame-number-5',
    name: 'Number 5 Frame',
    subcategory: 'numbers',
    pathData:
      'M 22,8 H 82 V 26 H 41 L 39,40 C 44,38 49,37 55,37 C 75,37 86,48 86,64 C 86,82 72,93 50,93 C 33,93 21,86 14,74 L 31,63 C 35,70 41,74 50,74 C 59,74 64,70 64,63 C 64,56 59,52 49,52 C 42,52 37,54 33,58 L 17,54 Z',
    viewBox: '0 0 100 100',
    keywords: ['number', '5', 'five', 'digit', 'frame'],
  },
  {
    id: 'frame-number-6',
    name: 'Number 6 Frame',
    subcategory: 'numbers',
    pathData:
      'M 78,22 C 70,12 60,8 48,8 C 24,8 12,26 12,53 C 12,78 26,93 51,93 C 73,93 88,80 88,63 C 88,46 75,35 56,35 C 46,35 38,39 34,45 C 35,31 41,25 50,25 C 57,25 61,28 65,33 Z M 51,76 C 41,76 35,70 35,63 C 35,55 41,50 51,50 C 60,50 66,55 66,63 C 66,70 60,76 51,76 Z',
    viewBox: '0 0 100 100',
    keywords: ['number', '6', 'six', 'digit', 'frame'],
  },
  {
    id: 'frame-number-7',
    name: 'Number 7 Frame',
    subcategory: 'numbers',
    pathData: 'M 14,8 H 86 V 26 L 52,92 H 28 L 62,27 H 14 Z',
    viewBox: '0 0 100 100',
    keywords: ['number', '7', 'seven', 'digit', 'frame'],
  },
  {
    id: 'frame-number-8',
    name: 'Number 8 Frame',
    subcategory: 'numbers',
    pathData:
      'M 50,8 C 70,8 84,17 84,31 C 84,40 78,46 70,49 C 80,53 87,60 87,70 C 87,84 72,93 50,93 C 28,93 13,84 13,70 C 13,60 20,53 30,49 C 22,46 16,40 16,31 C 16,17 30,8 50,8 Z M 50,23 C 42,23 37,27 37,32 C 37,38 42,41 50,41 C 58,41 63,38 63,32 C 63,27 58,23 50,23 Z M 50,57 C 40,57 35,61 35,68 C 35,74 40,78 50,78 C 60,78 65,74 65,68 C 65,61 60,57 50,57 Z',
    viewBox: '0 0 100 100',
    keywords: ['number', '8', 'eight', 'digit', 'frame'],
  },
  {
    id: 'frame-number-9',
    name: 'Number 9 Frame',
    subcategory: 'numbers',
    pathData:
      'M 22,78 C 30,88 40,92 52,92 C 76,92 88,74 88,47 C 88,22 74,7 49,7 C 27,7 12,20 12,37 C 12,54 25,65 44,65 C 54,65 62,61 66,55 C 65,69 59,75 50,75 C 43,75 39,72 35,67 Z M 49,24 C 59,24 65,30 65,37 C 65,45 59,50 49,50 C 40,50 34,45 34,37 C 34,30 40,24 49,24 Z',
    viewBox: '0 0 100 100',
    keywords: ['number', '9', 'nine', 'digit', 'frame'],
  },
  // --- TRIBAL, SCRIBBLE & COLLAGE PHOTO FRAMES ---
  {
    id: 'frame-torn-paper',
    name: 'Torn Paper Collage Frame',
    subcategory: 'trending',
    pathData:
      'M 8,10 L 22,6 L 38,11 L 54,5 L 70,10 L 86,6 L 94,12 L 91,28 L 96,46 L 90,64 L 95,82 L 88,94 L 72,90 L 56,95 L 38,89 L 22,95 L 8,88 L 12,70 L 5,52 L 11,34 Z',
    viewBox: '0 0 100 100',
    keywords: ['torn', 'paper', 'ripped', 'collage', 'grunge', 'frame'],
  },
  {
    id: 'frame-scribble-blob',
    name: 'Scribble Organic Frame',
    subcategory: 'trending',
    pathData: 'M 24,14 C 42,4 74,6 84,22 C 96,38 94,70 78,84 C 62,98 28,96 14,80 C 2,64 6,24 24,14 Z',
    viewBox: '0 0 100 100',
    keywords: ['scribble', 'organic', 'blob', 'doodle', 'handdrawn', 'frame'],
  },
  {
    id: 'frame-tribal-shield',
    name: 'Neo-Tribal Crest Frame',
    subcategory: 'trending',
    pathData:
      'M 50,4 L 64,16 L 88,12 L 82,36 L 96,50 L 82,64 L 86,88 L 62,82 L 50,96 L 38,82 L 14,88 L 18,64 L 4,50 L 18,36 L 12,12 L 36,16 Z',
    viewBox: '0 0 100 100',
    keywords: ['tribal', 'sigil', 'y2k', 'crest', 'streetwear', 'frame'],
  },
  {
    id: 'frame-jagged-burst',
    name: 'Jagged Burst Frame',
    subcategory: 'trending',
    pathData:
      'M 50,4 L 59,22 L 78,10 L 74,30 L 94,28 L 80,44 L 96,58 L 78,64 L 86,84 L 66,78 L 62,96 L 48,82 L 32,96 L 32,76 L 12,82 L 22,64 L 4,56 L 20,44 L 8,26 L 28,30 L 24,10 L 42,22 Z',
    viewBox: '0 0 100 100',
    keywords: ['burst', 'starburst', 'comic', 'sticker', 'promo', 'frame'],
  },
  {
    id: 'frame-puffy-cloud',
    name: 'Y2K Puffy Cloud Frame',
    subcategory: 'trending',
    pathData:
      'M 28,76 C 12,76 6,62 14,50 C 10,36 22,22 36,26 C 44,12 66,12 72,26 C 88,24 96,40 88,54 C 94,68 82,82 68,78 C 60,88 40,88 32,78 Z',
    viewBox: '0 0 100 100',
    keywords: ['cloud', 'puffy', 'y2k', 'bubble', 'soft', 'frame'],
  },
  {
    id: 'frame-ticket-stub',
    name: 'Event Ticket Stub Frame',
    subcategory: 'trending',
    pathData: 'M 10,16 H 90 V 38 A 12,12 0 0 0 90,62 V 84 H 10 V 62 A 12,12 0 0 0 10,38 Z',
    viewBox: '0 0 100 100',
    keywords: ['ticket', 'stub', 'event', 'concert', 'retro', 'frame'],
  },
];
