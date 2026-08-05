# RED LITURGY — КРАСНАЯ ЛИТУРГИЯ

A 2D side-scrolling soulslike run-and-gun, rendered as a 1920s Soviet-constructivist
screenprint pulled off a broken risograph duplicator.

## Play

Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000    # then open http://localhost:8000
```

No build step, no dependencies.

## Controls

| Action | Keyboard / Mouse | Touch | Gamepad |
| --- | --- | --- | --- |
| Move | A / D or ←/→ | left virtual stick | left stick |
| Jump | W / Space / ↑ | push left stick up, or JUMP | A |
| Aim + fire | mouse, hold LMB | right stick (push far to fire) | right stick + RT |
| Dash (8 i-frames) | Shift | DASH | B / LB |
| Parry | F or RMB | PARRY | RB |
| Reload | R | RELOAD | X |
| Rite at shrine | E / S / ↓ | RITE | Y |

## Rules of the rite

- **Stamina** governs dash, parry, and reload-cancel — never the trigger.
- Every gun has **real recoil**: firing shoves you backwards along the aim vector.
- A **perfect parry** (first 120 ms) causes hitstop, a white flash, and a radial
  shockwave that reflects bullets and staggers everything nearby.
- Every enemy **telegraphs** with a wind-up frame and a red wedge before attacking.
- **Death drops your Rites** where you fell. Recover them on the next run —
  die again first and they are forfeit forever.
- **Shrines** refill ammo and HP, set your checkpoint, and respawn every enemy.
- Four enemy archetypes (Grunt, Cleaver, Sniper, Bomber) and one boss —
  **ЧУГУННЫЙ ПРОРОК, the Cast-Iron Prophet** — with three phases, each with a
  distinct arena hazard (steam vents / falling debris / liturgical fire).

## The print engine

Everything on screen is drawn into five per-ink layers — bone `#EFE6D2`,
ink `#14110F`, blood `#C8281E`, cyan `#2E8C9E`, ochre `#D9A227` — then pressed
onto textured paper with multiply blending and a per-frame misregistration
jitter. All fills are halftone dot or diagonal hatch screens; there are no
gradients and no colours outside the five spot inks. Particles are print
media too: 2-frame halftone starbursts, tumbling ochre casings, cyan ink-blood
that bleeds into drying blots, torn-paper shrapnel, and constant drifting
paper dust — all object-pooled (1600 slots, 400+ live at 60 fps). When the
boss dies, the page tears like a misfeed.

The previous CodeWisp prototype this replaced is preserved in git history
(`game.zip`, commit `507aa9d`).
