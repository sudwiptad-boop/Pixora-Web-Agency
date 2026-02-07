
export enum ColorType {
  RED = 'RED',
  GREEN = 'GREEN',
  VIOLET = 'VIOLET'
}

export type GameMode = '30s' | '1m' | '2m' | '3m' | '5m' | '10m';

export type PaymentMethod = 'BANK' | 'UPI' | 'G_PAY' | 'PHONE_PE' | 'PAYTM';

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  balance: number;
  referralCode: string;
  referrals: number;
  bonus: number;
}

export interface GameHistoryEntry {
  period: string;
  result: ColorType;
  number: number;
  timestamp: number;
  mode: GameMode;
}

export interface Transaction {
  id: string;
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'BONUS';
  amount: number;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  timestamp: number;
  method?: PaymentMethod;
  fee?: number;
}

export interface Bet {
  period: string;
  selection: ColorType;
  amount: number;
  status: 'PENDING' | 'WIN' | 'LOSS';
  payout?: number;
  mode: GameMode;
}
