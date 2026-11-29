import { Injectable } from '@nestjs/common';
import { MemoryStore } from '../store.interface';

@Injectable()
export class MemoryStoreReference implements MemoryStore {}
