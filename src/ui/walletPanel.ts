/** The player's money in the corner: only there when some is earned or paid, or when there is something to buy. */
import { formatMoney, type Wallet } from '../systems/wallet';

const CHANGE_SECONDS = 4;
/** The amount runs to its new value in this time. */
const COUNT_SECONDS = 0.7;

export class WalletPanel {
  private readonly root = document.createElement('div');
  private readonly balance = document.createElement('span');
  private readonly change = document.createElement('span');
  private changeLeft = 0;
  private known: number;
  /** The amount runs from one of these to the other. */
  private from = 0;
  private countLeft = 0;

  constructor(parent: HTMLElement, private readonly wallet: Wallet) {
    this.root.className = 'wallet hidden';
    this.root.dataset.role = 'wallet';
    this.balance.dataset.role = 'money';
    this.change.dataset.role = 'money-change';
    this.change.className = 'wallet-change hidden';
    this.root.append(this.change, this.balance);
    parent.appendChild(this.root);
    this.known = wallet.balance;
    this.sync();
  }

  /** Shows the money as it is, without announcing a change. */
  public sync(): void {
    this.known = this.wallet.balance;
    this.countLeft = 0;
    this.balance.textContent = formatMoney(this.known);
  }

  /** `isNeeded` keeps the money in view while the player decides what to pay for. */
  public update(dt: number, isNeeded: boolean): void {
    const difference = this.wallet.balance - this.known;
    if (difference !== 0) {
      this.from = this.shown;
      this.known = this.wallet.balance;
      this.countLeft = COUNT_SECONDS;
      this.change.textContent = `${difference > 0 ? '+' : '−'}${formatMoney(Math.abs(difference))}`;
      this.change.classList.toggle('paid', difference < 0);
      this.changeLeft = CHANGE_SECONDS;
    }
    if (this.countLeft > 0) {
      this.countLeft = Math.max(0, this.countLeft - dt);
      this.balance.textContent = formatMoney(this.shown);
    }
    this.changeLeft = Math.max(0, this.changeLeft - dt);
    this.change.classList.toggle('hidden', this.changeLeft === 0);
    this.root.classList.toggle('hidden', this.changeLeft === 0 && !isNeeded);
  }

  private get shown(): number {
    if (this.countLeft === 0) return this.known;
    const left = (this.countLeft / COUNT_SECONDS) ** 3;
    return Math.round(this.known + (this.from - this.known) * left);
  }
}
