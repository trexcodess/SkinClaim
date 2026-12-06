import 'dotenv/config';
import { register } from 'tsx/esm/api';

register();

const { bootstrap } = await import('./server/bootstrap.ts');
await bootstrap();
