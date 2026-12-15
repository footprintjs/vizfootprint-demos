import { colors } from '../contract.js';
import { total } from './geometry.js';

// Each page belongs to exactly one chapter. Sections and the guide are rollups.
export function guide(edited: boolean) {
  const sections = [
    {
      label: 'Basics',
      color: colors[0],
      chapters: [
        { label: 'Setup', value: 24, color: colors[0] },
        { label: 'Search', value: 20, color: colors[5] },
      ],
    },
    {
      label: 'Studio',
      color: colors[1],
      chapters: [
        { label: 'Charts', value: edited ? 38 : 30, color: colors[1] },
        { label: 'Share', value: 26, color: colors[3] },
      ],
    },
  ].map((section) => ({ ...section, value: total(section.chapters) }));
  return { label: 'Guide', value: total(sections), color: colors[2], sections };
}

export const addPages = 'Add 8 pages to Charts';
