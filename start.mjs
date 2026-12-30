import {makeServer} from './server.mjs';
makeServer().listen(3000, '127.0.0.1', () => console.log('POST http://127.0.0.1:3000/orders'));
