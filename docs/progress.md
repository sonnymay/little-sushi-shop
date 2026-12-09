# Progress — November 23, 2026

Implemented the first runnable TypeScript browser prototype, simulation separated from rendering. Core loop includes seating, orders, preparation, delivery, eating, payment, exit and cleaning; three recipes; basic personalities; money and chef upgrade; pause/restart/speed controls.

Validation: seven Vitest tests pass, including a 30,000-tick (50 simulated minutes) soak test. TypeScript checking and Vite production build pass. Two Playwright browser tests were added for the service loop/controls and mobile overflow, but execution was blocked before test assertions: the browser download returned HTTP 403, and installed Chromium could not launch because socket creation is disallowed in this runtime. Browser behavior and visual quality remain unverified. CI includes these tests for an environment that supports Chromium.

Publication is pending: no existing sushi repository was found in sonnymay, the available GitHub connector cannot create repositories, and the browser is not signed in. No GitHub commit or public demo is claimed. The source package includes a lockfile, production assets, CI, and setup documentation.

Scope decisions: Canvas 2D for an asset-free smooth prototype; BFS for a small uniform-cost navigation grid. Both can evolve independently of the simulation. Final hand-drawn character artwork is not complete.

## December 6, 2026 — The regular cools her tea

The regular leans over the bowl in her painted sprite while she waits. Each breath pushes two curls of steam to the side. Her pose eases back during the first half of Mochi’s handoff, leaving her free to reach for the plate. Watch the right-hand table at 1× around 00:16. The animation uses the guest’s waiting timer and the existing handoff clock. Three new tests cover personality and state, the handoff transition, and pausing mid-breath during ordinary service.

## December 7, 2026 — A nod at the door

When a newcomer steps onto the welcome mat within two tiles of a departing guest, the departing guest nods hello. The newcomer answers four simulation ticks later. Both keep their walking routes and footfalls. On a fresh 1× run, the first exchange starts at 00:38.6. Pause freezes the gesture. Unit tests cover the encounter and nod timing, and a Chromium test checks the on-screen greeting and reply.

## December 8, 2026 — Indigo entrance curtain

Spend 35 coins to hang the shop’s painted noren over the welcome mat. The top stays on its rod while guests lift the center flap and push the outer hems aside. The cloth settles on the simulation clock. Curtain ownership persists alongside the wallet and older saves remain compatible.

## December 9, 2026 — Mochi calls the next table

When a guest who waited in line gets the seat Mochi just polished, he calls its number. The guest lifts a matching wooden tag on a red loop and lowers it on the way to the table. The first call comes at 00:20 on a fresh 1× run. Walk-ins and guests choosing a different open seat skip the exchange. The tag follows the guest through the usual depth sorting and pauses with the shop clock.
