import { Gamepad2, Trophy } from 'lucide-react';
import type { GatheringCategory } from '../types';

interface Props {
  discipline: string;
  category?: GatheringCategory;
  size?: number;
}

export function DisciplineIcon({ discipline, category, size = 16 }: Props) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    style: { flexShrink: 0 },
  };

  switch (discipline) {
    case 'Футбол':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9.5" />
          <polygon points="12,7.5 16,10.5 14.5,15 9.5,15 8,10.5" fill="currentColor" fillOpacity="0.18" />
          <path d="M12 2.5v5M16 10.5l5-1.5M14.5 15l3 4.5M9.5 15l-3 4.5M8 10.5L3 9" />
        </svg>
      );

    case 'Баскетбол':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9.5" />
          <path d="M2.5 12h19M12 2.5v19" />
          <path d="M5.5 5.5c3.5 3.5 3.5 9.5 0 13M18.5 5.5c-3.5 3.5-3.5 9.5 0 13" />
        </svg>
      );

    case 'Теннис':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9.5" />
          <path d="M4.8 6.2c3.2 2.4 3.2 9.2 0 11.6M19.2 6.2c-3.2 2.4-3.2 9.2 0 11.6" />
        </svg>
      );

    case 'Волейбол':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9.5" />
          <path d="M12 2.5c2 3.5 2 6.5 0 9.5M12 12c4 .5 7 2 9.2 4.5M12 12c-3.5 2-6 4.5-7.5 7.5" />
          <path d="M7.5 3.8c1.5 3 2.5 5.5 4.5 8.2M20.8 8.5c-3 1.2-5.8 2.2-8.8 3.5" />
        </svg>
      );

    case 'CS2':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="7.5" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
        </svg>
      );

    case 'Dota 2':
      return (
        <svg {...props}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
          <path d="M7.5 7.5l9 9" strokeWidth="2.4" />
          <path d="M14.5 7.5h2v2M7.5 14.5v2h2" strokeWidth="2.2" />
        </svg>
      );

    case 'Valorant':
      return (
        <svg {...props}>
          <path d="M4 6l7.5 12h3.5L7.5 6H4z" fill="currentColor" fillOpacity="0.2" />
          <path d="M20 6l-5 8h3.2L20 11V6z" fill="currentColor" fillOpacity="0.2" />
        </svg>
      );

    case 'Apex Legends':
      return (
        <svg {...props}>
          <path d="M12 3.5L3.5 19.5h4.2l1.8-3.5h5l1.8 3.5h4.2L12 3.5z" fill="currentColor" fillOpacity="0.16" />
          <path d="M10.2 13l1.8-3.6 1.8 3.6" />
        </svg>
      );

    default:
      return category === 'esports' ? <Gamepad2 size={size} /> : <Trophy size={size} />;
  }
}