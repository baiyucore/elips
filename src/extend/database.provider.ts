import { Injectable } from '@nestjs/common';
import Knex = require('knex');
import { ConfigService } from '../config/config.service';

@Injectable()
export class DatabaseProvider {
  readonly knex?: Knex;

  constructor(configService: ConfigService) {
    const db = configService.get('db');
    if (!db) {
      return;
    }
    this.knex = Knex(db as Knex.Config);
  }
}
