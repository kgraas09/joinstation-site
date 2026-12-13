// What kind of concertgoer you are. The first rule that fits wins. The words are Kyle's.
const TYPES = [
  [(a) => a.shows === "0", "The Comeback", "You didn't go to any concerts this year. Your next one is gonna feel HUGE."],
  [(a) => a.with === "solo", "The Lone Wolf", "You go where you want, when you want, stand where you want, and leave when you want."],
  [(a) => a.shows === "11+", "The Regular", "The people at the door know your face. Your wallet hurts."],
  [(a) => a.with === "crew", "The Ringleader", "Same crew every time. You probably keep the group chat alive."],
  [(a) => a.heard === "friend", "The Plus-One", "You might not make the plans, but you always bring the vibes."],
  [(a) => a.heard === "venue" || a.heard === "email", "The Early Bird", "You drink straight from the source. You're usually the one announcing the shows to your friends."],
  [(a) => a.heard === "instagram", "The Scroller", "Your algorithm is finely tuned. You're following the right artists. You wish they knew how big of a fan you are."],
  [(a) => a.heard === "app", "The Commercial Hype Man", "You're hooked into all the concert apps. It gets messy. That's okay as long as you're plugged into what's coming to town."],
  [() => true, "The Wild Card", "How are you finding these shows? Who cares? You're still going and being cool and other people silently acknowledge that."],
];

export function typeFor(answers) {
  const [, name, line] = TYPES.find(([fits]) => fits(answers));
  return { name, line };
}
