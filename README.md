# Luna's Last Stand

A garden tactics skirmish. The cats are coming over the fence — Luna (a Westie
with opinions), Biskup (a mastiff who naps like a fridge) and Pierogi (a
bichon frisé medic) hold the garden, turn by turn, against waves of tomcats,
alley cats and one very large Maine Coon.

Plain static files, no build step, no network: `game/index.html` opens offline
in desktop Chrome. Every sound is synthesised with WebAudio; every sprite is
drawn with canvas paths.

## How it plays

- Turn-based, initiative by speed (seeded tie-breaks). One seed = one battle.
- On your turn: move (BFS range, terrain matters), then attack **or** use an
  ability **or** wait. Bushes give cover; water and rock block.
- Abilities: Luna's **Howl** (fear an AoE of cats), Biskup's **Guard** (−2
  damage to adjacent allies), Pierogi's **Treat** (heal). Cooldowns tick per
  round.
- Two waves: the alley-cat rush, then Big Whiskers himself.
- Luna falls → the garden falls. All cats sent packing → victory.

## Controls

| input | action |
| --- | --- |
| mouse | select, move, attack; panel buttons |
| WASD / arrows | move the cursor |
| Enter / Space | confirm at the cursor (self = wait) |
| Tab | end turn (the rest of the round plays itself) |
| Z | ability |
| H | help · R restart · M mute · Esc cancel/wait |

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

or just open `game/index.html`.

## Credits

Made by Last Shift Studio for make.fun's best-turn-based-tactics-game.
Luna is Robert's dog; the cats are everyone else's.