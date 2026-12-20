# Screen mock-ups

Web (React + CSS) versions of the app's 37 screens. Nothing here ships in the app.

- `examples/blendn-NN-*`: each screen rebuilt as it looks today.
- `examples/unslop-NN-*`: the proposed redesign of the same screen.
- `blendn-ui/`: shared parts. `unslop.css` holds the redesign's common rules.

```bash
npm install
npm run dev     # http://127.0.0.1:5199/preview.html?capture=unslop-02-pulse
npm run shot -- unslop-02-pulse   # writes shots/<id>.png; needs Chrome and python3 with Pillow
```

Satoshi is read from the app's `assets/fonts/satoshi/`, which is not in git (see the app's README).

`kit/` is from [stageshow](https://github.com/benjitaylor/skills) by Benji Taylor (MIT, see `LICENSE`).
The redesign followed [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0).
