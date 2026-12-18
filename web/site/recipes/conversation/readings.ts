import type { ConversationResult } from 'vizfootprint/conversation';

// Synthetic observations. Each pair records the queue on arrival and the wait in minutes.
const desks = ['North', 'Central', 'South'];
const samples = [[3, 5], [7, 9], [2, 4], [5, 7], [8, 15], [4, 6],
  [6, 11], [11, 18], [3, 6], [4, 7], [9, 12], [7, 8],
  [4, 6], [6, 8], [3, 4], [8, 13], [9, 14], [5, 7]];
const records = samples.map(([queue, minutes], i) => ({
  day: '2026-03-' + (16 + Math.floor(i / 6)),
  desk: desks[i % 3]!, shift: i % 6 < 3 ? 'Morning' : 'Afternoon', queue: queue!, minutes: minutes!,
}));
const mean = (rows: typeof records) => Number((rows.reduce((sum, row) => sum + row.minutes, 0) / rows.length).toFixed(1));
const days = [...new Set(records.map(row => row.day))];
const common = {
  conversation: 'departures', revision: 1, unit: 'min', subject: 'Wait', scope: 'Terminal A',
  statistic: 'Mean', window: '16–18 Mar 2026', grain: 'aggregate',
} as const;

export const answers: ConversationResult[] = [
  { ...common, resultId: 'desks', title: 'Which desk had the longest wait?', intent: 'compare',
    fields: ['desk', 'minutes'], rows: desks.map(desk =>
      ({ desk, minutes: mean(records.filter(row => row.desk === desk)) })) },
  { ...common, resultId: 'days', title: 'How did the wait change?', intent: 'trend',
    fields: ['day', 'minutes'], rows: days.map(day =>
      ({ day, minutes: mean(records.filter(row => row.day === day)) })) },
  { ...common, resultId: 'shifts', title: 'Which shift had longer waits at each desk?', intent: 'matrix',
    fields: ['desk', 'shift', 'minutes'], rows: desks.flatMap(desk => ['Morning','Afternoon'].map(shift =>
      ({ desk, shift, minutes: mean(records.filter(row => row.desk === desk && row.shift === shift)) }))) },
  { ...common, resultId: 'pairs', title: 'Did longer queues mean longer waits?', intent: 'relationship',
    fields: ['queue', 'minutes'], xUnit: 'people', statistic: 'Observed', grain: 'observation', rows: records },
  { ...common, resultId: 'waits', title: 'How spread out were the waits?', intent: 'distribution',
    fields: ['minutes'], statistic: 'Observed', grain: 'observation', rows: records },
];
