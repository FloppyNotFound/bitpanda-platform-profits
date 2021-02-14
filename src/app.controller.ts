import { WalletState } from './profit/models/wallet-state.interface';
import { ProfitService } from './profit/profit.service';
import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Query,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { AppService } from './app.service';
import { map, switchMap } from 'rxjs/operators';
import { TradesResponse } from './models/trades.interface';
import { Wallet, WalletResponse } from './models/wallet.interface';
import { AuthHeader } from './models/auth-header.interface';
import { WalletStateResponseItem } from './profit/models/wallet-state-response-item.interface';
import { WalletStateResponse } from './profit/models/wallet-state-response.interface';

@Controller()
export class AppController {
  private _baseUrl = 'https://api.bitpanda.com/v1/';

  constructor(
    private readonly _appService: AppService,
    private _profitService: ProfitService,
  ) {}

  /**
   * 1) Get wallets
   * 2) Get Asset Wallets (Gold, BEST, ...)
   * 3) Get FIAT wallets (EUR)
   * 4) Get Trades (type, page, page_size, )
   * 5) Get Transaction Commodity page_size
   */
  @Get()
  getTrades(
    @Query() queryParams: { apiToken: string },
  ): Observable<WalletStateResponse> {
    const apiToken = queryParams.apiToken;

    if (!queryParams.apiToken) {
      throw new HttpException(
        'apiToken must be provided',
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Get all user crypto wallets
    const walletsUrl = new URL('wallets', this._baseUrl);

    // Get all user asset wallets
    // const walletsUrl = new URL('asset-wallets', this._baseUrl);

    // Ge all user fiat wallets
    // const walletsUrl = new URL('fiatwallets', this._baseUrl);

    // Get trades (type=buy,sell, page=<page>, page_size=<=500)
    const tradesUrl = new URL('trades', this._baseUrl);
    const tradesPageSize = '100';
    tradesUrl.searchParams.set('page_size', tradesPageSize);

    const httpHeaders = this.getHttpHeaders(apiToken);

    return this._appService.getWallets(walletsUrl, httpHeaders).pipe(
      switchMap((walletResponse) =>
        this._appService.getTrades(tradesUrl, httpHeaders).pipe(
          map((tradesResponse) => ({
            wallets: this.filterWalletsInUse(walletResponse, tradesResponse),
            trades: tradesResponse.data,
          })),
        ),
      ),
      map((res) => {
        const walletStates: WalletState[] = [];
        res.wallets.forEach((w) => {
          const tradesOfWallet = res.trades.filter(
            (t) => t.attributes.wallet_id === w.id,
          );

          const profits = this._profitService.getProfits(
            tradesOfWallet,
            w.attributes.cryptocoin_symbol,
          );

          walletStates.push(profits);
        });

        return walletStates;
      }),
      map((walletState) =>
        walletState.map(
          (state) =>
            <WalletStateResponseItem>{
              cryptoSymbol: state.cryptoSymbol,
              amountCrypto: state.amountCrypto,
              assets: Array.from(state.assets).filter((a) => a[1].amount),
              profitPerYear: Array.from(state.profitPerYear),
              taxablePerYear: Array.from(state.taxablePerYear),
            },
        ),
      ),
      map((responseItems) => {
        const profitsPerYear = this._appService.getProfitsForYears(
          responseItems,
        );

        const taxablesPerYear = this._appService.getTaxableForYears(
          responseItems,
        );

        return <WalletStateResponse>{
          items: responseItems,
          profitPerYear: Array.from(profitsPerYear),
          taxablePerYear: Array.from(taxablesPerYear),
        };
      }),
    );
  }

  private filterWalletsInUse(
    walletResponse: WalletResponse,
    tradesResponse: TradesResponse,
  ): Wallet[] {
    const uniqueWalletIdsInUse = tradesResponse.data
      .map((trade) => trade.attributes.wallet_id)
      .filter((v, i, a) => a.indexOf(v) == i);

    return walletResponse.data.filter((wallet) =>
      uniqueWalletIdsInUse.includes(wallet.id),
    );
  }

  private getHttpHeaders(apiToken: string): AuthHeader {
    const httpGetHeaders = {
      'X-API-KEY': apiToken,
    };

    return httpGetHeaders;
  }
}
