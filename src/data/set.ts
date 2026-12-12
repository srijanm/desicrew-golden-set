/*
 * The twenty items of the set, as listed in the planning doc.
 * Items 1 and 2 are built as working tasks (see tasks.ts). The rest are titles only for now.
 */
export type SetItem = { n: number; title: string; scene: string; tool: 'point' | 'box' | 'line' | 'choice' | 'type' };

export const SET_ITEMS: SetItem[] = [
  { n: 1, title: 'Mark a hand', scene: 'A crewmate’s hand placing the chip into this kit', tool: 'point' },
  { n: 2, title: 'Box every vehicle', scene: 'The road outside a DesiCrew centre', tool: 'box' },
  { n: 3, title: 'Outline one object', scene: 'A two-wheeler parked outside a centre', tool: 'line' },
  { n: 4, title: 'Find every person', scene: 'A DesiCrew floor at work', tool: 'point' },
  { n: 5, title: 'Box the containers', scene: 'Shipping containers stacked at a port', tool: 'box' },
  { n: 6, title: 'Trace the edge of a lane', scene: 'The same road, another frame', tool: 'line' },
  { n: 7, title: 'Mark the road', scene: 'The view approaching a centre', tool: 'box' },
  { n: 8, title: 'Which is closer?', scene: 'A delivery rider outside a restaurant', tool: 'choice' },
  { n: 9, title: 'Pick the better AI answer', scene: 'A question about DesiCrew’s own history', tool: 'choice' },
  { n: 10, title: 'Rank three AI answers', scene: 'A question about what ground truth means', tool: 'choice' },
  { n: 11, title: 'Did it answer the question?', scene: 'A customer asking where a lunch order is', tool: 'choice' },
  { n: 12, title: 'Real photo or made by AI?', scene: 'Two pictures of a DesiCrew centre', tool: 'choice' },
  { n: 13, title: 'Same dish or different?', scene: 'Two entries from a restaurant menu', tool: 'choice' },
  { n: 14, title: 'Vegetarian or not?', scene: 'One item from a restaurant menu', tool: 'choice' },
  { n: 15, title: 'Find the name, date and amount', scene: 'A restaurant receipt', tool: 'box' },
  { n: 16, title: 'Do these two documents agree?', scene: 'An invoice and a shipping record', tool: 'point' },
  { n: 17, title: 'Positive, negative or neutral?', scene: 'A customer review in two languages', tool: 'choice' },
  { n: 18, title: 'What was ordered?', scene: 'A five-second drive-through order', tool: 'choice' },
  { n: 19, title: 'Put four frames in order', scene: 'Four frames of this kit being packed', tool: 'choice' },
  { n: 20, title: 'Read a handwritten form field', scene: 'A form filled in by hand, as in 2007', tool: 'type' },
];
