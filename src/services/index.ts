import { env } from '../config/env';
import type { MohallaService } from './contracts';
import { mockService } from './mock';
import { restService } from './rest';

export const activeService: MohallaService = env.apiMode === 'rest' ? restService : mockService;

export { mockService, restService };
export type { MohallaService };
