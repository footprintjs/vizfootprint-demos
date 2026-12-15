# Perspective, progress and width

These nine SVG examples use synthetic data. Each default export implements the
[catalog contract](../contract.ts). The [shared chart](../chart.tsx) draws the
interactive dots over the geometry. The labels stay attached to the same
observations across edits and resizes. Only the dots report measurements.

## Reading a projection

The five perspective examples use fixed parallel projections. Switch to the
flat view to compare the same readings without the depth cues. The examples
are designed for their supplied samples, with space for each selectable dot.
They do not implement free rotation or collision avoidance for arbitrary data.

| Example | How to read it | Try the edit |
| --- | --- | --- |
| [Pyramid columns](columnpyramid.tsx) | Each tip and its flat bar top share a height. Every square footprint has its centre at zero. | Bay C rises from 62 to 82 crates and passes Bay B. |
| [Cylinder columns](cylinder.tsx) | Read the centre of each upper ellipse. The tank diameters are equal. | Tank 2 falls from 84 to 60 L. |
| [3D funnel](funnel3d.tsx) | Compare upper rim diameters or the flat bar lengths. The lower rim leads into the next stage. The final neck is straight. | Checkouts rise from 320 to 440, while 180 visitors still buy. |
| [3D tier pyramid](pyramid3d.tsx) | The front ridge is divided in proportion to membership. The flat bars show counts from a common zero. | Move 12 Bronze members to Gold. The four tiers still total 200. |
| [3D survey scatter](scatter3d.tsx) | East and north locate the site. The dot measures height. Coordinates below each site read east / north / height in metres. | C rises from 5 to 8 m. Its top-view position stays fixed at 7 m east and 2 m north. |

Only the survey uses depth for a measured spatial dimension. The other four
give shape to a single count or volume. The apparent area of a face can be
misleading, especially for pyramid tiers.

## Other scales

| Example | Mapping | Try the edit |
| --- | --- | --- |
| [Pressure gauge](gauge.tsx) | A needle sweeps 240° from 0 to 100 psi. The teal band is a reference. | The line rises from 64 to 82 psi, 7 above the band. |
| [Solid progress gauge](solidgauge.tsx) | Each team uses the same angular scale. The three tracks have different lengths. | Packing moves from 56% to 71%. |
| [Dispatch timeline](timeline.tsx) | Horizontal distance is elapsed time. The alternating labels leave room for adjacent events. | Packing moves 10 minutes later, leaving 15 minutes until inspection. |
| [Variable-width columns](variwide.tsx) | Width is hectares and the dot reads tonnes per hectare. Rectangle area encodes harvest. | Raising Hill yield by 2 t/ha on 6 ha adds 12 tonnes to the total. |

From the demo repository, run
`npm test -- --project unit tests/catalog-perspective.test.ts` to check
projection, edits, measurement identities and point spacing.
