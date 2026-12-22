# Dancing automata: starter kit

**[▶ Open the live demo](https://mattboss10.github.io/dancing-automata-starter/)**

Four machines from automata theory, driven by sound and drawn on a canvas. Take any part and build your own visualizer.

```sh
npm start      # then open http://localhost:8080 in Chrome or Edge
npm test
```

| File | Use it for |
|---|---|
| `src/automata.js` | The four machines, with no audio or drawing attached |
| `src/draw.js` | The picture: colours, neurons, rings, tape and field |
| `src/audio.js` | Getting sound from a file or a microphone |
| `src/explore.js`, `src/parts.js` | The click-to-explain cards and their text |
| `src/listener.js` | A plain beat detector to replace with your own |

Good first changes: the `GROUNDS` and `HIT` colours in `draw.js`, the first rule in `TURMITE_RULES`, or a new transition table for the finite automaton.

The detector here is deliberately simple. It has a fixed tempo and expects a clear drum track. The full Dancing automata project uses a different listener that is not included.

## Credit

Made by [Matthew Cohen](https://github.com/Mattboss10), from an idea in his article [{You} Computed](https://medium.com/@matthewcohen115/you-computed-000681c4bf7c).

MIT licence: use it in anything, and keep the copyright notice.

## How it was made

The idea and direction are mine, from my article. I built the code with an AI assistant. No AI model runs in the project itself.
