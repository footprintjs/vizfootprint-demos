import { lazy } from 'react';
import { colors } from './contract.js';

const sales = [63, 81, 75, 96, 90, 114, 99, 117, 150, 135, 156, 180];
const prior = [69, 66, 87, 90, 81, 99, 111, 96, 114, 129, 147, 153];
const goals = [72, 78, 84, 90, 96, 102, 108, 117, 126, 138, 150, 165];
export const startingRows = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map((label, index) => ({
  label, id: label, actual: sales[index]!, prior: prior[index]!, goal: goals[index]!,
}));

export const recipes = {
  trend: {
    name: 'Sales trend', title: 'Monthly sales', Chart: lazy(() => import('./trend/index.js')),
    legend: [['Sales', colors.actual, 'bar'], ['3-month average', colors.trend, 'line']],
    fields: ['actual', 'average'],
    tip: 'Each average uses the current month and the two before it. The line starts in March.',
  },
  compare: {
    name: 'Year over year', title: 'Sales by year', Chart: lazy(() => import('./compare/index.js')),
    legend: [['Current year', colors.actual, 'line'], ['Prior year', colors.prior, 'dash']],
    fields: ['actual', 'prior'],
    tip: 'Both lines use the same scale. Hover over a month to compare the two years.',
  },
  variance: {
    name: 'Variance', title: 'Sales minus goal', Chart: lazy(() => import('./variance/index.js')),
    legend: [['Above', colors.positive, 'right'], ['Below', colors.negative, 'left'], ['On goal', '#52637a', 'diamond']],
    fields: ['variance'],
    tip: 'Arrows show the distance from the monthly goal. A diamond marks an exact match.',
  },
} as const;
export type Recipe = keyof typeof recipes;
export const titles = {
  actual: 'Sales', average: '3-month average', prior: 'Prior year', variance: 'Sales minus goal',
};
export function money(value: number) {
  return (value < 0 ? '−' : '') + '$' + Math.abs(value).toLocaleString('en-US') + 'k';
}
