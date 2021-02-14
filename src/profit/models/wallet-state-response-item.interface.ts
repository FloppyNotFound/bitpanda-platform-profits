import { Crypto } from './crypto.interface';

export interface WalletStateResponseItem {
  cryptoId: number;
  amountCrypto: number;
  assets: [number, Crypto][];
  profitPerYear: [number, number][];
}
