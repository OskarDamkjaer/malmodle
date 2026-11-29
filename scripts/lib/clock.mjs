export function shiftClock(ms) {
  const Real = Date;
  globalThis.Date = class extends Real {
    constructor(...args) {
      if (args.length) super(...args);
      else super(Real.now() + ms);
    }

    static now() {
      return Real.now() + ms;
    }
  };
}

export function shiftTo(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime() - Date.now();
}
