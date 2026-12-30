# Lift Log

A private workout tracker for two people. This repository holds the app only. Workouts are stored in a database that needs a login, and are not here.

- `index.html`, `app.js`, `lib.js`: the app and its exercise list
- `cloud.js`: login and online storage (Supabase). The key in it is a publishable key, which is meant to be public. The access rules are in `supabase/schema.sql`
- `anim3d.js`, `ex3d/`: the 3D exercises (built from `tools/player`)
- `map*`, `thumbs*`: body maps and small exercise pictures
- `sw.js`: keeps the app working without signal. Run `python3 tools/build.py` before every update

## Credits

- Body: MakeHuman base mesh and rig (CC0)
- Muscle shapes: adapted from BodyParts3D, Copyright 2008 Life Science Integrated Database Center, licensed under CC BY-SA 2.1 Japan. The adapted files `map*.webp` are shared under the same license
- three.js (MIT), supabase-js (MIT), Barlow typeface (SIL Open Font License), see `licenses/`
- 3D exercises in `ex3d/`: [TalktoFit 3D Exercises](https://github.com/cihataykas/talktofit-3d-exercises), MIT, Copyright (c) 2026 Mustafa Cihat Aykaş. Gym machines (`ex3d/equipment/gym-*`): [gym3d](https://github.com/devteamdrew/gym3d), MIT, Copyright (c) 2026 devteamdrew. Licence texts in `licenses/`.
