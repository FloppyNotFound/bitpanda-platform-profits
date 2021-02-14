import { Crypto } from './crypto.interface';

export interface WalletState {
  cryptoId: number;
  amountCrypto: number;
  assets: Map<number, Crypto>;
  profitPerYear: Map<number, number>;
}
