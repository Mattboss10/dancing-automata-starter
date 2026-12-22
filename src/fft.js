// In-place radix-2 FFT. re and im have the same power-of-two length.
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, wr = Math.cos(2 * Math.PI / len), wi = -Math.sin(2 * Math.PI / len);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = i; k < i + half; k++) {
        const r = re[k + half] * cr - im[k + half] * ci, m = re[k + half] * ci + im[k + half] * cr;
        re[k + half] = re[k] - r; im[k + half] = im[k] - m;
        re[k] += r; im[k] += m;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
