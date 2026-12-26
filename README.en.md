<p align="center">
  <a href="https://evenstar-tools.github.io/toast-replay/?lang=en"><img src="docs/cover-en.png" width="100%" alt="Toast Replay · Play in English"></a>
</p>

<p align="center"><strong>That coin you doubled back for? Next round, you’ll have to dodge yourself.</strong></p>

<p align="center">
  <a href="https://evenstar-tools.github.io/toast-replay/?lang=en"><strong>▶ Play in English</strong></a>
  &nbsp; · &nbsp;
  <a href="https://github.com/Evenstar-tools/toast-replay/archive/refs/heads/main.zip">Offline ZIP</a>
  &nbsp; · &nbsp;
  <a href="README.md">中文介绍</a>
  &nbsp; · &nbsp;
  <a href="https://github.com/Evenstar-tools/bubble-relay/blob/main/README.en.md">A Breath Between Us</a>
</p>

## Toast Replay

You have **six rounds** to escape the kitchen with as many coins as you can carry. Each round lasts **eight seconds**. Then a pink echo of you starts repeating the moves you just made.

See that winged coin? It likes to hover right where an echo is headed. Slip past for a near miss, or put a toaster in the echo’s path and send it flying.

| Set a trap | Make your move |
| :--- | :--- |
| ![The pink route and the predicted bounce at spot 2](docs/plan-en.jpg) | ![Butter Toast races an echo for a flying coin](docs/chase-en.jpg) |
| Preview spot 2. The solid line shows the first change to the echo’s route. | Echoes can spring traps too. While yours is airborne, grab the coins it left behind. |

## Controls

| Action | Keyboard or mouse | Touch |
| --- | --- | --- |
| Move | `←` `→` or `A` `D` | Hold a direction |
| Jump | `Space`, `W` or `↑` | Tap Jump |
| Place a trap | Press a number or click a circle | Hold to preview, release to place |
| Pause | `Esc` or `P` | Tap pause in the top right |

Start with **Butter Toast** for a little extra protection. Want to change direction in midair? Try **Pot Lid Frog**. For a second chance at a bad jump, **Alarm Clock** can rewind a full second.

<details>
<summary>All seven runners and three difficulty levels</summary>

| Runner | Trick |
| --- | --- |
| Butter Toast | Block one hit per run and knock nearby echoes away. |
| Overtime Pigeon | Hold Jump to glide. Tap again in midair to blow echoes away. |
| Pot Lid Frog | Jump twice or bounce off an echo. |
| Paper Bag Kid | Tap Jump in midair to dive through a platform. Send echoes flying on impact for coins. |
| Alarm Clock | Tap Jump in midair to rewind one second, once per round. |
| Sunny Side | Hold Jump to charge. Release at full charge to pull in nearby coins. |
| Slick Weasel | Double-tap a direction or jump again to dash. Pass through an echo to dash again. |

- **E · Easy** gives you wide platforms, up to two echoes and an extra shield each round.
- **N · Normal** narrows the platforms, adds soda jets and lets up to three echoes join the chase.
- **H · Hard** brings up to five echoes, spinning cleavers, portals and a trap to place between every round.

</details>

Check the coins before you take off. Sometimes it pays to jump straight up onto a shelf. Other times the best streak is on the floor. Start in the middle and you can go either way.

If an echo ends your run, choose **Replay** to see which round it came from. Pick **Retry map** to test a different jump or trap on the same layout, or **New map** for a different opening.

## Play offline

Unzip the download, open `docs/index.html` in a browser and select **EN** on the title screen. You can take that one HTML file with you. It includes both languages, the artwork and the sound.

The game has English voices and subtitles in either language. The band plays an eight-second phrase of [Short Order](assets/short-order.mp3) each round and takes a break while you place a trap. Your browser saves sound settings and best scores for each difficulty.

## Build from source

If you change the [code](src) or [art and audio](assets), run this from the project folder with Node.js. No packages to install.

```sh
node build.cjs
```

This writes `别碰昨天的我.html` for local play and `docs/index.html` for GitHub Pages. Append `?lang=en` to the game URL to start in English or `?lang=zh` to start in Chinese.
