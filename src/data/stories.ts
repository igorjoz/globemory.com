import type { MemoryArtifact } from '../domain/model'

export const notes = [
  'The sketchbook came back with a coffee ring on every other page. Somewhere between Prague and Krumlov we stopped trying to draw the river straight.',
  'The paper bag was still warm from the chips when we sat down on the beach. The gulls noticed before we did.',
  'On the way back through the woods we talked about the same hike in winter. I kept one damp leaf between the pages of the trail guide.',
  'For three days every conversation began with a window. Would we live behind the blue tiles or the green shutters?',
  'A mechanic in Girona refused to charge for tightening my brakes. We left him two oranges from our bags.',
  'We pulled over on the black sand road and turned off the engine. For the first time in hours I could hear the wind ticking against the doors.',
  'The driver gave us a handful of almonds before the last pass. There was still snow on the road and sand in our shoes.',
  'A woman on the ferry showed us where she grew up, pointing at a patch of white walls high above the water.',
  'We ate our lunch sitting back to back in the wind. Every few minutes one of us would turn around to see if the mountain was still there.',
  'A shopkeeper folded a little paper sleeve for our change. It stayed in my coat pocket all the way through winter.',
  'We found a bench in the park where we could hear a saxophone but could never quite see the player.',
  'Every ferry crossing felt like a little holiday from the road. I wrote down the names of the boats on the back of a receipt.',
  'The chalk line on the bike path was all we saw of the border. By evening the panniers were full of bread from three countries.',
  'We missed the last bus down to the sea. Halfway down the steps someone was practising the piano behind an open window.',
  'There was a pair of hiking boots outside every door at the inn. We spent a minute trying to remember which muddy pair was ours.',
  'The trail was still blue when we turned off our headlamps. Then a fine line of orange crept down the rock. Nobody said a word until it reached the scree.',
  'At the little kiosk by the pier we bought three stamps. The ink ran on the last card when a wave came over the bow. That was the one we sent to ourselves.',
  'We hung our socks over the radiator and watched the fishing boats drift past the kitchen window. At midnight it was still light enough to read.',
]
export function artifact(index: number): MemoryArtifact {
  const rail = [0, 1, 3, 9],
    ferry = [7, 11, 13, 16]
  return rail.includes(index)
    ? { type: 'rail', caption: 'Railway ticket' }
    : ferry.includes(index)
      ? { type: 'ferry', caption: 'Ferry passage' }
      : { type: 'postmark', caption: 'Travel journal' }
}
export const focusPoints: Record<number, string> = {
  16: '50% 42%',
  40: '58% 53%',
  46: '45% 45%',
  48: '52% 55%',
  49: '50% 48%',
  52: '48% 58%',
}
