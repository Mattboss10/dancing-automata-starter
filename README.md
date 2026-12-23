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
| `src/audio.js` | Playing a song, or reading a microphone |
| `src/ahead.js`, `src/track.js` | Listening ahead through a song, and the track bar with its slider |
| `src/explore.js`, `src/parts.js` | The click-to-explain cards and their text |
| `src/steps.js`, `src/chart.js`, `src/advanced.js` | The Advanced view: diagrams, rule tables and stepping |
| `src/neurons.js`, `src/netview.js` | The finite automaton rebuilt from 25 McCulloch-Pitts neurons |
| `src/listener.js` | Finding the beats, tempo and sections; easy to replace with your own |

Good first changes: the `GROUNDS` and `HIT` colours in `draw.js`, the first rule in `TURMITE_RULES`, or a new transition table for the finite automaton.

## The beat detector

`src/listener.js` marks a hit when sound rises sharply in a low, middle or high band, then picks the tempo between 70 and 170 BPM that best explains the gaps between hits.

- **Tempo on real recordings:** within 4% of [librosa](https://librosa.org)'s estimate on 7 of 9 music recordings from its example set. It missed on "Let's Go Fishin'" and on Brahms' Hungarian Dance No. 5, whose speed keeps changing.
- **Beats on synthesized songs:** at 60 frames a second it named at least 93% of the drums correctly at 92, 118 and 140 BPM.
- **Works best with** clear drums. On music without drums, plucked or bowed notes are read as snares.
- **Sections are rough.** They follow how bright a bar sounds, so a verse and a chorus that sound alike share a letter.

The full Dancing automata project uses a different listener that is not included.

## Credit

Made by [Matthew Cohen](https://github.com/Mattboss10), from an idea in his article [{You} Computed](https://medium.com/@matthewcohen115/you-computed-000681c4bf7c).

MIT licence: use it in anything, and keep the copyright notice.

## How it was made

The idea and direction are mine, from my article. I built the code with an AI assistant. No AI model runs in the project itself.
