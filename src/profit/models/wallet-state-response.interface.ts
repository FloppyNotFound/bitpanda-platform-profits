import { WalletStateResponseItem } from './wallet-state-response-item.interface';

export interface WalletStateResponse {
  items: WalletStateResponseItem[];
  profitsPerYear: [number, number][];
}
