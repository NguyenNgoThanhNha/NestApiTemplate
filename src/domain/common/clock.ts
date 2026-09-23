/**
 * Nguồn thời gian (tương đương `TimeProvider` của .NET) — luôn UTC. Inject `Clock`, KHÔNG gọi `new Date()`
 * trong handler để test cố định được thời gian (RULES.md §4.6, §10.4).
 */
export abstract class Clock {
  abstract now(): Date;
}

export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

/** Clock cố định cho unit test (≈ FakeTimeProvider). */
export class FakeClock extends Clock {
  constructor(private current: Date = new Date('2026-01-01T00:00:00.000Z')) {
    super();
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  set(value: Date): void {
    this.current = value;
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
