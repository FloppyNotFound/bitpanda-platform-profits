import { Injectable } from '@nestjs/common';
import { Trade } from '../models/trades.interface';
import { WalletState } from './models/wallet-state.interface';
import { Crypto } from './models/crypto.interface';

@Injectable()
export class ProfitService {
  getProfits(trades: Trade[], cryptoSymbol: string): WalletState | null {
    if (!trades?.length) {
      return null;
    }

    const profitPerYear = new Map<number, number>();

    const assets = new Map<number, Crypto>();

    for (let i = trades.length - 1; i >= 0; i--) {
      const trade = trades[i];
      const yearOfTrade = new Date(
        Number(trade.attributes.time.unix) * 1000,
      ).getFullYear();

      const amountCrypto = Number(trade.attributes.amount_cryptocoin);
      const amountFiat = Number(trade.attributes.amount_fiat);
      const pricePerCoin = amountFiat / amountCrypto;

      if (trade.attributes.type === 'buy') {
        assets.set(Number(trade.attributes.time.unix), <Crypto>{
          amount: amountCrypto,
          priceFiat: amountFiat,
          priceFiatPerCoin: amountFiat / amountCrypto,
        });
      } else if (trade.attributes.type === 'sell') {
        let amountCryptosToSell = amountCrypto;
        assets.forEach((a) => {
          if (!amountCryptosToSell || !a.amount) {
            return;
          }

          // TODO: check if needs to be taxed (< 1 year)
          const amountAvailableOfThisDate = a.amount;

          const areEnoughCoinsToSellAvailable =
            amountCryptosToSell <= amountAvailableOfThisDate;

          const amountOfThisCoinDateToSell = areEnoughCoinsToSellAvailable
            ? amountCryptosToSell
            : amountAvailableOfThisDate;

          // TODO: correct price?
          const pricePerCoinOnTimeOfBuy = a.priceFiat / a.amount;

          const profitOfYear = profitPerYear.get(yearOfTrade) ?? 0;
          const profit =
            (profitOfYear * 100 +
              amountOfThisCoinDateToSell * pricePerCoin * 100 -
              amountOfThisCoinDateToSell * pricePerCoinOnTimeOfBuy * 100) /
            100;

          profitPerYear.set(yearOfTrade, profit);

          a.amount -= amountOfThisCoinDateToSell;
          amountCryptosToSell -= amountOfThisCoinDateToSell;
        });
      } else {
        throw new Error('Unknown trade type ' + trade.attributes.type);
      }
    }

    const as = Array.from(assets.values());

    // return profit / 100;
    return <WalletState>{
      cryptoId: Number(trades[0].attributes.cryptocoin_id),
      cryptoSymbol,
      amountCrypto: as
        .map((d) => d.amount)
        .reduce((prev, cur) => prev + cur, 0),
      profitPerYear,
      assets,
    };
  }
}
