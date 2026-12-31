# High Water

Nine small water scenes to play with in the browser, drawn in software in 256 colours at 320 x 224.

![The pool scene: a tiled pool seen from above, with a swim ring and a beach ball](.github/images/screenshot.webp)

They are a study of how the scenes in Wombletook's
[Sega 32X demos](https://www.youtube.com/watch?v=ZFZ4yp5kWMo) could work. The author has not
published code. Everything here, code and art, is my own version built on well-known methods.
It runs in a browser, not on a 32X, and it uses decimal numbers freely outside the wave solver.

| Scene | What to do | The idea behind it |
| --- | --- | --- |
| Pool | touch the water, drag the ball | a grid of heights; the slope bends the view of the floor |
| Ocean | drag to look, change the weather | each screen column walks from near to far and draws only what rises higher |
| Boat | arrow keys, or hold and pull | the water under the bow, stern and sides tilts the hull |
| Lake | touch the lake | a painting read upside down, shifted by the ripples |
| Tank | touch the water, drag outside to walk around | the pool solver, hit by a ray from each pixel |
| Drum | hit it (it makes a sound) | the same solver, nailed down around a circle |
| Gates | arrow keys; touch a wall to move the orange gate; fetch the seal from the vault to open the shutter | a column's ray enters one gate and goes on from the other |
| Reef | drag up and down | the screen is cut along the waterline: sea above, painted layers below |
| Hockey | first to 5 against the computer; press to splash | the pool solver again: every move makes waves, and waves push the pucks |

Number keys 1 to 9 switch scenes. Arrow keys or WASD move. `M` or the Music button plays the tune,
written for this project. It goes dull when the Reef camera is under water.

## Code

- `src/core.js`: colours, dither, noise. 32 hues x 8 light levels, so lighting a pixel only changes its index.
- `src/water.js`: the wave solver, in integers. 128 x 96 cells.
- `src/sea.js`: the open sea, sky, islands and buoys. `src/r3d.js`: polygons with a depth test.
- `src/tank.js`: finds where each pixel's ray meets the water. Used by the tank and the drum.
- `src/music.js`: the tune and its FM and square voices, made live with Web Audio. `src/sound.js`: effects.
- `src/scenes/`: one file per scene.

## Install it

High Water is an app: install it from the browser menu ("Install", or "Add to Home Screen" on a phone) and it opens in its own window, also without internet. `sw.js` lists the files it keeps; it is generated, and needs a rebuild when a file is added, renamed or removed.

## Run

    python3 -m http.server 9413

    npm test
