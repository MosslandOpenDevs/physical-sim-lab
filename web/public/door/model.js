import { airBalance, stateAt } from "../fire/model.js";

export const duration = 24;
export const example = [{ time: 8, open: true }, { time: 16, open: false }];
const running = stateAt(26);

export function openAt(events, time) {
  return events.findLast(event => event.time <= time)?.open ?? false;
}

export function editDoor(events, time) {
  const open = !openAt(events, time);
  const earlier = events.filter(event => event.time < time);
  return openAt(earlier, time) === open ? earlier : [...earlier, { time, open }];
}

export function doorState(open) {
  return {
    ...running,
    ...airBalance(0, running.exhaustFlow, running.supplyFlow, open ? 0.28 : undefined),
    doorOpen: open,
  };
}
