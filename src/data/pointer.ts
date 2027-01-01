// What you point with. A laptop with a touch screen can say that's mainly a finger, also with a mouse or a trackpad on it.
// So this asks whether there is a mouse at all: then it's a computer. A phone has none. The styles ask the same way.
const mouse = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
const finger = window.matchMedia('(pointer: coarse)');
export const hasMouse = () => mouse.matches;
/** Only with fingers. */
export const byTouch = () => finger.matches && !mouse.matches;
