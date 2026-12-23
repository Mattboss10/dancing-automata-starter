import { listenAhead } from './ahead.js';
onmessage = ({ data }) => { for (const part of listenAhead(data.samples, data.rate)) postMessage(part); };
