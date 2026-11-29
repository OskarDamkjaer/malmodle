export function shiftClock(ms: number): void {
  const Real = Date;
  globalThis.Date = class extends Real {
    constructor(...args: ConstructorParameters<DateConstructor>) {
      if (args.length) super(...args);
      else super(Real.now() + ms);
    }

    static now() {
      return Real.now() + ms;
    }
  } as DateConstructor;
}

export function shiftTo(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime() - Date.now();
}
