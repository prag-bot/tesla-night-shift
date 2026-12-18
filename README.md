# Tesla Night Shift

A playable night at an imagined final-inspection cell at Gigafactory Texas. A Model Y is on hold. Talk to Maya Chen and Luis Ortega, inspect the car and station, and decide what the evidence supports. The car leaves the bay only after verification and sign-off.

This is an independent, fictional simulation. The people, production data, layout, procedures, tolerances and incidents are invented. It is not affiliated with Tesla, and it is not training material or operating guidance.

## Run locally

Use Node.js 20 or later and npm. In this directory:

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:4273/> in a WebGL 2 browser. Reload after editing. The development server binds to loopback only; set `PORT` to change the port.

```sh
npm test       # Rules, scoring, dialogue and procedural 3D assets
npm run build  # Self-contained dist/index.html
npm run check  # Tests followed by a production build
```

To play offline, open the generated `dist/index.html` directly in a browser. It's a single file: no backend, keys or network connection are required after building. WebGL 2 powers the floor; the shift panels still work if 3D initialization fails.

## Play a shift

- **With Maya** suggests the next step. **Take the lead** leaves the investigation to you.
- Open **Scenarios** for five cases: a recurring roof alarm, an incomplete wheel trace, duplicate identifiers, an uneven liftgate and a delayed release.
- Ask the crew questions, review nine cycles on the line monitor, and run checks to collect two independent findings. The other two checks provide context.
- Choose a work order in **Actions**, verify its result, then release the vehicle. Each distinct incorrect order costs 15 points. An explicit Maya hint costs 5. Normal crew dialogue is free.
- Use **Log** to review or export a text record. The clock stops when paused, exploring, in a background tab, or finished. The final scorecard offers a retry or the next case.

## Explore the floor

Open **Walk the floor** from the title or **Explore** during a shift. Use the camera presets or select an equipment label. The interactive **Line atlas** links each inspection step to a camera position.

| Input                     | Action                                           |
| ------------------------- | ------------------------------------------------ |
| Drag / arrow keys         | Look around                                      |
| W A S D / touch joystick  | Move                                             |
| Shift                     | Move faster                                      |
| Scroll                    | Move closer or farther away                      |
| Q / E or on-screen arrows | Lower / raise the camera                         |
| R                         | Reset view                                       |
| H / P                     | Hide controls / save a PNG of the 3D scene       |
| Esc                       | Close a panel, return, pause or skip a cinematic |

Sound starts muted. The factory ambience and cues are synthesized locally. Crew voices use installed English speech voices if available; dialogue is always written out. The game respects reduced motion at startup.

## Implementation and privacy

- `src/world/` builds the car, articulated robots, animated crew, assembly hall, monitor and camera paths in Three.js. There are no external model files or runtime asset requests.
- `src/scenarios.js` contains the incident data. `src/shift.js` handles evidence, choices, verification, scoring and the report independently of the renderer.
- `src/app.jsx`, `interface.jsx`, `panels.jsx` and `instruments.jsx` implement the React UI. `scripts/build.mjs` inlines the application, CSS, fonts and license notices using esbuild.
- Questions use scripted local matching. There is no network AI, microphone, telemetry or account. Browser storage holds only the best score per case, where storage is available. Logs and images are saved only on request.
- Fonts are Inter and Bodoni Moda from Fontsource. Icons are from Lucide. Dependency notices are embedded in the HTML build.
