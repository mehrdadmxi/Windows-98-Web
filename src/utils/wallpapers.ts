export interface WallpaperOption {
  id: string;
  name: string;
  type: 'none' | 'image' | 'pattern';
  src?: string;
  cssBackground?: string;
  backgroundSize?: string;
  defaultColor?: string;
}

export const WALLPAPERS: WallpaperOption[] = [
  {
    id: 'none',
    name: '(None)',
    type: 'none',
    defaultColor: '#008080',
  },
  {
    id: 'win7-harmony',
    name: 'Windows 7 Harmony (Aero)',
    type: 'image',
    src: '/src/assets/images/wallpaper_win7_1797699079612.jpg',
    defaultColor: '#1e69b5',
  },
  {
    id: 'win10-hero',
    name: 'Windows 10 Hero Light',
    type: 'image',
    src: '/src/assets/images/wallpaper_win10_1797699079505.jpg',
    defaultColor: '#002a52',
  },
  {
    id: 'win11-bloom',
    name: 'Windows 11 Bloom',
    type: 'image',
    src: '/src/assets/images/wallpaper_win11_1797699081061.jpg',
    defaultColor: '#dceafa',
  },
  {
    id: 'bliss',
    name: 'Meadow Bliss',
    type: 'image',
    src: '/src/assets/images/wallpaper_bliss_1797614394892.jpg',
    defaultColor: '#3a7bbf',
  },
  {
    id: 'clouds',
    name: 'Clouds',
    type: 'image',
    src: '/src/assets/images/wallpaper_clouds_1797614394549.jpg',
    defaultColor: '#5fa8e0',
  },
  {
    id: 'space',
    name: 'Deep Space',
    type: 'image',
    src: '/src/assets/images/wallpaper_space_1797614395423.jpg',
    defaultColor: '#081124',
  },
  {
    id: 'teal-grid',
    name: 'Teal Tiles',
    type: 'pattern',
    cssBackground:
      'linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(0,0,0,0.08) 75%), linear-gradient(-45deg, transparent 75%, rgba(0,0,0,0.08) 75%)',
    backgroundSize: '16px 16px',
    defaultColor: '#008080',
  },
  {
    id: 'blue-rivets',
    name: 'Blue Rivets',
    type: 'pattern',
    cssBackground:
      'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.18) 1px, transparent 1.5px), radial-gradient(circle at 18px 18px, rgba(0,0,0,0.3) 1px, transparent 1.5px), linear-gradient(135deg, #274f78 0%, #1d3c5c 100%)',
    backgroundSize: '20px 20px, 20px 20px, 100% 100%',
    defaultColor: '#1d3c5c',
  },
  {
    id: 'carved-stone',
    name: 'Carved Stone',
    type: 'pattern',
    cssBackground:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.05) 0 1px, transparent 1px 16px), repeating-linear-gradient(90deg, rgba(0,0,0,0.08) 0 1px, transparent 1px 24px), linear-gradient(180deg, #6b7178 0%, #585e66 100%)',
    backgroundSize: '24px 16px, 24px 16px, 100% 100%',
    defaultColor: '#585e66',
  },
  {
    id: 'green-weave',
    name: 'Green Weave',
    type: 'pattern',
    cssBackground:
      'repeating-linear-gradient(45deg, rgba(0,0,0,0.12) 0 2px, transparent 2px 6px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.06) 0 2px, transparent 2px 6px)',
    backgroundSize: '12px 12px',
    defaultColor: '#2a6b4e',
  },
  {
    id: 'parchment',
    name: 'Honeycomb',
    type: 'pattern',
    cssBackground:
      'radial-gradient(circle farthest-side at 0% 50%, rgba(255,255,255,0.06) 23.5%, transparent 0) 21px 30px, radial-gradient(circle farthest-side at 0% 50%, rgba(0,0,0,0.12) 24%, transparent 0) 19px 30px',
    backgroundSize: '40px 60px',
    defaultColor: '#3a5f7d',
  },
];

export function getWallpaperStyle(
  wallpaperId: string,
  mode: 'fill' | 'center' | 'tile',
  desktopColor: string
): React.CSSProperties {
  const wp = WALLPAPERS.find((w) => w.id === wallpaperId);
  if (!wp || wp.type === 'none') {
    return { backgroundColor: desktopColor };
  }
  if (wp.type === 'pattern') {
    return {
      backgroundColor: desktopColor || wp.defaultColor || '#008080',
      backgroundImage: wp.cssBackground,
      backgroundSize: wp.backgroundSize,
      backgroundRepeat: 'repeat',
    };
  }
  const bgRepeat = mode === 'tile' ? 'repeat' : 'no-repeat';
  const bgSize = mode === 'fill' ? 'cover' : mode === 'center' ? 'auto' : '256px auto';
  return {
    backgroundColor: desktopColor || wp.defaultColor || '#008080',
    backgroundImage: `url("${wp.src}")`,
    backgroundRepeat: bgRepeat,
    backgroundPosition: 'center center',
    backgroundSize: bgSize,
  };
}
