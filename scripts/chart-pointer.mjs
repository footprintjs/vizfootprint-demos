import assert from 'node:assert/strict';

export async function verifyPointer(page, button, target, name) {
  // Check centre and visible callout throughout the hold, before showFinding clears it.
  const observer = await page.evaluateHandle(selector => {
    let frame, hits = 0;
    const centre = el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x + width/2, y + height/2];
    };
    function record() {
      const stage = document.querySelector('.vzf-pointer[data-pointer="highlighted"]');
      const ring = stage?.querySelector('.vzf-pointer-highlight:not([hidden])');
      const note = stage?.querySelector('.vzf-pointer-note:not([hidden])');
      const mark = document.querySelector(selector);
      if (ring?.checkVisibility() && note?.checkVisibility() && mark?.checkVisibility()) {
        const [x, y] = centre(ring), [a, b] = centre(mark);
        const rect = note.getBoundingClientRect();
        if (Math.hypot(x-a, y-b) < 1 && rect.left >= -1 && rect.right <= innerWidth + 1) hits++;
      }
      frame = requestAnimationFrame(record);
    }
    record();
    return () => { cancelAnimationFrame(frame); return hits; };
  }, target);
  await button.click();
  await page.locator('#screen-status[data-pointed]').waitFor();
  assert.equal(await page.locator('#screen-status').getAttribute('data-pointed'), '1', name);
  assert.ok(await observer.evaluate(stop => stop()) >= 2, name + ' needs a visible pointer on ' + target);
}
