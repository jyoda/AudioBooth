/**
 * Force dual-channel (stereo) playback even when the source is mono.
 *
 * Pipeline: MediaElementSource → Gain (downmix if needed) →
 * ChannelMerger(2) with the same signal on L and R → destination.
 *
 * One AudioContext is shared; each <audio> element is wired once.
 * Note: creating a MediaElementSource disconnects the element from
 * the default speakers — output only goes through this graph.
 */

let audioCtx = null;
const wired = new WeakSet();

function getContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  return audioCtx;
}

/**
 * Ensure an HTMLAudioElement plays through both stereo channels.
 * @param {HTMLAudioElement} audioEl
 */
export function enableStereoPlayback(audioEl) {
  if (!audioEl || wired.has(audioEl)) return;

  try {
    const ctx = getContext();
    const source = ctx.createMediaElementSource(audioEl);
    const mix = ctx.createGain();
    const merger = ctx.createChannelMerger(2);

    source.connect(mix);
    // ChannelMerger inputs are mono: stereo sources are downmixed,
    // then the identical signal is sent to left and right.
    mix.connect(merger, 0, 0);
    mix.connect(merger, 0, 1);
    merger.connect(ctx.destination);

    wired.add(audioEl);
    audioEl.dataset.stereo = 'upmixed';
  } catch (err) {
    console.warn('Stereo upmix unavailable, using native playback', err);
  }
}

/** Resume AudioContext after a user gesture (browser autoplay policy). */
export async function unlockAudio() {
  const ctx = getContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
}
