export function randomSeed(): number {
  return Math.floor(Math.random() * (2 ** 31 - 2)) + 1;
}

export class Rng {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed;
  }

  next(): number {
    this.seed = Math.imul(48271, this.seed) & (2 ** 31 - 1);
    return this.seed / 2 ** 31;
  }
}
