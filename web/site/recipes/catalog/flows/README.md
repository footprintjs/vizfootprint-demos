# Flows, hierarchy and parts of a whole

The ten examples use small synthetic datasets. Select a visible dot with a click, Enter or Space. Change the sample to see the same measurement on the edited chart. Each recipe returns SVG children and the positions of the measured values. The [shared chart](../chart.tsx) supplies the keyboard controls and registers the dots for screen tools.

## What to compare

| Example | Meaning of a dot | Check the edit |
| --- | --- | --- |
| [Sankey](sankey.tsx) | A depot total, a transport total or one route | East sends 10 more by road and 10 fewer by rail. Both sides still total 100 shipments. |
| [Arc diagram](arcdiagram.tsx) | A ferry stop total or all trips on one route | Eight more Park to Hill trips raise both stops by eight. |
| [Dependency wheel](dependencywheel.tsx) | A team total or one pair’s joint projects | The Copy and Web ribbon gains six projects. Each team gains six too. |
| [Organization](organization.tsx) | A lead and everyone reporting through that lead | Two Design hires raise the counts for Rina, Kai and Ava. |
| [Tree](treegraph.tsx) and [sunburst](sunburst.tsx) | Pages in the guide, a section or a chapter | Eight extra Charts pages take Studio to 64 pages and the guide to 108. |
| [Packed bubbles](packedbubble.tsx) | Plays of a single genre | Folk catches up with Rock at 144 plays. The two circles have equal areas. |
| [Venn](venn.tsx) | Readers in one of three disjoint regions | Twelve web readers gain print access. The overlap grows from 28 to 40 and readership stays at 110. |
| [Funnel](funnel.tsx) | The number reaching a stage, shown by the width at its top | Paid grows from 27 to 35 out of the same 100 visitors. |
| [Pyramid](pyramid.tsx) | Members in one level, shown by band area | Four move from Skilled to Advanced. All 100 members still belong to exactly one level. |

## Layout assumptions

The [network helpers](geometry.ts) sum incident links for each node. The Sankey uses two columns, while the arc diagram and wheel use undirected links. Each undirected link contributes to two nodes. The hierarchy assumes one parent per child. Both guide diagrams use the [same chapter counts](guide.ts).

These layouts assume the sample topology and short labels. Bubble packing places six neighbours around a largest circle. The two Venn sets overlap partially. The [tier renderer](shared/tiers.tsx) expects a decreasing funnel and a pyramid of disjoint levels. A new topology, a third set, zero counts or longer labels would need new layout checks.

From the demo root, run `npm test -- --project unit tests/catalog-flows.test.ts` to check measurements, totals, areas and target spacing.
