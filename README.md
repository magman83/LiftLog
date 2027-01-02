# Lift Log

A private workout tracker for two people. This repository holds the app only. Workouts are stored in a database that needs a login, and are not here.

- `index.html`, `app.js`, `lib.js`: the app and its exercise list
- `cloud.js`: login and online storage (Supabase). The key in it is a publishable key, which is meant to be public. The access rules are in `supabase/schema.sql`
- `anim3d.js`, `ex3d/`: the 3D exercises (built from `tools/player`)
- `map*`, `thumbs*`, `stretch*`: body maps and small exercise pictures (made with `tools/map` and `tools/player/thumbs.py`)
- `tools/player/stretches.txt`: the stretches with their instructions. 22 of their movements are Lift Log's own, made in `tools/player/motions` with the motion tools of TalktoFit 3D Exercises
- `tools/player/motions/t_abs.py`: the ab wheel, the exercises with a plate on the chest and the wrist curl behind the back, also made for Lift Log. `extra.py` copies new movements into `ex3d/`, `thumbs2.py` draws their small pictures
- `sw.js`: keeps the app working without signal. Run `python3 tools/build.py` before every update

## Credits

- three.js (MIT), supabase-js (MIT), Barlow typeface (SIL Open Font License), see `licenses/`
- 3D exercises in `ex3d/`: [TalktoFit 3D Exercises](https://github.com/cihataykas/talktofit-3d-exercises), MIT, Copyright (c) 2026 Mustafa Cihat Aykaş. Gym machines (`ex3d/equipment/gym-*`): [gym3d](https://github.com/devteamdrew/gym3d), MIT, Copyright (c) 2026 devteamdrew. Licence texts in `licenses/`.
