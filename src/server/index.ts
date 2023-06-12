import {createService} from './service.js';
const service=await createService();
const port=Number(process.env.PORT??4018);
const express=(await import('express')).default;const host=express();
