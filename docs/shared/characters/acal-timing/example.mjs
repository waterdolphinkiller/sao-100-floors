// SPDX-License-Identifier: MIT
// ai_assisted: true, human_reviewed: false
// Synthetic marks for a ripple. The caller supplies elapsed visual seconds.
import {timingFor, cueClock} from './map.mjs'

const clip = {
  id: 'ripple',
  frames: 60,
  events: [12, 30, 48].map(frame => ({name: 'peak', frame})),
}
const map = timingFor(clip, {duration: 1.1, holdFrame: 30, holdSeconds: .1})
const clock = cueClock(map)
function show({status, seconds, frame, cues}) {
  const marks = cues.map(c => c.name + '@' + c.frame)
  console.log(status, seconds.toFixed(3) + ' s', 'F' + frame.toFixed(2), marks)
}

show(clock.restart())
show(clock.advance(.53))   // Cross F12 and F30 together. Hold F30 until 0.6 s.
show(clock.pause())
show(clock.advance(2))     // Still at 0.53 s.
show(clock.seek(.1))       // Preview an earlier pose without firing markers.
show(clock.resume())
show(clock.advance(.45))   // Return to F30 silently.
show(clock.advance(1))     // Deliver F48 once and stop at F60.
show(clock.restart())      // A fresh run can emit F12 again.
show(clock.advance(.2))
show(clock.cancel())
show(clock.advance(1))     // No further markers.
