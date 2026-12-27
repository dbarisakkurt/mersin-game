/** A stand-in for Web Audio that remembers how its nodes are connected and set. */

class FakeParam {
  /** Every level ever asked for, in order. */
  readonly targets: number[] = [];
  private current = 0;

  get value(): number {
    return this.current;
  }
  set value(value: number) {
    this.current = value;
    this.targets.push(value);
  }
  setValueAtTime(value: number): void {
    this.value = value;
  }
  setTargetAtTime(value: number): void {
    this.value = value;
  }
  linearRampToValueAtTime(value: number): void {
    this.value = value;
  }
  exponentialRampToValueAtTime(value: number): void {
    if (value <= 0) throw new RangeError('Web Audio cannot ramp exponentially to 0.');
    this.value = value;
  }
}

export class FakeNode {
  readonly to: FakeNode[] = [];
  readonly gain = new FakeParam();
  readonly frequency = new FakeParam();
  readonly pan = new FakeParam();
  readonly Q = new FakeParam();
  readonly playbackRate = new FakeParam();
  type = '';
  loop = false;
  buffer: unknown = null;
  started = false;
  onended: (() => void) | null = null;

  constructor(readonly kind: 'gain' | 'filter' | 'oscillator' | 'source' | 'panner' | 'destination') {}

  connect(node: FakeNode): FakeNode {
    this.to.push(node);
    return node;
  }
  disconnect(): void {
    this.to.length = 0;
  }
  start(): void {
    this.started = true;
  }
  stop(): void {
    // Whatever has been played stays in the list of nodes
  }
  /** The first node of a kind that the sound passes on its way out. */
  next(kind: FakeNode['kind']): FakeNode {
    for (const node of this.to) return node.kind === kind ? node : node.next(kind);
    throw new Error(`No ${kind} after this ${this.kind}.`);
  }
  reaches(node: FakeNode): boolean {
    return this === node || this.to.some((after) => after.reaches(node));
  }
}

export class FakeAudioContext {
  /** Low, so that the recordings are made quickly. */
  readonly sampleRate = 8000;
  readonly currentTime = 0;
  state = 'running';
  resumed = 0;
  readonly destination = new FakeNode('destination');
  readonly nodes: FakeNode[] = [];

  private add(kind: FakeNode['kind']): FakeNode {
    const node = new FakeNode(kind);
    this.nodes.push(node);
    return node;
  }
  createGain(): FakeNode {
    return this.add('gain');
  }
  createBiquadFilter(): FakeNode {
    return this.add('filter');
  }
  createOscillator(): FakeNode {
    return this.add('oscillator');
  }
  createBufferSource(): FakeNode {
    return this.add('source');
  }
  createStereoPanner(): FakeNode {
    return this.add('panner');
  }
  createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array; copyToChannel: (samples: Float32Array) => void } {
    const data = new Float32Array(length);
    return { getChannelData: () => data, copyToChannel: (samples) => data.set(samples) };
  }
  resume(): Promise<void> {
    this.resumed++;
    this.state = 'running';
    return Promise.resolve();
  }
}
